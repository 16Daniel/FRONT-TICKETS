import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CdkDragDrop, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';
import { AvatarModule } from 'ngx-avatars';
import { MessageService } from 'primeng/api';
import { DropdownModule } from 'primeng/dropdown';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';

import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { TableroKanbanComponent } from '../../../tareas/components/tablero-kanban/tablero-kanban.component';
import {
  EisenhowerCambioEvent,
  VistaEisenhowerComponent,
} from '../../../tareas/components/vista-eisenhower/vista-eisenhower.component';
import { VistaGanttComponent } from '../../../tareas/components/vista-gantt/vista-gantt.component';
import { TableroDialogComponent } from '../../../tareas/dialogs/tablero-dialog/tablero-dialog.component';
import { TareaDialogComponent } from '../../../tareas/dialogs/tarea-dialog/tarea-dialog.component';
import { EstatusTarea } from '../../../tareas/interfaces/estatus-tarea.interface';
import {
  ElementoTablero,
  obtenerTodosParticipantesElemento,
  subtareaAElemento,
  tareaAElemento,
} from '../../../tareas/models/elemento-tablero.model';
import { Tablero } from '../../../tareas/models/tablero.model';
import {
  contarActividades,
  contarSubtareas,
  Subtarea,
  sumarHorasEstimadasTareas,
  Tarea,
} from '../../../tareas/models/tarea.model';
import { StatusTaskService } from '../../../tareas/services/status-task.service';
import { TablerosService } from '../../../tareas/services/tableros.service';
import { TareaHistorialService } from '../../../tareas/services/tarea-historial.service';
import { TareasService } from '../../../tareas/services/tareas.service';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { ResponsablesService } from '../../../usuarios/services/responsables.service';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { ProyectosDesarrolloService } from '../../services/proyectos-desarrollo.service';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-tableros-desarrollo-page',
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
  ],
  providers: [MessageService],
  templateUrl: './tableros-desarrollo-page.component.html',
  styleUrl: './tableros-desarrollo-page.component.scss',
})
export class TablerosDesarrolloPageComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private tablerosService = inject(TablerosService);
  private tareasService = inject(TareasService);
  private tareaHistorial = inject(TareaHistorialService);
  private statusTaskService = inject(StatusTaskService);
  private responsablesService = inject(ResponsablesService);
  private sucursalesService = inject(SucursalesService);
  private proyectosService = inject(ProyectosDesarrolloService);
  private solicitudesService = inject(SolicitudesDesarrolloService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);

  private subs = new Subscription();

  responsableActual: Responsable | null = null;

  // Solo tableros con ambito === 'DESARROLLO'
  tablerosDesarrollo: Tablero[] = [];
  tablerosMap = new Map<string, Tablero>();

  proyectosCatalogo: ProyectoDesarrollo[] = [];
  proyectosMap = new Map<string, ProyectoDesarrollo>();
  solicitudesMap = new Map<string, SolicitudDesarrollo>();

  responsablesTodos: Responsable[] = [];
  responsablesMap = new Map<string, Responsable>();
  estatusTareas: EstatusTarea[] = [];
  sucursalesMap = new Map<string, string>();

  todasTareasTableros: Tarea[] = [];

  modoPrincipal: 'TABLEROS' | 'MIS_TAREAS' = 'TABLEROS';
  vistaActiva: 'KANBAN' | 'GANTT' | 'EISENHOWER' = 'KANBAN';

  // Filtros en Tableros
  busquedaTableros = '';
  filtroProyectoCatalogoId: string | null = null;
  mostrarTablerosArchivados = false;

  // Filtros en Mis Tareas de Desarrollo
  textoBusqueda = '';
  filtroPrioridad: string | null = null;
  filtroTipoElemento: 'TODOS' | 'TAREA' | 'SUBTAREA' = 'TODOS';
  filtroTableroMisTareasId: string | null = null;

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

  elementosFiltrados: ElementoTablero[] = [];
  toDo: ElementoTablero[] = [];
  working: ElementoTablero[] = [];
  check: ElementoTablero[] = [];
  done: ElementoTablero[] = [];

  mostrarModalTablero = false;
  tableroParaEditar: Tablero | null = null;

  mostrarModalTarea = false;
  esSubtareaModal = false;
  tareaParaEditar: Tarea | null = null;
  subtareaParaEditar: Subtarea | null = null;
  tareaPadreDeSubtarea: Tarea | null = null;
  estatusNuevaTarea = '1';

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
      this.route.queryParamMap.subscribe((params) => {
        const idProy = params.get('proyecto');
        if (idProy) {
          this.filtroProyectoCatalogoId = idProy;
        }
      })
    );

    this.subs.add(
      this.tablerosService.tableros$.subscribe((tableros) => {
        const soloDev = tableros.filter((t) => t.ambito === 'DESARROLLO');
        this.tablerosDesarrollo = soloDev;
        this.tablerosMap.clear();
        soloDev.forEach((t) => {
          if (t.id) this.tablerosMap.set(t.id, t);
        });
        if (this.modoPrincipal === 'MIS_TAREAS') {
          this.distribuirColumnas();
        }
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.proyectosService.proyectos$.subscribe((proyectos) => {
        this.proyectosCatalogo = proyectos;
        this.proyectosMap.clear();
        proyectos.forEach((p) => {
          if (p.id) this.proyectosMap.set(p.id, p);
        });
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.solicitudesService.solicitudes$.subscribe((solicitudes) => {
        this.solicitudesMap.clear();
        solicitudes.forEach((s) => {
          if (s.id) this.solicitudesMap.set(s.id, s);
        });
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.tareasService.getTodasDeTablerosActivos().subscribe((tareas) => {
        this.todasTareasTableros = tareas;
        if (this.modoPrincipal === 'MIS_TAREAS') {
          this.distribuirColumnas();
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
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get tablerosVisibles(): Tablero[] {
    const idResp = this.responsableActual?.id || '';
    const base = this.tablerosDesarrollo.filter((t) => {
      if (!this.mostrarTablerosArchivados && t.archivado) return false;
      if (this.filtroProyectoCatalogoId && t.idProyectoDesarrollo !== this.filtroProyectoCatalogoId) {
        return false;
      }
      if (t.visibleGlobal) return true;
      if (!idResp) return true;
      if (t.idResponsableCreador === idResp) return true;
      return t.idsResponsables?.includes(idResp) ?? false;
    });

    const q = this.busquedaTableros.trim().toLowerCase();
    if (!q) return base;
    return base.filter((t) => {
      const folio = this.obtenerSolicitudDeTablero(t)?.folio || '';
      const proy = this.obtenerProyectoDeTablero(t)?.nombre || '';
      return (
        t.nombre?.toLowerCase().includes(q) ||
        t.descripcion?.toLowerCase().includes(q) ||
        folio.toLowerCase().includes(q) ||
        proy.toLowerCase().includes(q)
      );
    });
  }

  get tablerosActivosParaSelector(): Tablero[] {
    const idResp = this.responsableActual?.id || '';
    return this.tablerosDesarrollo.filter((t) => {
      if (t.archivado) return false;
      if (t.visibleGlobal) return true;
      if (!idResp) return true;
      return (
        t.idResponsableCreador === idResp ||
        (t.idsResponsables?.includes(idResp) ?? false)
      );
    });
  }

  get kpiTableros() {
    const idsVisibles = new Set(
      this.tablerosActivosParaSelector.map((t) => t.id).filter(Boolean)
    );
    const tareasVisibles = this.todasTareasTableros.filter((t) =>
      idsVisibles.has(t.idTablero)
    );

    return {
      tableros: this.tablerosActivosParaSelector.length,
      horasEstimadas: Math.round(sumarHorasEstimadasTareas(tareasVisibles) * 100) / 100,
      enProceso: tareasVisibles.filter((t) => t.idEstatus === '1' || t.idEstatus === '2' || t.idEstatus === '3').length,
      completadas: tareasVisibles.filter((t) => t.idEstatus === '4').length,
    };
  }

  obtenerProyectoDeTablero(tab: Tablero): ProyectoDesarrollo | undefined {
    if (!tab.idProyectoDesarrollo) return undefined;
    return this.proyectosMap.get(tab.idProyectoDesarrollo);
  }

  obtenerSolicitudDeTablero(tab: Tablero): SolicitudDesarrollo | undefined {
    if (!tab.idSolicitudDesarrollo) return undefined;
    return this.solicitudesMap.get(tab.idSolicitudDesarrollo);
  }

  obtenerEstadisticasTablero(idTablero?: string): {
    total: number;
    completadas: number;
    porcentaje: number;
    horasEstimadas: number;
  } {
    if (!idTablero) return { total: 0, completadas: 0, porcentaje: 0, horasEstimadas: 0 };
    const lista = this.todasTareasTableros.filter((t) => t.idTablero === idTablero);
    const completadas = lista.filter((t) => t.idEstatus === '4').length;
    const porcentaje = lista.length > 0 ? Math.round((completadas / lista.length) * 100) : 0;
    const horasEstimadas = Math.round(sumarHorasEstimadasTareas(lista) * 100) / 100;
    return { total: lista.length, completadas, porcentaje, horasEstimadas };
  }

  obtenerMiembrosTablero(tablero: Tablero): Responsable[] {
    return (tablero.idsResponsables || [])
      .map((id) => this.responsablesMap.get(id))
      .filter((r): r is Responsable => !!r);
  }

  abrirTablero(tablero: Tablero): void {
    if (!tablero.id) return;
    this.router.navigate(['/main/desarrollos/tableros', tablero.id]);
  }

  cambiarModoPrincipal(modo: 'TABLEROS' | 'MIS_TAREAS'): void {
    this.modoPrincipal = modo;
    this.limpiarFiltrosTareas();
    if (modo === 'MIS_TAREAS') {
      this.distribuirColumnas();
    }
  }

  get hayFiltrosTareasActivos(): boolean {
    return Boolean(
      this.textoBusqueda.trim() ||
        this.filtroPrioridad ||
        this.filtroTipoElemento !== 'TODOS' ||
        this.filtroTableroMisTareasId
    );
  }

  get tareasParaGantt(): Tarea[] {
    const idResp = this.responsableActual?.id || '';
    if (!idResp) return [];

    const base = this.todasTareasTableros.filter((t) => {
      if (!this.tablerosMap.has(t.idTablero)) return false;
      const enTarea = obtenerTodosParticipantesElemento(t).includes(idResp);
      const enSubtarea = (t.subtareas || []).some(
        (st) => !st.eliminado && obtenerTodosParticipantesElemento(st).includes(idResp)
      );
      return enTarea || enSubtarea;
    });

    const q = this.textoBusqueda.trim().toLowerCase();
    return base.filter((t) => {
      if (this.filtroTableroMisTareasId && t.idTablero !== this.filtroTableroMisTareasId) {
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
    const idResp = this.responsableActual?.id || '';
    const base: ElementoTablero[] = [];

    if (idResp) {
      for (const tarea of this.todasTareasTableros) {
        if (!this.tablerosMap.has(tarea.idTablero)) continue;
        if (obtenerTodosParticipantesElemento(tarea).includes(idResp)) {
          base.push(tareaAElemento(tarea));
        }
        for (const st of tarea.subtareas || []) {
          if (st.eliminado) continue;
          if (obtenerTodosParticipantesElemento(st).includes(idResp)) {
            base.push(subtareaAElemento(st, tarea));
          }
        }
      }
    }

    const q = this.textoBusqueda.trim().toLowerCase();
    this.elementosFiltrados = base.filter((el) => {
      if (this.filtroTipoElemento !== 'TODOS' && el.tipo !== this.filtroTipoElemento) {
        return false;
      }
      if (this.filtroTableroMisTareasId && el.idTablero !== this.filtroTableroMisTareasId) {
        return false;
      }
      if (this.filtroPrioridad && el.idEisenhower !== this.filtroPrioridad) {
        return false;
      }
      if (q) {
        const matchTitulo = el.titulo?.toLowerCase().includes(q);
        const matchPadre =
          el.tipo === 'SUBTAREA' && el.tareaPadre?.titulo?.toLowerCase().includes(q);
        if (!matchTitulo && !matchPadre) return false;
      }
      return true;
    });

    this.toDo = this.elementosFiltrados.filter((e) => e.idEstatus === '1');
    this.working = this.elementosFiltrados.filter((e) => e.idEstatus === '2');
    this.check = this.elementosFiltrados.filter((e) => e.idEstatus === '3');
    this.done = this.elementosFiltrados.filter((e) => e.idEstatus === '4');
    this.cdr.detectChanges();
  }

  limpiarFiltrosTareas(): void {
    this.textoBusqueda = '';
    this.filtroPrioridad = null;
    this.filtroTipoElemento = 'TODOS';
    this.filtroTableroMisTareasId = null;
    this.distribuirColumnas();
  }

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
      this.mostrarToast('success', 'Prioridad actualizada', 'Cuadrante Eisenhower actualizado');
    }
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

  abrirModalCrearTablero(): void {
    this.tableroParaEditar = null;
    this.mostrarModalTablero = true;
  }

  abrirModalEditarTablero(tablero: Tablero, event?: MouseEvent): void {
    event?.stopPropagation();
    this.tableroParaEditar = tablero;
    this.mostrarModalTablero = true;
  }

  onTableroGuardado(ev: { accion: string }): void {
    if (ev.accion === 'creado') {
      this.mostrarToast('success', 'Tablero creado', 'El tablero de desarrollo ya está disponible');
    } else if (ev.accion === 'actualizado') {
      this.mostrarToast('success', 'Tablero actualizado', 'Cambios guardados correctamente');
    }
  }

  abrirModalCrearTarea(idEstatus: string = '1'): void {
    if (this.tablerosActivosParaSelector.length === 0) {
      this.mostrarToast(
        'warn',
        'Crea un tablero primero',
        'Necesitas al menos un tablero de desarrollo para crear tareas'
      );
      this.abrirModalCrearTablero();
      return;
    }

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
      creada: ['success', 'Tarea creada', 'Se agregó la tarea al tablero de desarrollo'],
      actualizada: ['success', 'Cambios guardados', 'Tarea actualizada correctamente'],
      archivada: ['info', 'Archivada', 'La tarea se movió a archivadas'],
      eliminada: ['warn', 'Eliminada', 'La tarea fue eliminada'],
    };
    const msg = mensajes[ev.accion];
    if (msg) this.mostrarToast(msg[0], msg[1], msg[2]);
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
      { subtareas: padre.subtareas, porcentaje: padre.porcentaje },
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
      { subtareas: padre.subtareas, porcentaje: padre.porcentaje },
      padre.id!
    );
    this.mostrarToast('warn', 'Subtarea eliminada', 'Se eliminó la subtarea');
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

  private mostrarToast(severity: string, summary: string, detail: string): void {
    this.messageService.add({ severity, summary, detail, life: 2500 });
  }
}
