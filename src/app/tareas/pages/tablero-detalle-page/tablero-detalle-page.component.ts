import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CdkDragDrop, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';
import { DropdownModule } from 'primeng/dropdown';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { AvatarModule } from 'ngx-avatars';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';

import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { Tablero } from '../../models/tablero.model';
import {
  Subtarea,
  Tarea,
  contarActividades,
  contarSubtareas,
  sumarHorasEstimadasTareas,
} from '../../models/tarea.model';
import {
  ElementoTablero,
  obtenerTodosParticipantesElemento,
  subtareaAElemento,
  tareaAElemento,
} from '../../models/elemento-tablero.model';
import { EstatusTarea } from '../../interfaces/estatus-tarea.interface';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { TablerosService } from '../../services/tableros.service';
import { TareasService } from '../../services/tareas.service';
import { TareaHistorialService } from '../../services/tarea-historial.service';
import { StatusTaskService } from '../../services/status-task.service';
import { ResponsablesService } from '../../../usuarios/services/responsables.service';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { ProyectosDesarrolloService } from '../../../desarrollos/services/proyectos-desarrollo.service';
import { SolicitudesDesarrolloService } from '../../../desarrollos/services/solicitudes-desarrollo.service';
import { ProyectoDesarrollo } from '../../../desarrollos/models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../../desarrollos/models/solicitud-desarrollo.model';

import { TableroKanbanComponent } from '../../components/tablero-kanban/tablero-kanban.component';
import { VistaGanttComponent } from '../../components/vista-gantt/vista-gantt.component';
import {
  EisenhowerCambioEvent,
  VistaEisenhowerComponent,
} from '../../components/vista-eisenhower/vista-eisenhower.component';
import { TableroDialogComponent } from '../../dialogs/tablero-dialog/tablero-dialog.component';
import { TareaDialogComponent } from '../../dialogs/tarea-dialog/tarea-dialog.component';
import { ArchivadasDialogComponent } from '../../dialogs/archivadas-dialog/archivadas-dialog.component';

