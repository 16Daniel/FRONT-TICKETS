import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { MultiSelectModule } from 'primeng/multiselect';
import { TabViewModule } from 'primeng/tabview';
import { TooltipModule } from 'primeng/tooltip';
import { AvatarModule } from 'ngx-avatars';
import Swal from 'sweetalert2';

import {
  Subtarea,
  Tarea,
  calcularProgresoSubtareas,
  contarActividades,
  contarSubtareas,
} from '../../models/tarea.model';
import { Tablero } from '../../models/tablero.model';
import { EstatusTarea } from '../../interfaces/estatus-tarea.interface';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { TareasService } from '../../services/tareas.service';
import { TareaHistorialService } from '../../services/tarea-historial.service';
import { ResponsablesService } from '../../../usuarios/services/responsables.service';
import { EnviarCorreoRequest, MailService } from '../../../shared/services/mail.service';
import { Bitacora } from '../../../shared/interfaces/bitacora.model';
import { BitacoraComponent } from '../../../shared/components/bitacora/bitacora.component';
import {
  EventoSubtareaRapida,
  ListaSubtareasComponent,
} from '../../components/lista-subtareas/lista-subtareas.component';
import {
  EventoActividad,
  ListaActividadesComponent,
} from '../../components/lista-actividades/lista-actividades.component';
import { ResumenKpisTareaComponent } from '../../components/resumen-kpis-tarea/resumen-kpis-tarea.component';
import { TareaAccionesBarComponent } from '../../components/tarea-acciones-bar/tarea-acciones-bar.component';
import { TareaTabHistorialComponent } from '../../components/tarea-tab-historial/tarea-tab-historial.component';

@Component({
  selector: 'app-tarea-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    DropdownModule,
    MultiSelectModule,
    TabViewModule,
    TooltipModule,
    AvatarModule,
    BitacoraComponent,
    ListaSubtareasComponent,
    ListaActividadesComponent,
    ResumenKpisTareaComponent,
    TareaAccionesBarComponent,
    TareaTabHistorialComponent,
  ],
  templateUrl: './tarea-dialog.component.html',
  styleUrl: './tarea-dialog.component.scss',
})
export class TareaDialogComponent implements OnInit {
  @Input() visible: boolean = false;

  // Modo Tarea vs Subtarea (mismo modal tipo Jira)
  @Input() esSubtarea: boolean = false;
  @Input() tareaEditar: Tarea | null = null;
  @Input() subtareaEditar: Subtarea | null = null;
  @Input() tituloTareaPadre: string = '';

  @Input() idTableroDefault: string = '';
  @Input() idEstatusDefault: string = '1';
  @Input() ordenSiguiente: number = 0;

  @Input() tableros: Tablero[] = [];
  @Input() estatusTareas: EstatusTarea[] = [];
  @Input() responsablesTodos: Responsable[] = [];
  @Input() sucursalesMap = new Map<string, string>();
  @Input() responsableActual: Responsable | null = null;

  @Output() closeEvent = new EventEmitter<void>();
  @Output() guardado = new EventEmitter<{ accion: 'creada' | 'actualizada' | 'eliminada' | 'archivada' }>();
  @Output() subtareaGuardada = new EventEmitter<Subtarea>();
  @Output() subtareaEliminada = new EventEmitter<string>();

  private tareasService = inject(TareasService);
  private tareaHistorial = inject(TareaHistorialService);
  private mailService = inject(MailService);
  public responsablesService = inject(ResponsablesService);

  readonly moduloBitacora: Bitacora['modulo'] = 'TAREAS';
  readonly tipoBitacora: Bitacora['tipo'] = 'COMENTARIO';

  tarea: Tarea = new Tarea();
  activeTabIndex: number = 0;
  guardando: boolean = false;
  guardandoDescripcion: boolean = false;
  mostrarTodosResponsables: boolean = false;

  fechaInicioStr: string = '';
  deathlineStr: string = '';

  // Snapshots por campo para detectar cambios reales en actualizaciones atómicas
  private ultimoTituloGuardado: string = '';
  private ultimaCategoriaGuardada: string = '';
  private ultimaDescripcionGuardada: string = '';
  private ultimoTableroGuardado: string = '';
  private ultimoEstatusGuardado: string = '1';
  private ultimoPorcentajeGuardado: number = 0;
  private ultimoResponsableGuardado: string | null = null;
  private ultimosInvolucradosGuardados: string[] = [];
  private ultimaFechaInicioGuardada: string = '';
  private ultimaDeathlineGuardada: string = '';
  private idsParticipantesOriginales: string[] = [];

  // Modal anidado para abrir/crear una Subtarea tipo Jira
  mostrarModalSubtarea: boolean = false;
  subtareaModalTarget: Subtarea | null = null;

