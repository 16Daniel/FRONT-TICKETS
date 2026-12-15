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
import { ResponsablesService } from '../../../usuarios/services/responsables.service';
import { EnviarCorreoRequest, MailService } from '../../../shared/services/mail.service';
import { Bitacora } from '../../../shared/interfaces/bitacora.model';
import { BitacoraComponent } from '../../../shared/components/bitacora/bitacora.component';
import { ListaSubtareasComponent } from '../../components/lista-subtareas/lista-subtareas.component';
import { ListaActividadesComponent } from '../../components/lista-actividades/lista-actividades.component';
import { ResumenKpisTareaComponent } from '../../components/resumen-kpis-tarea/resumen-kpis-tarea.component';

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
  private mailService = inject(MailService);
  public responsablesService = inject(ResponsablesService);

  readonly moduloBitacora: Bitacora['modulo'] = 'TAREAS';
  readonly tipoBitacora: Bitacora['tipo'] = 'COMENTARIO';

  tarea: Tarea = new Tarea();
  guardando: boolean = false;
  mostrarTodosResponsables: boolean = false;
  private idsParticipantesOriginales: string[] = [];

  fechaInicioStr: string = '';
  deathlineStr: string = '';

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
  }

  onHide(): void {
    this.closeEvent.emit();
  }

  seleccionarPrioridad(op: (typeof this.eisenhowerOpciones)[number]): void {
    if (this.tarea.idEisenhower === op.id) {
      this.tarea.idEisenhower = '';
      this.tarea.urgente = '';
      this.tarea.importante = '';
      return;
    }
    this.tarea.idEisenhower = op.id;
    this.tarea.urgente = op.urgente;
    this.tarea.importante = op.importante;
  }

  onResponsablePrincipalChange(nuevoId: string | null): void {
    this.tarea.idResponsable = nuevoId || null;
    if (nuevoId && this.tarea.idInvolucrados?.includes(nuevoId)) {
      this.tarea.idInvolucrados = this.tarea.idInvolucrados.filter((id) => id !== nuevoId);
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
    }
  }

  onFechaInicioChange(val: string): void {
    this.fechaInicioStr = val;
    this.tarea.fechaInicio = this.parsearFechaInput(val);
  }

  onDeathlineChange(val: string): void {
    this.deathlineStr = val;
    this.tarea.deathline = this.parsearFechaInput(val);
  }

  onSubtareasOActividadesChange(): void {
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
    if (idx !== -1) {
      this.tarea.subtareas[idx] = subActualizada;
    } else {
      this.tarea.subtareas.push(subActualizada);
    }

    this.onSubtareasOActividadesChange();

    if (!this.esSubtarea && this.esEdicion && this.tarea.id) {
      try {
        await this.tareasService.update(
          {
            subtareas: this.tarea.subtareas,
            porcentaje: this.tarea.porcentaje,
          },
          this.tarea.id
        );
      } catch (err) {
        console.error('Error al sincronizar subtarea:', err);
      }
    }
  }

  async onSubtareaModalEliminada(idSubtarea: string): Promise<void> {
    this.tarea.subtareas = this.tarea.subtareas.filter((s) => s.id !== idSubtarea);
    this.onSubtareasOActividadesChange();

    if (!this.esSubtarea && this.esEdicion && this.tarea.id) {
      try {
        await this.tareasService.update(
          {
            subtareas: this.tarea.subtareas,
            porcentaje: this.tarea.porcentaje,
          },
          this.tarea.id
        );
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

  async enviar(form: NgForm): Promise<void> {
    if (form.invalid || this.guardando) {
      Object.values(form.controls).forEach((c) => c.markAsTouched());
      return;
    }

    if (this.tarea.idEstatus === '4' && !this.tarea.fechaFin) {
      this.tarea.fechaFin = new Date();
    } else if (this.tarea.idEstatus !== '4' && this.tarea.idEstatus !== '5') {
      this.tarea.fechaFin = null;
    }

    // Limpiar idResponsable de idInvolucrados si se duplicó
    if (this.tarea.idResponsable) {
      this.tarea.idInvolucrados = (this.tarea.idInvolucrados || []).filter(
        (id) => id !== this.tarea.idResponsable
      );
    }

    // MODO SUBTAREA
    if (this.esSubtarea) {
      const subResultado = new Subtarea({
        id: this.tarea.id,
        titulo: this.tarea.titulo.trim(),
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

      this.subtareaGuardada.emit(subResultado);
      this.onHide();
      return;
    }

    // MODO TAREA PRINCIPAL
    if (!this.tarea.idTablero) {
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
      if (this.esEdicion && this.tarea.id) {
        await this.tareasService.update(this.tarea, this.tarea.id);
        this.notificarNuevosParticipantes();
        this.guardado.emit({ accion: 'actualizada' });
      } else {
        await this.tareasService.create(this.tarea);
        this.notificarNuevosParticipantes();
        this.guardado.emit({ accion: 'creada' });
      }

      this.onHide();
    } catch (error) {
      console.error('Error al guardar tarea:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo guardar la tarea. Intenta nuevamente.',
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
      customClass: { container: 'swal-topmost' },
    });

    if (!result.isConfirmed) return;

    this.guardando = true;
    try {
      await this.tareasService.archivar(this.tarea.id);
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
      this.guardado.emit({ accion: 'eliminada' });
      this.onHide();
    } finally {
      this.guardando = false;
    }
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
    const nuevosIds = actuales.filter(
      (id) => !this.idsParticipantesOriginales.includes(id)
    );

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
}