@Component({
  selector: 'app-tablero-detalle-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DropdownModule,
    ToastModule,
    TooltipModule,
    AvatarModule,
    PageHeaderComponent,
    TableroKanbanComponent,
    VistaGanttComponent,
    VistaEisenhowerComponent,
    TableroDialogComponent,
    TareaDialogComponent,
    ArchivadasDialogComponent,
  ],
  providers: [MessageService],
  templateUrl: './tablero-detalle-page.component.html',
  styleUrl: './tablero-detalle-page.component.scss',
})
export class TableroDetallePageComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private tablerosService = inject(TablerosService);
  private tareasService = inject(TareasService);
  private tareaHistorial = inject(TareaHistorialService);
  private statusTaskService = inject(StatusTaskService);
  private responsablesService = inject(ResponsablesService);
  private sucursalesService = inject(SucursalesService);
  private proyectosDesarrolloService = inject(ProyectosDesarrolloService);
  private solicitudesDesarrolloService = inject(SolicitudesDesarrolloService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);

  private subs = new Subscription();
  private tareasSub?: Subscription;
  private tableroDocSub?: Subscription;

  idTableroActual: string = '';
  tablero: Tablero | null = null;
  cargandoTablero: boolean = true;

  responsableActual: Responsable | null = null;

  // Catálogos y mapas
  tablerosTodos: Tablero[] = [];
  tablerosMap = new Map<string, Tablero>();
  responsablesTodos: Responsable[] = [];
  responsablesMap = new Map<string, Responsable>();
  estatusTareas: EstatusTarea[] = [];
  sucursalesMap = new Map<string, string>();
  proyectosDesarrolloMap = new Map<string, ProyectoDesarrollo>();
  solicitudesDesarrolloMap = new Map<string, SolicitudDesarrollo>();

  // Vista y filtros
  vistaActiva: 'KANBAN' | 'GANTT' | 'EISENHOWER' = 'KANBAN';
  textoBusqueda: string = '';
  filtroResponsableId: string | null = null;
  filtroPrioridad: string | null = null;
  filtroTipoElemento: 'TODOS' | 'TAREA' | 'SUBTAREA' = 'TODOS';

  readonly prioridadesFiltro = [
    { label: 'C1 — Urgente e Importante', value: '1' },
    { label: 'C2 — Importante', value: '2' },
    { label: 'C3 — Urgente', value: '3' },
    { label: 'C4 — Puede esperar', value: '4' },
  ];

  readonly tiposElementoFiltro = [
    { label: 'Tareas y Subtareas', value: 'TODOS' },
    { label: 'Solo Tareas', value: 'TAREA' },
    { label: 'Solo Subtareas', value: 'SUBTAREA' },
  ];

  // Tareas y elementos (Tareas + Subtareas)
  tareasActivas: Tarea[] = [];
  elementosFiltrados: ElementoTablero[] = [];
  toDo: ElementoTablero[] = [];
  working: ElementoTablero[] = [];
  check: ElementoTablero[] = [];
  done: ElementoTablero[] = [];

  // Modales
  mostrarModalTablero: boolean = false;
  mostrarModalArchivadas: boolean = false;

  mostrarModalTarea: boolean = false;
  esSubtareaModal: boolean = false;
  tareaParaEditar: Tarea | null = null;
  subtareaParaEditar: Subtarea | null = null;
  tareaPadreDeSubtarea: Tarea | null = null;
  estatusNuevaTarea: string = '1';

  ngOnInit(): void {
    const rawResp = localStorage.getItem('responsable-tareas');
    if (rawResp) {
      try {
        this.responsableActual = JSON.parse(rawResp);
      } catch {
        this.responsableActual = null;
      }
    }

    this.subs.add(
      this.tablerosService.tableros$.subscribe((tableros) => {
        this.tablerosTodos = tableros;
        this.tablerosMap.clear();
        tableros.forEach((t) => {
          if (t.id) this.tablerosMap.set(t.id, t);
        });

        if (this.idTableroActual && this.tablerosMap.has(this.idTableroActual)) {
          this.tablero = this.tablerosMap.get(this.idTableroActual) ?? null;
          this.cargandoTablero = false;
        }
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.responsablesService.responsables$.subscribe((responsables) => {
        this.responsablesTodos = [...responsables].sort((a, b) =>
          (a.nombre || '').localeCompare(b.nombre || '')
        );
        this.responsablesMap.clear();
        responsables.forEach((r) => {
          if (r.id) this.responsablesMap.set(r.id, r);
        });
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.statusTaskService.estatus$.subscribe((estatus) => {
        this.estatusTareas = estatus;
      })
    );

    this.subs.add(
      this.sucursalesService.get().subscribe((sucursales) => {
        this.sucursalesMap.clear();
        sucursales.forEach((s) => {
          if (s.id) this.sucursalesMap.set(s.id, s.nombre);
        });
      })
    );

    this.subs.add(
      this.proyectosDesarrolloService.proyectos$.subscribe((proyectos) => {
        this.proyectosDesarrolloMap.clear();
        proyectos.forEach((p) => {
          if (p.id) this.proyectosDesarrolloMap.set(p.id, p);
        });
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.solicitudesDesarrolloService.solicitudes$.subscribe((solicitudes) => {
        this.solicitudesDesarrolloMap.clear();
        solicitudes.forEach((s) => {
          if (s.id) this.solicitudesDesarrolloMap.set(s.id, s);
        });
        this.cdr.detectChanges();
      })
    );

    // Suscribirse al parámetro de ruta :idTablero
    this.subs.add(
      this.route.paramMap.subscribe((params) => {
        const id = params.get('idTablero') || '';
        if (!id) {
          this.volverATableros();
          return;
        }
        this.cargarTablero(id);
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.tareasSub?.unsubscribe();
    this.tableroDocSub?.unsubscribe();
  }

  private cargarTablero(idTablero: string): void {
    this.idTableroActual = idTablero;
    this.limpiarFiltros();

    const enMemoria = this.tablerosMap.get(idTablero);
    if (enMemoria) {
      this.tablero = enMemoria;
      this.cargandoTablero = false;
    } else {
      this.cargandoTablero = true;
    }

    this.tableroDocSub?.unsubscribe();
    this.tableroDocSub = this.tablerosService.getById(idTablero).subscribe({
      next: (docTab) => {
        this.tablero = docTab && !docTab.eliminado ? docTab : null;
        this.cargandoTablero = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.tablero = null;
        this.cargandoTablero = false;
        this.cdr.detectChanges();
      },
    });

    this.tareasSub?.unsubscribe();
    this.tareasSub = this.tareasService.getByTablero(idTablero).subscribe((tareas) => {
      this.tareasActivas = tareas;
      this.distribuirColumnas();
    });
  }

  // ==================== NAVEGACIÓN ====================

  get esTableroDesarrollo(): boolean {
    if (this.tablero?.ambito === 'DESARROLLO') return true;
    return this.route.snapshot.data?.['ambito'] === 'DESARROLLO';
  }

  get rutaBaseTableros(): string {
    return this.esTableroDesarrollo
      ? '/main/desarrollos/tableros'
      : '/main/tableros-proyectos';
  }

  get proyectoVinculado(): ProyectoDesarrollo | undefined {
    const idProy = this.tablero?.idProyectoDesarrollo;
    return idProy ? this.proyectosDesarrolloMap.get(idProy) : undefined;
  }

  get solicitudVinculada(): SolicitudDesarrollo | undefined {
    const idSol = this.tablero?.idSolicitudDesarrollo;
    return idSol ? this.solicitudesDesarrolloMap.get(idSol) : undefined;
  }

  get totalHorasEstimadasTablero(): number {
    return Math.round(sumarHorasEstimadasTareas(this.tareasActivas) * 100) / 100;
  }

  volverATableros(): void {
    this.router.navigate([this.rutaBaseTableros]);
  }

  onCambiarTableroDesdeSelector(idTablero: string): void {
    if (!idTablero || idTablero === this.idTableroActual) return;
    this.router.navigate([this.rutaBaseTableros, idTablero]);
  }

  // ==================== GETTERS Y FILTROS ====================

  get tablerosActivosParaSelector(): Tablero[] {
    const idResp = this.responsableActual?.id || '';
    const ambitoActual = this.esTableroDesarrollo ? 'DESARROLLO' : 'GENERAL';
    return this.tablerosTodos.filter((t) => {
      if ((t.ambito || 'GENERAL') !== ambitoActual) return false;
      if (t.archivado && t.id !== this.idTableroActual) return false;
      if (t.visibleGlobal) return true;
      if (!idResp) return true;
      return (
        t.idResponsableCreador === idResp ||
        (t.idsResponsables?.includes(idResp) ?? false)
      );
    });
  }

  get miembrosTablero(): Responsable[] {
    if (!this.tablero?.idsResponsables?.length) return [];
    return this.tablero.idsResponsables
      .map((id) => this.responsablesMap.get(id))
      .filter((r): r is Responsable => !!r);
  }

  get responsablesFiltroOpciones(): Responsable[] {
    return this.miembrosTablero.length > 0 ? this.miembrosTablero : this.responsablesTodos;
  }

  get hayFiltrosActivos(): boolean {
    return Boolean(
      this.textoBusqueda.trim() ||
        this.filtroResponsableId ||
        this.filtroPrioridad ||
        this.filtroTipoElemento !== 'TODOS'
    );
  }

  get tareasParaGantt(): Tarea[] {
    const q = this.textoBusqueda.trim().toLowerCase();
    return this.tareasActivas.filter((t) => {
      if (
        this.filtroResponsableId &&
        !obtenerTodosParticipantesElemento(t).includes(this.filtroResponsableId)
      ) {
        return false;
      }
      if (this.filtroPrioridad && t.idEisenhower !== this.filtroPrioridad) {
        return false;
      }
      if (q) {
        const matchTitulo = t.titulo?.toLowerCase().includes(q);
        const matchSub = (t.subtareas || []).some((s) =>
          s.titulo?.toLowerCase().includes(q)
        );
        if (!matchTitulo && !matchSub) return false;
      }
      return true;
    });
  }

  distribuirColumnas(): void {
    const q = this.textoBusqueda.trim().toLowerCase();
    const base: ElementoTablero[] = [];

    for (const tarea of this.tareasActivas) {
      base.push(tareaAElemento(tarea));
      for (const st of tarea.subtareas || []) {
        if (!st.eliminado) {
          base.push(subtareaAElemento(st, tarea));
        }
      }
    }

    this.elementosFiltrados = base.filter((el) => {
      if (this.filtroTipoElemento !== 'TODOS' && el.tipo !== this.filtroTipoElemento) {
        return false;
      }
      if (
        this.filtroResponsableId &&
        !obtenerTodosParticipantesElemento(el).includes(this.filtroResponsableId)
      ) {
        return false;
      }
      if (this.filtroPrioridad && el.idEisenhower !== this.filtroPrioridad) {
        return false;
      }
      if (q) {
        const matchTitulo = el.titulo?.toLowerCase().includes(q);
        const matchPadre =
          el.tipo === 'SUBTAREA' &&
          el.tareaPadre?.titulo?.toLowerCase().includes(q);
        const matchAct =
          el.tipo === 'SUBTAREA'
            ? (el.subtarea?.actividades || []).some((a) =>
                a.titulo?.toLowerCase().includes(q)
              )
            : (el.tareaPadre?.actividades || []).some((a) =>
                a.titulo?.toLowerCase().includes(q)
              );
        if (!matchTitulo && !matchPadre && !matchAct) return false;
      }
      return true;
    });

    this.toDo = this.elementosFiltrados.filter((e) => e.idEstatus === '1');
    this.working = this.elementosFiltrados.filter((e) => e.idEstatus === '2');
    this.check = this.elementosFiltrados.filter((e) => e.idEstatus === '3');
    this.done = this.elementosFiltrados.filter((e) => e.idEstatus === '4');
    this.cdr.detectChanges();
  }

  limpiarFiltros(): void {
    this.textoBusqueda = '';
    this.filtroResponsableId = null;
    this.filtroPrioridad = null;
    this.filtroTipoElemento = 'TODOS';
    this.distribuirColumnas();
  }

  // ==================== DRAG & DROP ====================

  async onDropKanban(event: CdkDragDrop<ElementoTablero[]>): Promise<void> {
    const movido = event.item.data as ElementoTablero;
    if (!movido) return;

    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );
    }

    const estatusAnterior = String(
      movido.idEstatus ||
        (movido.tipo === 'TAREA' ? movido.tareaPadre.idEstatus : movido.subtarea?.idEstatus) ||
        '1'
    );
    const nuevoEstatus = this.mapearEstatusDesdeLista(event.container.id);
    const cambioEstatus = estatusAnterior !== nuevoEstatus;
    movido.idEstatus = nuevoEstatus;

    if (movido.tipo === 'TAREA' && movido.tareaPadre.id) {
      movido.tareaPadre.idEstatus = nuevoEstatus;
      const fechaFin = nuevoEstatus === '4' ? new Date() : null;

      await this.tareasService.actualizarEstatus(movido.tareaPadre.id, nuevoEstatus, fechaFin);

      if (cambioEstatus) {
        await this.tareaHistorial.registrarCambioEstatus(
          movido.tareaPadre.id,
          estatusAnterior,
          nuevoEstatus,
          this.estatusTareas,
          this.responsableActual
        );
      }

      this.actualizarOrdenColumna(event.container.data);
      if (event.previousContainer !== event.container) {
        this.actualizarOrdenColumna(event.previousContainer.data);
      }

      this.mostrarToast('success', 'Actualizado', 'Estatus de tarea actualizado');
      return;
    }

    if (movido.tipo === 'SUBTAREA' && movido.subtarea && movido.tareaPadre.id) {
      movido.subtarea.idEstatus = nuevoEstatus;
      movido.subtarea.terminado = nuevoEstatus === '4';
      movido.subtarea.fechaFin = nuevoEstatus === '4' ? new Date() : null;
      if (nuevoEstatus === '4') {
        movido.subtarea.porcentaje = 100;
        movido.porcentaje = 100;
      }

      this.recalcularProgresoPadre(movido.tareaPadre);

      await this.tareasService.actualizarSubtareas(
        movido.tareaPadre.id,
        movido.tareaPadre.subtareas,
        movido.tareaPadre.porcentaje
      );

      if (cambioEstatus) {
        await Promise.all([
          this.tareaHistorial.registrarCambioEstatus(
            movido.subtarea.id,
            estatusAnterior,
            nuevoEstatus,
            this.estatusTareas,
            this.responsableActual
          ),
          this.tareaHistorial.registrarCambioEstatusSubtareaEnPadre(
            movido.tareaPadre.id,
            movido.subtarea.titulo,
            estatusAnterior,
            nuevoEstatus,
            this.estatusTareas,
            this.responsableActual
          ),
        ]);
      }

      this.mostrarToast('success', 'Subtarea actualizada', 'Estatus de subtarea actualizado');
    }
  }

  async onCambiarCuadranteEisenhower(event: EisenhowerCambioEvent): Promise<void> {
    const el = event.elemento;

    if (el.tipo === 'TAREA' && el.tareaPadre.id) {
      await this.tareasService.update(
        {
          idEisenhower: event.idEisenhower,
          urgente: event.urgente,
          importante: event.importante,
        },
        el.tareaPadre.id
      );
      this.mostrarToast('success', 'Prioridad actualizada', 'Cuadrante Eisenhower actualizado');
      return;
    }

    if (el.tipo === 'SUBTAREA' && el.subtarea && el.tareaPadre.id) {
      el.subtarea.idEisenhower = event.idEisenhower;
      el.subtarea.urgente = event.urgente;
      el.subtarea.importante = event.importante;

      await this.tareasService.update(
        { subtareas: el.tareaPadre.subtareas },
        el.tareaPadre.id
      );
      this.mostrarToast(
        'success',
        'Prioridad actualizada',
        'Cuadrante Eisenhower de subtarea actualizado'
      );
    }
  }

  private actualizarOrdenColumna(lista: ElementoTablero[]): void {
    let ordenTarea = 0;
    lista.forEach((item) => {
      if (item.tipo === 'TAREA' && item.tareaPadre.id) {
        if (item.tareaPadre.orden !== ordenTarea) {
          item.tareaPadre.orden = ordenTarea;
          item.orden = ordenTarea;
          this.tareasService.update({ orden: ordenTarea }, item.tareaPadre.id);
        }
        ordenTarea++;
      }
    });
  }

  private recalcularProgresoPadre(tareaPadre: Tarea): void {
    const subs = contarSubtareas(tareaPadre.subtareas);
    const acts = contarActividades(tareaPadre.actividades);
    const total = subs.total + acts.total;
    if (total > 0) {
      tareaPadre.porcentaje = Math.round(((subs.completadas + acts.completadas) / total) * 100);
    }
  }

  private mapearEstatusDesdeLista(listId: string): string {
    switch (listId) {
      case 'todoList':
        return '1';
      case 'workingList':
        return '2';
      case 'checkList':
        return '3';
      case 'doneList':
        return '4';
      default:
        return '1';
    }
  }

  // ==================== MODALES ====================

  onTableroGuardado(ev: { accion: string; id?: string }): void {
    if (ev.accion === 'actualizado') {
      this.mostrarToast('success', 'Tablero actualizado', 'Cambios guardados correctamente');
    } else if (ev.accion === 'archivado') {
      this.mostrarToast('info', 'Estado actualizado', 'Se actualizó el archivo del tablero');
    } else if (ev.accion === 'eliminado') {
      this.volverATableros();
    }
  }

  abrirModalCrearTarea(idEstatus: string = '1'): void {
    this.esSubtareaModal = false;
    this.tareaParaEditar = null;
    this.subtareaParaEditar = null;
    this.tareaPadreDeSubtarea = null;
    this.estatusNuevaTarea = idEstatus;
    this.mostrarModalTarea = true;
  }

  abrirModalDetalleElemento(elemento: ElementoTablero): void {
    if (elemento.tipo === 'SUBTAREA' && elemento.subtarea) {
      this.esSubtareaModal = true;
      this.tareaParaEditar = null;
      this.subtareaParaEditar = elemento.subtarea;
      this.tareaPadreDeSubtarea = elemento.tareaPadre;
      this.mostrarModalTarea = true;
      return;
    }
    this.abrirModalDetalleTarea(elemento.tareaPadre);
  }

  abrirModalDetalleTarea(tarea: Tarea): void {
    this.esSubtareaModal = false;
    this.tareaParaEditar = tarea;
    this.subtareaParaEditar = null;
    this.tareaPadreDeSubtarea = null;
    this.mostrarModalTarea = true;
  }

  onTareaGuardada(ev: { accion: string }): void {
    const mensajes: Record<string, [string, string, string]> = {
      creada: ['success', 'Tarea creada', 'Se agregó la tarea al tablero'],
      actualizada: ['success', 'Cambios guardados', 'Tarea actualizada correctamente'],
      archivada: ['info', 'Archivada', 'La tarea se movió a archivadas'],
      eliminada: ['warn', 'Eliminada', 'La tarea fue eliminada'],
    };
    const msg = mensajes[ev.accion];
    if (msg) {
      this.mostrarToast(msg[0], msg[1], msg[2]);
    }
  }

  async onSubtareaDirectaGuardada(subActualizada: Subtarea): Promise<void> {
    if (!this.tareaPadreDeSubtarea?.id) return;
    const padre = this.tareaPadreDeSubtarea;
    const idx = (padre.subtareas || []).findIndex((s) => s.id === subActualizada.id);
    if (idx !== -1) {
      padre.subtareas[idx] = subActualizada;
    } else {
      padre.subtareas.push(subActualizada);
    }

    this.recalcularProgresoPadre(padre);

    await this.tareasService.update(
      {
        subtareas: padre.subtareas,
        porcentaje: padre.porcentaje,
      },
      padre.id!
    );

    this.mostrarToast('success', 'Subtarea actualizada', 'Cambios guardados correctamente');
  }

  async onSubtareaDirectaEliminada(idSubtarea: string): Promise<void> {
    if (!this.tareaPadreDeSubtarea?.id) return;
    const padre = this.tareaPadreDeSubtarea;
    padre.subtareas = (padre.subtareas || []).filter((s) => s.id !== idSubtarea);

    this.recalcularProgresoPadre(padre);

    await this.tareasService.update(
      {
        subtareas: padre.subtareas,
        porcentaje: padre.porcentaje,
      },
      padre.id!
    );

    this.mostrarToast('warn', 'Subtarea eliminada', 'Se eliminó la subtarea de la tarea principal');
  }

  async onArchivarElementoRapido(elemento: ElementoTablero): Promise<void> {
    if (elemento.tipo !== 'TAREA' || !elemento.tareaPadre.id) return;
    const tarea = elemento.tareaPadre;
    const result = await Swal.fire({
      title: '¿Archivar tarea?',
      text: `"${tarea.titulo}" pasará al historial de archivadas.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, archivar',
      cancelButtonText: 'Cancelar',
      customClass: { container: 'swal-topmost' },
    });

    if (!result.isConfirmed) return;

    await this.tareasService.archivar(tarea.id!);
    this.mostrarToast('success', 'Archivada', 'Tarea archivada correctamente');
  }

  obtenerSiguienteOrden(idEstatus: string): number {
    return this.tareasActivas.filter((t) => t.idEstatus === idEstatus).length;
  }

  mostrarToast(severity: string, summary: string, detail: string): void {
    this.messageService.add({ severity, summary, detail, life: 2800 });
  }
}