  readonly eisenhowerOpciones = [
    {
      id: '1',
      codigo: 'C1',
      titulo: 'Urgente e Importante',
      sub: 'Hazlo ya',
      urgente: 'URGENTE',
      importante: 'IMPORTANTE',
      css: 'eis-c1',
    },
    {
      id: '2',
      codigo: 'C2',
      titulo: 'Importante',
      sub: 'Planifícalo',
      urgente: 'NO URGENTE',
      importante: 'IMPORTANTE',
      css: 'eis-c2',
    },
    {
      id: '3',
      codigo: 'C3',
      titulo: 'Urgente',
      sub: 'Delégalo',
      urgente: 'URGENTE',
      importante: 'NO IMPORTANTE',
      css: 'eis-c3',
    },
    {
      id: '4',
      codigo: 'C4',
      titulo: 'Baja prioridad',
      sub: 'Puede esperar',
      urgente: 'NO URGENTE',
      importante: 'NO IMPORTANTE',
      css: 'eis-c4',
    },
  ];

  get esEdicion(): boolean {
    return this.esSubtarea ? Boolean(this.subtareaEditar?.id) : Boolean(this.tareaEditar?.id);
  }

  get descripcionModificada(): boolean {
    return (this.tarea.descripcion ?? '') !== this.ultimaDescripcionGuardada;
  }

  get estatusActivos(): EstatusTarea[] {
    const filtrados = (this.estatusTareas || []).filter((e) =>
      ['1', '2', '3', '4'].includes(String(e.id))
    );
    if (filtrados.length > 0) return filtrados;
    return [
      { id: '1', nombre: 'TO DO', eliminado: false },
      { id: '2', nombre: 'WORKING', eliminado: false },
      { id: '3', nombre: 'CHECK', eliminado: false },
      { id: '4', nombre: 'DONE', eliminado: false },
    ];
  }

  get tableroActual(): Tablero | undefined {
    const idTab = this.tarea.idTablero || this.idTableroDefault;
    return this.tableros.find((t) => t.id === idTab);
  }

  get responsablesDisponibles(): Responsable[] {
    if (this.mostrarTodosResponsables || !this.tableroActual?.idsResponsables?.length) {
      return this.responsablesTodos;
    }

    const setIds = new Set<string>([
      ...this.tableroActual.idsResponsables,
      ...(this.tarea.idResponsable ? [this.tarea.idResponsable] : []),
      ...(this.tarea.idInvolucrados || []),
    ]);

    const delTablero = this.responsablesTodos.filter((r) => r.id && setIds.has(r.id));
    return delTablero.length > 0 ? delTablero : this.responsablesTodos;
  }

  get resumenSubtareas() {
    return contarSubtareas(this.tarea.subtareas);
  }

  get resumenActividades() {
    return contarActividades(this.tarea.actividades);
  }

  ngOnInit(): void {
    if (this.esSubtarea) {
      if (this.subtareaEditar) {
        this.tarea = new Tarea({
          id: this.subtareaEditar.id,
          idTablero: this.idTableroDefault,
          titulo: this.subtareaEditar.titulo,
          descripcion: this.subtareaEditar.descripcion || '',
          categoria: this.subtareaEditar.categoria || '',
          fechaCreacion: this.subtareaEditar.fechaCreacion ?? new Date(),
          fechaInicio: this.subtareaEditar.fechaInicio ?? null,
          fechaFin: this.subtareaEditar.fechaFin ?? null,
          deathline: this.subtareaEditar.deathline ?? null,
          idEstatus: this.subtareaEditar.terminado ? '4' : (this.subtareaEditar.idEstatus || '1'),
          orden: this.subtareaEditar.orden ?? 0,
          porcentaje: this.subtareaEditar.porcentaje ?? 0,
          urgente: this.subtareaEditar.urgente || '',
          importante: this.subtareaEditar.importante || '',
          idEisenhower: this.subtareaEditar.idEisenhower || '',
          idResponsable: this.subtareaEditar.idResponsable ?? null,
          idInvolucrados: [...(this.subtareaEditar.idInvolucrados || [])],
          usuariosEtiquetados: [...(this.subtareaEditar.usuariosEtiquetados || [])],
          eliminado: Boolean(this.subtareaEditar.eliminado),
          actividades: (this.subtareaEditar.actividades || []).map((a) => ({ ...a })),
          subtareas: [],
        });
      } else {
        const nueva = new Subtarea({
          orden: this.ordenSiguiente,
          fechaCreacion: new Date(),
          fechaInicio: new Date(),
          idEstatus: this.idEstatusDefault || '1',
          idResponsable: this.responsableActual?.id || null,
          idInvolucrados: [],
          usuariosEtiquetados: [],
        });
        this.tarea = new Tarea({
          id: nueva.id,
          idTablero: this.idTableroDefault,
          fechaCreacion: nueva.fechaCreacion,
          fechaInicio: nueva.fechaInicio,
          idEstatus: nueva.idEstatus,
          orden: nueva.orden,
          idResponsable: nueva.idResponsable,
          idInvolucrados: [],
          usuariosEtiquetados: [],
          actividades: [],
          subtareas: [],
        });
      }
      this.idsParticipantesOriginales = this.obtenerParticipantesActuales();
    } else if (this.tareaEditar) {
      this.tarea = new Tarea({
        ...this.tareaEditar,
        idResponsable: this.tareaEditar.idResponsable ?? null,
        idInvolucrados: [...(this.tareaEditar.idInvolucrados || [])],
        usuariosEtiquetados: [...(this.tareaEditar.usuariosEtiquetados || [])],
        subtareas: (this.tareaEditar.subtareas || []).map(
          (st) =>
            new Subtarea({
              ...st,
              idResponsable: st.idResponsable ?? null,
              idInvolucrados: [...(st.idInvolucrados || [])],
              usuariosEtiquetados: [...(st.usuariosEtiquetados || [])],
              actividades: (st.actividades || []).map((a) => ({ ...a })),
            })
        ),
        actividades: (this.tareaEditar.actividades || []).map((a) => ({ ...a })),
      });
      this.idsParticipantesOriginales = this.obtenerParticipantesActuales();
    } else {
      this.tarea = new Tarea({
        idTablero: this.idTableroDefault || this.tableros[0]?.id || '',
        idEstatus: this.idEstatusDefault || '1',
        orden: this.ordenSiguiente,
        fechaCreacion: new Date(),
        fechaInicio: new Date(),
        idResponsable: this.responsableActual?.id || null,
        idInvolucrados: [],
        usuariosEtiquetados: [],
      });
      this.idsParticipantesOriginales = [];
    }

    this.fechaInicioStr = this.formatearFechaInput(this.tarea.fechaInicio);
    this.deathlineStr = this.formatearFechaInput(this.tarea.deathline);
    this.sincronizarSnapshots();
  }

