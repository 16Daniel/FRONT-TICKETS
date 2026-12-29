import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { TabViewModule } from 'primeng/tabview';
import { TooltipModule } from 'primeng/tooltip';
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
    TabViewModule,
    TooltipModule,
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
  private ultimaDescripcionGuardada: string = '';
  private ultimoEstatusGuardado: string = '1';
  private ultimoPorcentajeGuardado: number = 0;
  private ultimoResponsableGuardado: string | null = null;
  private ultimosInvolucradosGuardados: string[] = [];
  private ultimaFechaInicioGuardada: string = '';
  private ultimaDeathlineGuardada: string = '';
  private ultimasHorasEstimadasGuardadas: number | null = null;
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
    this.ultimaDescripcionGuardada = this.tarea.descripcion ?? '';
    this.ultimoEstatusGuardado = String(this.tarea.idEstatus || '1');
    this.ultimoPorcentajeGuardado = Number(this.tarea.porcentaje || 0);
    this.ultimoResponsableGuardado = this.tarea.idResponsable ?? null;
    this.ultimosInvolucradosGuardados = [...(this.tarea.idInvolucrados || [])];
    this.ultimaFechaInicioGuardada = this.fechaInicioStr;
    this.ultimaDeathlineGuardada = this.deathlineStr;
    this.ultimasHorasEstimadasGuardadas =
      this.tarea.horasEstimadas !== null && this.tarea.horasEstimadas !== undefined
        ? Number(this.tarea.horasEstimadas)
        : null;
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

  async guardarHorasEstimadasSiCambio(): Promise<void> {
    const raw = this.tarea.horasEstimadas as any;
    const normalizado =
      raw === null || raw === undefined || raw === ''
        ? null
        : Math.max(0, Math.round(Number(raw) * 100) / 100);

    this.tarea.horasEstimadas = normalizado !== null && !isNaN(normalizado) ? normalizado : null;

    if (this.esSubtarea || !this.esEdicion || !this.tarea.id) return;
    if (this.tarea.horasEstimadas === this.ultimasHorasEstimadasGuardadas) return;

    this.ultimasHorasEstimadasGuardadas = this.tarea.horasEstimadas;
    await this.tareasService.actualizarHorasEstimadas(this.tarea.id, this.tarea.horasEstimadas);

    const textoHoras =
      this.tarea.horasEstimadas !== null ? `${this.tarea.horasEstimadas} h` : 'Sin estimación';
    await this.registrarHistorial(`Horas estimadas actualizadas a <b>${textoHoras}</b>`);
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

    await this.tareaHistorial.registrarCambioEstatus(
      this.tarea.id,
      idAnterior,
      idNuevo,
      this.estatusActivos,
      this.responsableActual
    );
  }

  async abrirModalPrioridad(): Promise<void> {
    const coloresPorId: Record<string, { border: string; bg: string; badge: string }> = {
      '1': { border: '#EF4444', bg: '#FEF2F2', badge: '#EF4444' },
      '2': { border: '#0F62FE', bg: '#EFF6FF', badge: '#0F62FE' },
      '3': { border: '#F59E0B', bg: '#FFFBEB', badge: '#D97706' },
      '4': { border: '#64748B', bg: '#F8FAFC', badge: '#64748B' },
    };

    let seleccionada = String(this.tarea.idEisenhower || '');

    const opcionesHtml = this.eisenhowerOpciones
      .map((op) => {
        const pal = coloresPorId[op.id];
        const activa = seleccionada === op.id;
        return `
          <button
            type="button"
            class="swal-eis-option"
            data-id="${op.id}"
            style="display: flex; flex-direction: column; align-items: flex-start; gap: 3px; width: 100%; padding: 12px 14px; border-radius: 12px; border: 2px solid ${activa ? pal.border : '#e2e8f0'}; background: ${activa ? pal.bg : '#ffffff'}; text-align: left; cursor: pointer; transition: all 0.15s ease;">
            <span style="display: inline-flex; align-items: center; justify-content: center; padding: 2px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 800; color: #ffffff; background: ${pal.badge}; letter-spacing: 0.4px;">
              ${op.codigo}
            </span>
            <span style="font-size: 0.86rem; font-weight: 700; color: #1e293b; margin-top: 2px;">
              ${this.escapeHtml(op.titulo)}
            </span>
            <span style="font-size: 0.74rem; color: #64748b;">
              ${this.escapeHtml(op.sub)}
            </span>
          </button>
        `;
      })
      .join('');

    const result = await Swal.fire({
      title: 'Prioridad (Matriz Eisenhower)',
      html: `
        <div class="text-start" style="font-family: inherit;">
          <p class="text-muted mb-3" style="font-size: 0.8rem;">
            Selecciona el cuadrante de prioridad o haz clic de nuevo para quitar la clasificación.
          </p>
          <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px;">
            ${opcionesHtml}
          </div>
          <div class="mt-3 text-end">
            <button
              type="button"
              id="swal-eis-limpiar"
              style="background: transparent; border: none; color: #64748b; font-size: 0.78rem; font-weight: 600; cursor: pointer; text-decoration: underline; padding: 2px 4px;">
              Sin clasificar
            </button>
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Guardar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#D3152A',
      cancelButtonColor: '#1E1E24',
      width: '500px',
      customClass: { container: 'swal-topmost' },
      didOpen: () => {
        const botones = Array.from(document.querySelectorAll<HTMLButtonElement>('.swal-eis-option'));
        const btnLimpiar = document.getElementById('swal-eis-limpiar');

        const actualizarEstilos = () => {
          botones.forEach((btn) => {
            const id = btn.dataset['id'] || '';
            const pal = coloresPorId[id];
            const activa = seleccionada === id;
            btn.style.borderColor = activa ? pal.border : '#e2e8f0';
            btn.style.background = activa ? pal.bg : '#ffffff';
          });
        };

        botones.forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset['id'] || '';
            seleccionada = seleccionada === id ? '' : id;
            actualizarEstilos();
          });
        });

        btnLimpiar?.addEventListener('click', () => {
          seleccionada = '';
          actualizarEstilos();
        });
      },
      preConfirm: () => seleccionada,
    });

    if (!result.isConfirmed) return;

    const nuevoId = String(result.value ?? '');
    if (nuevoId === String(this.tarea.idEisenhower || '')) return;

    await this.aplicarPrioridadEisenhower(nuevoId);
  }

  private async aplicarPrioridadEisenhower(idSeleccionado: string): Promise<void> {
    const op = this.eisenhowerOpciones.find((item) => item.id === idSeleccionado);

    if (!op) {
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
      !op
        ? `Se removió la clasificación de la Matriz Eisenhower`
        : `Prioridad Eisenhower actualizada a <b>${op.codigo} - ${op.titulo}</b>`
    );
  }

  async abrirModalEquipoAsignado(): Promise<void> {
    const tieneFiltroTablero = Boolean(this.tableroActual?.idsResponsables?.length);
    const idsMiembrosTablero = new Set<string>(
      (this.tableroActual?.idsResponsables || []).map(String)
    );
    const idRespActual = String(this.tarea.idResponsable ?? '').trim();
    const involucradosSet = new Set<string>(
      (this.tarea.idInvolucrados || []).map(String)
    );

    const listaOrdenada = [...this.responsablesTodos]
      .filter((r) => Boolean(r?.id))
      .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));

    if (listaOrdenada.length === 0) {
      await Swal.fire({
        icon: 'warning',
        title: 'Sin responsables',
        text: 'No hay responsables registrados para asignar.',
        confirmButtonColor: '#D3152A',
        customClass: { container: 'swal-topmost' },
      });
      return;
    }

    const opcionesRespHtml = listaOrdenada
      .map((r) => {
        const idStr = String(r.id);
        const esMiembro = !tieneFiltroTablero || idsMiembrosTablero.has(idStr) || idStr === idRespActual || involucradosSet.has(idStr);
        const sucursal = this.obtenerSucursalResponsable(r);
        const meta = [r.posicion || 'Responsable', sucursal].filter(Boolean).join(' • ');
        const seleccionado = idRespActual === idStr ? 'selected' : '';
        return `<option value="${this.escapeHtml(idStr)}" data-miembro="${esMiembro}" ${seleccionado}>${this.escapeHtml(`${r.nombre} — ${meta}`)}</option>`;
      })
      .join('');

    const opcionesInvHtml = listaOrdenada
      .map((r) => {
        const idStr = String(r.id);
        const esMiembro = !tieneFiltroTablero || idsMiembrosTablero.has(idStr) || idStr === idRespActual || involucradosSet.has(idStr);
        const esPrincipal = idRespActual !== '' && idRespActual === idStr;
        const checked = !esPrincipal && involucradosSet.has(idStr);
        const sucursal = this.obtenerSucursalResponsable(r);
        const meta = [r.posicion || 'Responsable', sucursal].filter(Boolean).join(' • ');
        const ocultoInicial = !this.mostrarTodosResponsables && !esMiembro;

        return `
          <label
            class="swal-equipo-item"
            data-id="${this.escapeHtml(idStr)}"
            data-nombre="${this.escapeHtml((r.nombre || '').toLowerCase())}"
            data-miembro="${esMiembro}"
            style="display: ${ocultoInicial ? 'none' : 'flex'}; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid ${checked ? '#D3152A' : '#e2e8f0'}; background: ${checked ? '#FFF1F2' : '#ffffff'}; border-radius: 8px; cursor: ${esPrincipal ? 'not-allowed' : 'pointer'}; opacity: ${esPrincipal ? '0.55' : '1'}; margin-bottom: 6px; transition: all 0.15s ease;">
            <input
              type="checkbox"
              class="swal-equipo-checkbox form-check-input m-0"
              value="${this.escapeHtml(idStr)}"
              ${checked ? 'checked' : ''}
              ${esPrincipal ? 'disabled' : ''}
              style="cursor: pointer;">
            <div style="display: flex; flex-direction: column; min-width: 0; line-height: 1.25;">
              <span style="font-size: 0.86rem; font-weight: 700; color: #1e293b;">${this.escapeHtml(r.nombre)}</span>
              <span style="font-size: 0.72rem; color: #64748b;">${this.escapeHtml(meta)}</span>
            </div>
          </label>
        `;
      })
      .join('');

    const toggleMiembrosHtml = tieneFiltroTablero
      ? `
        <label class="d-inline-flex align-items-center gap-1 m-0" style="font-size: 0.76rem; font-weight: 600; color: #0F62FE; cursor: pointer;">
          <input type="checkbox" id="swal-equipo-ver-todos" class="form-check-input m-0" ${this.mostrarTodosResponsables ? 'checked' : ''}>
          <span>Ver todos</span>
        </label>
      `
      : '';

    const result = await Swal.fire({
      title: 'Equipo Asignado',
      html: `
        <div class="text-start" style="font-family: inherit;">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <label for="swal-equipo-responsable" class="form-label fw-bold m-0" style="font-size: 0.85rem;">
              Responsable principal:
            </label>
            ${toggleMiembrosHtml}
          </div>
          <select id="swal-equipo-responsable" class="form-select mb-3" style="border-radius: 8px; font-size: 0.88rem;">
            <option value="" ${!idRespActual ? 'selected' : ''}>Sin asignar</option>
            ${opcionesRespHtml}
          </select>

          <label for="swal-equipo-search" class="form-label fw-bold mb-1" style="font-size: 0.85rem;">
            Involucrados:
          </label>
          <input
            type="text"
            id="swal-equipo-search"
            class="form-control mb-2"
            placeholder="Buscar involucrado..."
            style="border-radius: 8px; font-size: 0.86rem;">
          <div id="swal-equipo-lista" style="max-height: 230px; overflow-y: auto; padding-right: 4px;">
            ${opcionesInvHtml}
          </div>
        </div>
      `,
      width: '540px',
      showCancelButton: true,
      confirmButtonColor: '#D3152A',
      cancelButtonColor: '#1E1E24',
      confirmButtonText: 'Guardar Equipo',
      cancelButtonText: 'Cancelar',
      customClass: {
        container: 'swal-topmost',
      },
      didOpen: () => {
        const selectResp = document.getElementById('swal-equipo-responsable') as HTMLSelectElement | null;
        const searchInput = document.getElementById('swal-equipo-search') as HTMLInputElement | null;
        const verTodosCheck = document.getElementById('swal-equipo-ver-todos') as HTMLInputElement | null;
        const items = Array.from(document.querySelectorAll('.swal-equipo-item')) as HTMLElement[];

        const aplicarFiltrosVisibles = () => {
          const term = (searchInput?.value || '').trim().toLowerCase();
          const verTodos = verTodosCheck ? verTodosCheck.checked : true;
          this.mostrarTodosResponsables = verTodos;

          if (selectResp) {
            Array.from(selectResp.options).forEach((opt) => {
              if (!opt.value) return;
              const esMiembro = opt.getAttribute('data-miembro') === 'true';
              const visible = verTodos || esMiembro || opt.selected;
              opt.hidden = !visible;
            });
          }

          items.forEach((el) => {
            const nombre = el.getAttribute('data-nombre') || '';
            const esMiembro = el.getAttribute('data-miembro') === 'true';
            const coincideTexto = nombre.includes(term);
            const visible = coincideTexto && (verTodos || esMiembro);
            el.style.display = visible ? 'flex' : 'none';
          });
        };

        const sincronizarPrincipalConInvolucrados = () => {
          const idPrincipal = selectResp?.value || '';
          items.forEach((el) => {
            const cb = el.querySelector('.swal-equipo-checkbox') as HTMLInputElement | null;
            if (!cb) return;
            const esPrincipal = idPrincipal !== '' && cb.value === idPrincipal;
            if (esPrincipal) {
              cb.checked = false;
              cb.disabled = true;
              el.style.opacity = '0.55';
              el.style.cursor = 'not-allowed';
              el.style.borderColor = '#e2e8f0';
              el.style.background = '#ffffff';
            } else {
              cb.disabled = false;
              el.style.opacity = '1';
              el.style.cursor = 'pointer';
              el.style.borderColor = cb.checked ? '#D3152A' : '#e2e8f0';
              el.style.background = cb.checked ? '#FFF1F2' : '#ffffff';
            }
          });
        };

        items.forEach((el) => {
          const cb = el.querySelector('.swal-equipo-checkbox') as HTMLInputElement | null;
          cb?.addEventListener('change', () => {
            el.style.borderColor = cb.checked ? '#D3152A' : '#e2e8f0';
            el.style.background = cb.checked ? '#FFF1F2' : '#ffffff';
          });
        });

        selectResp?.addEventListener('change', sincronizarPrincipalConInvolucrados);
        searchInput?.addEventListener('input', aplicarFiltrosVisibles);
        verTodosCheck?.addEventListener('change', aplicarFiltrosVisibles);

        aplicarFiltrosVisibles();
      },
      preConfirm: () => {
        const selectResp = document.getElementById('swal-equipo-responsable') as HTMLSelectElement | null;
        const idResp = selectResp?.value?.trim() || null;
        const checked = Array.from(
          document.querySelectorAll('.swal-equipo-checkbox:checked')
        ) as HTMLInputElement[];
        const idsInv = checked
          .map((cb) => cb.value)
          .filter((id) => !idResp || id !== idResp);
        return { idResponsable: idResp, idInvolucrados: idsInv };
      },
    });

    if (!result.isConfirmed || !result.value) return;

    const nuevoResponsable: string | null = result.value.idResponsable ?? null;
    const nuevosInvolucrados: string[] = Array.isArray(result.value.idInvolucrados)
      ? result.value.idInvolucrados
      : [];

    if (!this.esEdicion) {
      this.tarea.idResponsable = nuevoResponsable;
      this.tarea.idInvolucrados = nuevosInvolucrados;
      return;
    }

    if (nuevoResponsable !== this.ultimoResponsableGuardado) {
      await this.onResponsablePrincipalChange(nuevoResponsable);
    }

    this.tarea.idInvolucrados = nuevosInvolucrados;
    await this.guardarInvolucradosSiCambio();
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