  private sincronizarSnapshots(): void {
    this.ultimoTituloGuardado = (this.tarea.titulo || '').trim();
    this.ultimaCategoriaGuardada = (this.tarea.categoria || '').trim();
    this.ultimaDescripcionGuardada = this.tarea.descripcion ?? '';
    this.ultimoTableroGuardado = String(this.tarea.idTablero || '');
    this.ultimoEstatusGuardado = String(this.tarea.idEstatus || '1');
    this.ultimoPorcentajeGuardado = Number(this.tarea.porcentaje || 0);
    this.ultimoResponsableGuardado = this.tarea.idResponsable ?? null;
    this.ultimosInvolucradosGuardados = [...(this.tarea.idInvolucrados || [])];
    this.ultimaFechaInicioGuardada = this.fechaInicioStr;
    this.ultimaDeathlineGuardada = this.deathlineStr;
  }

  onHide(): void {
    this.closeEvent.emit();
  }

  // ==================== FUNCIONES ATÓMICAS EN VIVO (MODO EDICIÓN) ====================

  private emitirSubtareaEnVivo(): void {
    if (!this.esSubtarea) return;
    const subResultado = this.construirSubtareaDesdeFormulario();
    this.subtareaGuardada.emit(subResultado);
  }

  private async registrarHistorial(contenido: string): Promise<void> {
    if (!this.esEdicion || !this.tarea.id) return;
    await this.tareaHistorial.registrarMovimiento(this.tarea.id, contenido, this.responsableActual);
  }

  async guardarTituloSiCambio(): Promise<void> {
    if (!this.esEdicion || !this.tarea.id) return;

    const nuevo = (this.tarea.titulo || '').trim();
    if (nuevo.length < 3) {
      this.tarea.titulo = this.ultimoTituloGuardado;
      return;
    }
    if (nuevo === this.ultimoTituloGuardado) return;

    const anterior = this.ultimoTituloGuardado;
    this.tarea.titulo = nuevo;
    this.ultimoTituloGuardado = nuevo;

    if (this.esSubtarea) {
      this.emitirSubtareaEnVivo();
    } else {
      await this.tareasService.actualizarTitulo(this.tarea.id, nuevo);
    }

    await this.registrarHistorial(
      `Título actualizado de <b>${this.escapeHtml(anterior)}</b> a <b>${this.escapeHtml(nuevo)}</b>`
    );
  }

  async guardarCategoriaSiCambio(): Promise<void> {
    if (!this.esEdicion || !this.tarea.id) return;

    const nueva = (this.tarea.categoria || '').trim();
    if (nueva === this.ultimaCategoriaGuardada) return;

    this.tarea.categoria = nueva;
    this.ultimaCategoriaGuardada = nueva;

    if (this.esSubtarea) {
      this.emitirSubtareaEnVivo();
    } else {
      await this.tareasService.actualizarCategoria(this.tarea.id, nueva);
    }

    await this.registrarHistorial(
      nueva
        ? `Categoría actualizada a: <b>${this.escapeHtml(nueva)}</b>`
        : `Se limpió la categoría`
    );
  }

  async guardarDescripcion(): Promise<void> {
    if (!this.esEdicion || !this.tarea.id || !this.descripcionModificada) return;

    this.guardandoDescripcion = true;
    const nuevaDesc = this.tarea.descripcion ?? '';
    try {
      if (this.esSubtarea) {
        this.ultimaDescripcionGuardada = nuevaDesc;
        this.emitirSubtareaEnVivo();
      } else {
        await this.tareasService.actualizarDescripcion(this.tarea.id, nuevaDesc);
        this.ultimaDescripcionGuardada = nuevaDesc;
      }
      await this.registrarHistorial(`Descripción actualizada`);
    } finally {
      this.guardandoDescripcion = false;
    }
  }

  descartarCambioDescripcion(): void {
    this.tarea.descripcion = this.ultimaDescripcionGuardada;
  }

  onTableroChange(nuevoIdTablero: string): void {
    if (this.esEdicion) return;
    this.tarea.idTablero = nuevoIdTablero;
  }

  async onEstatusChange(nuevoIdEstatus: string): Promise<void> {
    const idNuevo = String(nuevoIdEstatus || '1');
    const idAnterior = this.ultimoEstatusGuardado;
    this.tarea.idEstatus = idNuevo;

    if (idNuevo === '4') {
      if (!this.tarea.fechaFin) {
        this.tarea.fechaFin = new Date();
      }
      this.tarea.porcentaje = 100;
    } else if (idNuevo !== '5') {
      this.tarea.fechaFin = null;
    }

    if (!this.esEdicion || !this.tarea.id || idNuevo === idAnterior) return;

    const nombreAnterior = this.obtenerNombreEstatus(idAnterior);
    const nombreNuevo = this.obtenerNombreEstatus(idNuevo);
    this.ultimoEstatusGuardado = idNuevo;
    this.ultimoPorcentajeGuardado = Number(this.tarea.porcentaje || 0);

    if (this.esSubtarea) {
      this.emitirSubtareaEnVivo();
    } else {
      await this.tareasService.actualizarEstatus(
        this.tarea.id,
        idNuevo,
        this.tarea.fechaFin,
        idNuevo === '4' ? 100 : undefined
      );
    }

    await this.registrarHistorial(
      `Estatus cambiado de <b>${this.escapeHtml(nombreAnterior)}</b> a <b>${this.escapeHtml(nombreNuevo)}</b>`
    );
  }

  async seleccionarPrioridad(op: (typeof this.eisenhowerOpciones)[number]): Promise<void> {
    const deseleccionando = this.tarea.idEisenhower === op.id;
    if (deseleccionando) {
      this.tarea.idEisenhower = '';
      this.tarea.urgente = '';
      this.tarea.importante = '';
    } else {
      this.tarea.idEisenhower = op.id;
      this.tarea.urgente = op.urgente;
      this.tarea.importante = op.importante;
    }

    if (!this.esEdicion || !this.tarea.id) return;

    if (this.esSubtarea) {
      this.emitirSubtareaEnVivo();
    } else {
      await this.tareasService.actualizarPrioridadEisenhower(this.tarea.id, {
        idEisenhower: this.tarea.idEisenhower,
        urgente: this.tarea.urgente,
        importante: this.tarea.importante,
      });
    }

    await this.registrarHistorial(
      deseleccionando
        ? `Se removió la clasificación de la Matriz Eisenhower`
        : `Prioridad Eisenhower actualizada a <b>${op.codigo} - ${op.titulo}</b>`
    );
  }

  async onResponsablePrincipalChange(nuevoId: string | null): Promise<void> {
    const idLimpio = nuevoId || null;
    const anteriorId = this.ultimoResponsableGuardado;

    this.tarea.idResponsable = idLimpio;
    if (idLimpio && this.tarea.idInvolucrados?.includes(idLimpio)) {
      this.tarea.idInvolucrados = this.tarea.idInvolucrados.filter((id) => id !== idLimpio);
    }

    if (!this.esEdicion || !this.tarea.id || idLimpio === anteriorId) return;

    const nombreAnterior = this.obtenerNombreResponsable(anteriorId);
    const nombreNuevo = this.obtenerNombreResponsable(idLimpio);

    this.ultimoResponsableGuardado = idLimpio;
    this.ultimosInvolucradosGuardados = [...(this.tarea.idInvolucrados || [])];

    if (this.esSubtarea) {
      this.emitirSubtareaEnVivo();
    } else {
      await this.tareasService.actualizarResponsablePrincipal(
        this.tarea.id,
        this.tarea.idResponsable,
        this.tarea.idInvolucrados
      );
      this.notificarNuevosParticipantes();
    }

    const msg = idLimpio
      ? anteriorId
        ? `Responsable cambiado de <b>${this.escapeHtml(nombreAnterior)}</b> a <b>${this.escapeHtml(nombreNuevo)}</b>`
        : `Responsable asignado: <b>${this.escapeHtml(nombreNuevo)}</b>`
      : `Se removió al responsable principal (<b>${this.escapeHtml(nombreAnterior)}</b>)`;

    await this.registrarHistorial(msg);
  }

  async guardarInvolucradosSiCambio(): Promise<void> {
    if (this.tarea.idResponsable && this.tarea.idInvolucrados?.includes(this.tarea.idResponsable)) {
      this.tarea.idInvolucrados = this.tarea.idInvolucrados.filter(
        (id) => id !== this.tarea.idResponsable
      );
    }

    if (!this.esEdicion || !this.tarea.id) return;

    const actuales = [...(this.tarea.idInvolucrados || [])];
    const previos = this.ultimosInvolucradosGuardados;
    const sinCambios =
      actuales.length === previos.length && actuales.every((id) => previos.includes(id));

    if (sinCambios) return;

    const agregados = actuales
      .filter((id) => !previos.includes(id))
      .map((id) => this.obtenerNombreResponsable(id));
    const removidos = previos
      .filter((id) => !actuales.includes(id))
      .map((id) => this.obtenerNombreResponsable(id));

    this.ultimosInvolucradosGuardados = actuales;

    if (this.esSubtarea) {
      this.emitirSubtareaEnVivo();
    } else {
      await this.tareasService.actualizarInvolucrados(this.tarea.id, actuales);
      this.notificarNuevosParticipantes();
    }

    const partes: string[] = [];
    if (agregados.length > 0) {
      partes.push(`agregó a <b>${this.escapeHtml(agregados.join(', '))}</b>`);
    }
    if (removidos.length > 0) {
      partes.push(`quitó a <b>${this.escapeHtml(removidos.join(', '))}</b>`);
    }
    if (partes.length > 0) {
      await this.registrarHistorial(`Involucrados actualizados: ${partes.join(' y ')}`);
    }
  }

  async onUsuariosEtiquetados(nuevosIds: string[]): Promise<void> {
    if (!nuevosIds?.length) return;
    const actuales = this.tarea.usuariosEtiquetados || [];
    this.tarea.usuariosEtiquetados = Array.from(new Set([...actuales, ...nuevosIds]));

    if (!this.esSubtarea && this.esEdicion && this.tarea.id) {
      try {
        await this.tareasService.agregarUsuariosEtiquetados(this.tarea.id, nuevosIds);
      } catch (err) {
        console.error('Error al guardar usuarios etiquetados:', err);
      }
    } else if (this.esSubtarea && this.esEdicion) {
      this.emitirSubtareaEnVivo();
    }
  }

  async onFechaInicioChange(val: string): Promise<void> {
    this.fechaInicioStr = val;
    this.tarea.fechaInicio = this.parsearFechaInput(val);

    if (!this.esEdicion || !this.tarea.id || val === this.ultimaFechaInicioGuardada) return;
    this.ultimaFechaInicioGuardada = val;

    if (this.esSubtarea) {
      this.emitirSubtareaEnVivo();
    } else {
      await this.tareasService.actualizarFechaInicio(this.tarea.id, this.tarea.fechaInicio);
    }

    await this.registrarHistorial(
      this.tarea.fechaInicio
        ? `Fecha de inicio actualizada a <b>${this.tarea.fechaInicio.toLocaleDateString('es-MX')}</b>`
        : `Se limpió la fecha de inicio`
    );
  }

  async onDeathlineChange(val: string): Promise<void> {
    this.deathlineStr = val;
    this.tarea.deathline = this.parsearFechaInput(val);

    if (!this.esEdicion || !this.tarea.id || val === this.ultimaDeathlineGuardada) return;
    this.ultimaDeathlineGuardada = val;

    if (this.esSubtarea) {
      this.emitirSubtareaEnVivo();
    } else {
      await this.tareasService.actualizarDeathline(this.tarea.id, this.tarea.deathline);
    }

    await this.registrarHistorial(
      this.tarea.deathline
        ? `Fecha límite (Deadline) actualizada a <b>${this.tarea.deathline.toLocaleDateString('es-MX')}</b>`
        : `Se limpió la fecha límite (Deadline)`
    );
  }

  async guardarPorcentajeManual(): Promise<void> {
    const nuevoPct = Number(this.tarea.porcentaje || 0);
    if (!this.esEdicion || !this.tarea.id || nuevoPct === this.ultimoPorcentajeGuardado) return;

    const anterior = this.ultimoPorcentajeGuardado;
    this.ultimoPorcentajeGuardado = nuevoPct;

    if (this.esSubtarea) {
      this.emitirSubtareaEnVivo();
    } else {
      await this.tareasService.actualizarPorcentaje(this.tarea.id, nuevoPct);
    }

    await this.registrarHistorial(`Avance actualizado de <b>${anterior}%</b> a <b>${nuevoPct}%</b>`);
  }

  recalcularPorcentajeLocal(): void {
    const subs = this.esSubtarea
      ? { total: 0, completadas: 0 }
      : contarSubtareas(this.tarea.subtareas);
    const acts = contarActividades(this.tarea.actividades);
    const total = subs.total + acts.total;

    if (total > 0) {
      const completadas = subs.completadas + acts.completadas;
      this.tarea.porcentaje = Math.round((completadas / total) * 100);
    } else if (!this.esSubtarea && subs.total > 0) {
      this.tarea.porcentaje = calcularProgresoSubtareas(this.tarea.subtareas);
    }
  }

  async onAccionActividad(ev: EventoActividad): Promise<void> {
    this.recalcularPorcentajeLocal();
    if (!this.esEdicion || !this.tarea.id) return;

    this.ultimoPorcentajeGuardado = Number(this.tarea.porcentaje || 0);

    if (this.esSubtarea) {
      this.emitirSubtareaEnVivo();
    } else {
      await this.tareasService.actualizarActividades(
        this.tarea.id,
        this.tarea.actividades,
        this.tarea.porcentaje
      );
    }

    const tituloAct = this.escapeHtml(ev.actividad.titulo);
    let msg = '';
    switch (ev.tipo) {
      case 'agregada':
        msg = `Actividad agregada: <b>${tituloAct}</b>`;
        break;
      case 'completada':
        msg = `Actividad completada: <b>${tituloAct}</b>`;
        break;
      case 'reabierta':
        msg = `Actividad marcada como pendiente: <b>${tituloAct}</b>`;
        break;
      case 'responsable':
        msg = ev.nombreResponsable
          ? `Actividad <b>${tituloAct}</b> asignada a <b>${this.escapeHtml(ev.nombreResponsable)}</b>`
          : `Se quitó el responsable de la actividad <b>${tituloAct}</b>`;
        break;
      case 'eliminada':
        msg = `Actividad eliminada: <b>${tituloAct}</b>`;
        break;
    }
    if (msg) {
      await this.registrarHistorial(msg);
    }
  }

  async onAccionSubtareaRapida(ev: EventoSubtareaRapida): Promise<void> {
    this.recalcularPorcentajeLocal();
    if (this.esSubtarea || !this.esEdicion || !this.tarea.id) return;

    this.ultimoPorcentajeGuardado = Number(this.tarea.porcentaje || 0);
    await this.tareasService.actualizarSubtareas(
      this.tarea.id,
      this.tarea.subtareas,
      this.tarea.porcentaje
    );

    const tituloSub = this.escapeHtml(ev.subtarea.titulo);
    let msgPadre = '';
    let msgSub = '';
    switch (ev.tipo) {
      case 'agregada':
        msgPadre = `Subtarea agregada: <b>${tituloSub}</b>`;
        msgSub = `Subtarea creada: <b>${tituloSub}</b>`;
        break;
      case 'completada':
        msgPadre = `Subtarea completada: <b>${tituloSub}</b>`;
        msgSub = `Subtarea marcada como <b>DONE</b>`;
        break;
      case 'reabierta':
        msgPadre = `Subtarea reabierta: <b>${tituloSub}</b>`;
        msgSub = `Subtarea reabierta a <b>TO DO</b>`;
        break;
      case 'eliminada':
        msgPadre = `Subtarea eliminada: <b>${tituloSub}</b>`;
        break;
    }

    if (msgPadre) {
      await this.registrarHistorial(msgPadre);
    }
    if (msgSub && ev.subtarea.id) {
      await this.tareaHistorial.registrarMovimiento(
        ev.subtarea.id,
        msgSub,
        this.responsableActual
      );
    }
  }

  // ==================== MODAL SUBTAREA TIPO JIRA ====================

  abrirDetalleSubtarea(st: Subtarea): void {
    this.subtareaModalTarget = st;
    this.mostrarModalSubtarea = true;
  }

  abrirCrearSubtareaDetalle(): void {
    this.subtareaModalTarget = null;
    this.mostrarModalSubtarea = true;
  }

  async onSubtareaModalGuardada(subActualizada: Subtarea): Promise<void> {
    const idx = this.tarea.subtareas.findIndex((s) => s.id === subActualizada.id);
    const esNuevaSubtarea = idx === -1;

    if (!esNuevaSubtarea) {
      this.tarea.subtareas[idx] = subActualizada;
    } else {
      this.tarea.subtareas.push(subActualizada);
    }

    this.recalcularPorcentajeLocal();
    this.ultimoPorcentajeGuardado = Number(this.tarea.porcentaje || 0);

    if (!this.esSubtarea && this.esEdicion && this.tarea.id) {
      try {
        await this.tareasService.actualizarSubtareas(
          this.tarea.id,
          this.tarea.subtareas,
          this.tarea.porcentaje
        );
        if (esNuevaSubtarea) {
          const tituloEsc = this.escapeHtml(subActualizada.titulo);
          await this.registrarHistorial(`Subtarea creada: <b>${tituloEsc}</b>`);
          await this.tareaHistorial.registrarMovimiento(
            subActualizada.id,
            `Subtarea creada: <b>${tituloEsc}</b>`,
            this.responsableActual
          );
        }
      } catch (err) {
        console.error('Error al sincronizar subtarea:', err);
      }
    }
  }

  async onSubtareaModalEliminada(idSubtarea: string): Promise<void> {
    const eliminada = this.tarea.subtareas.find((s) => s.id === idSubtarea);
    this.tarea.subtareas = this.tarea.subtareas.filter((s) => s.id !== idSubtarea);
    this.recalcularPorcentajeLocal();
    this.ultimoPorcentajeGuardado = Number(this.tarea.porcentaje || 0);

    if (!this.esSubtarea && this.esEdicion && this.tarea.id) {
      try {
        await this.tareasService.actualizarSubtareas(
          this.tarea.id,
          this.tarea.subtareas,
          this.tarea.porcentaje
        );
        if (eliminada) {
          await this.registrarHistorial(
            `Subtarea eliminada: <b>${this.escapeHtml(eliminada.titulo)}</b>`
          );
        }
      } catch (err) {
        console.error('Error al eliminar subtarea:', err);
      }
    }
  }

  obtenerSucursalResponsable(r: Responsable): string {
    return this.sucursalesMap.get(this.responsablesService.obtenerIdSucursal(r)) || '';
  }

  progresoClase(porcentaje: number): string {
    if (porcentaje < 40) return 'fill-danger';
    if (porcentaje < 75) return 'fill-warning';
    return 'fill-success';
  }

  // ==================== CREACIÓN INICIAL (SOLO !esEdicion) ====================

  async enviar(form: NgForm): Promise<void> {
    if (this.esEdicion) return;

    if (form.invalid || this.guardando) {
      Object.values(form.controls).forEach((c) => c.markAsTouched());
      this.activeTabIndex = 0;
      return;
    }

    if (this.tarea.idEstatus === '4' && !this.tarea.fechaFin) {
      this.tarea.fechaFin = new Date();
      this.tarea.porcentaje = 100;
    } else if (this.tarea.idEstatus !== '4' && this.tarea.idEstatus !== '5') {
      this.tarea.fechaFin = null;
    }

    if (this.tarea.idResponsable) {
      this.tarea.idInvolucrados = (this.tarea.idInvolucrados || []).filter(
        (id) => id !== this.tarea.idResponsable
      );
    }

    // CREACIÓN DE SUBTAREA
    if (this.esSubtarea) {
      const subResultado = this.construirSubtareaDesdeFormulario();
      this.subtareaGuardada.emit(subResultado);
      this.onHide();
      return;
    }

    // CREACIÓN DE TAREA PRINCIPAL
    if (!this.tarea.idTablero) {
      this.activeTabIndex = 0;
      Swal.fire({
        icon: 'warning',
        title: 'Tablero requerido',
        text: 'Selecciona un tablero para asignar esta tarea.',
        customClass: { container: 'swal-topmost' },
      });
      return;
    }

    this.guardando = true;
    try {
      const nuevoId = await this.tareasService.create(this.tarea);
      this.tarea.id = nuevoId;
      const nombreTablero = this.tableroActual?.nombre || 'Tablero';
      await this.tareaHistorial.registrarMovimiento(
        nuevoId,
        `Tarea creada en el tablero <b>${this.escapeHtml(nombreTablero)}</b>`,
        this.responsableActual
      );
      this.notificarNuevosParticipantes();
      this.guardado.emit({ accion: 'creada' });
      this.onHide();
    } catch (error) {
      console.error('Error al crear tarea:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo crear la tarea. Intenta nuevamente.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardando = false;
    }
  }

  async archivarTarea(): Promise<void> {
    if (this.esSubtarea || !this.tarea.id) return;
    const result = await Swal.fire({
      title: '¿Archivar tarea?',
      text: 'La tarea pasará al historial de archivadas del tablero.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, archivar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#1e1e24',
      customClass: { container: 'swal-topmost' },
    });

    if (!result.isConfirmed) return;

    this.guardando = true;
    try {
      await this.tareasService.archivar(this.tarea.id);
      await this.registrarHistorial(`Tarea <b>ARCHIVADA</b>`);
      this.guardado.emit({ accion: 'archivada' });
      this.onHide();
    } finally {
      this.guardando = false;
    }
  }

  async eliminarItem(): Promise<void> {
    if (!this.tarea.id) return;
    const result = await Swal.fire({
      title: this.esSubtarea ? '¿Eliminar subtarea?' : '¿Eliminar tarea?',
      text: this.esSubtarea
        ? 'Esta subtarea se quitará de la tarea principal.'
        : 'Esta acción ocultará la tarea del tablero.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d3152a',
      customClass: { container: 'swal-topmost' },
    });

    if (!result.isConfirmed) return;

    if (this.esSubtarea) {
      this.subtareaEliminada.emit(this.tarea.id);
      this.onHide();
      return;
    }

    this.guardando = true;
    try {
      await this.tareasService.delete(this.tarea.id);
      await this.registrarHistorial(`Tarea <b>ELIMINADA</b>`);
      this.guardado.emit({ accion: 'eliminada' });
      this.onHide();
    } finally {
      this.guardando = false;
    }
  }

  private construirSubtareaDesdeFormulario(): Subtarea {
    return new Subtarea({
      id: this.tarea.id,
      titulo: (this.tarea.titulo || '').trim(),
      descripcion: this.tarea.descripcion || '',
      categoria: this.tarea.categoria || '',
      fechaCreacion: this.tarea.fechaCreacion ?? new Date(),
      fechaInicio: this.tarea.fechaInicio ?? null,
      fechaFin: this.tarea.fechaFin ?? null,
      deathline: this.tarea.deathline ?? null,
      idEstatus: this.tarea.idEstatus || '1',
      orden: this.tarea.orden ?? this.ordenSiguiente,
      porcentaje: this.tarea.idEstatus === '4' ? 100 : (this.tarea.porcentaje ?? 0),
      terminado: this.tarea.idEstatus === '4',
      urgente: this.tarea.urgente || '',
      importante: this.tarea.importante || '',
      idEisenhower: this.tarea.idEisenhower || '',
      idResponsable: this.tarea.idResponsable ?? null,
      idInvolucrados: [...(this.tarea.idInvolucrados || [])],
      usuariosEtiquetados: [...(this.tarea.usuariosEtiquetados || [])],
      eliminado: false,
      actividades: (this.tarea.actividades || []).map((a) => ({ ...a })),
    });
  }

  private obtenerNombreEstatus(idEstatus: string): string {
    return (
      this.estatusActivos.find((e) => String(e.id) === String(idEstatus))?.nombre || idEstatus
    );
  }

  private obtenerNombreResponsable(id?: string | null): string {
    if (!id) return 'Sin asignar';
    return this.responsablesTodos.find((r) => String(r.id) === String(id))?.nombre || id;
  }

  private obtenerParticipantesActuales(): string[] {
    const ids = new Set<string>();
    if (this.tarea.idResponsable) ids.add(this.tarea.idResponsable);
    (this.tarea.idInvolucrados || []).forEach((id) => {
      if (id) ids.add(id);
    });
    return Array.from(ids);
  }

  private notificarNuevosParticipantes(): void {
    const actuales = this.obtenerParticipantesActuales();
    const nuevosIds = actuales.filter((id) => !this.idsParticipantesOriginales.includes(id));

    nuevosIds.forEach((idResp) => {
      const resp = this.responsablesTodos.find((r) => r.id === idResp);
      if (!resp?.correo) return;

      const request: EnviarCorreoRequest = {
        titulo: `Nueva tarea asignada: ${this.tarea.titulo}`,
        body: this.generarBodyCorreo(resp),
        destinatario: resp.correo,
      };

      this.mailService.enviarCorreo(request).subscribe({
        error: (err) => console.error('Error al enviar correo de asignación:', err),
      });
    });

    this.idsParticipantesOriginales = actuales;
  }

  private generarBodyCorreo(resp: Responsable): string {
    const tableroNombre = this.tableroActual?.nombre || 'Tablero de Tareas';
    return `
      <div style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; color: #333; line-height: 1.5;">
        <h3 style="color: #D3152A; margin-bottom: 8px;">Nueva tarea asignada</h3>
        <p>Hola <strong>${resp.nombre}</strong>,</p>
        <p>Se te ha asignado la tarea <strong>${this.tarea.titulo}</strong> en el tablero <strong>${tableroNombre}</strong>.</p>
        <div style="padding: 12px; background-color: #f4f6fa; border-radius: 8px; margin: 12px 0;">
          <p style="margin: 4px 0;"><strong>Descripción:</strong> ${this.tarea.descripcion || 'Sin descripción'}</p>
          ${this.tarea.fechaInicio ? `<p style="margin: 4px 0;"><strong>Fecha inicio:</strong> ${new Date(this.tarea.fechaInicio).toLocaleDateString('es-MX')}</p>` : ''}
          ${this.tarea.deathline ? `<p style="margin: 4px 0; color: #D3152A;"><strong>Fecha límite:</strong> ${new Date(this.tarea.deathline).toLocaleDateString('es-MX')}</p>` : ''}
        </div>
        <p style="font-size: 12px; color: #64748b;">Correo automático generado por ERP Rebel Tickets.</p>
      </div>
    `;
  }

  private formatearFechaInput(fecha: Date | string | null | undefined): string {
    if (!fecha) return '';
    if (typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) return fecha;
    const d = fecha instanceof Date ? fecha : new Date(fecha);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  private parsearFechaInput(valor: string): Date | null {
    if (!valor) return null;
    const [y, m, d] = valor.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  private escapeHtml(texto: string): string {
    return String(texto ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
