import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AvatarModule } from 'ngx-avatars';
import { DropdownModule } from 'primeng/dropdown';
import { TooltipModule } from 'primeng/tooltip';
import { Subscription } from 'rxjs';
import { AreasService } from '../../../areas/services/areas.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AccessControlService } from '../../../shared/services/access-control.service';
import { Tablero } from '../../../tareas/models/tablero.model';
import { sumarHorasEstimadasTareas, Tarea } from '../../../tareas/models/tarea.model';
import { TablerosService } from '../../../tareas/services/tableros.service';
import { TareasService } from '../../../tareas/services/tareas.service';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { ResponsablesService } from '../../../usuarios/services/responsables.service';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { EstatusSolicitudBadgeComponent } from '../../components/estatus-solicitud-badge/estatus-solicitud-badge.component';
import {
  CATALOGO_ESTATUS_SOLICITUD,
  esEstatusEnFilaDesarrollo,
} from '../../constants/estatus-solicitud.constants';
import { obtenerEtiquetaTipoSolicitud } from '../../constants/tipo-solicitud-desarrollo.type';
import { AutorizarPlanDialogComponent } from '../../dialogs/autorizar-plan-dialog/autorizar-plan-dialog.component';
import { IntegracionTableroDialogComponent } from '../../dialogs/integracion-tablero-dialog/integracion-tablero-dialog.component';
import { SolicitudDetalleDialogComponent } from '../../dialogs/solicitud-detalle-dialog/solicitud-detalle-dialog.component';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { ProyectosDesarrolloService } from '../../services/proyectos-desarrollo.service';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';
import {
  obtenerNombresRestantesProgramadores,
  obtenerProgramadoresDeTablero,
} from '../../utils/programadores-tablero.util';

@Component({
  selector: 'app-backlog-desarrollos-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    AvatarModule,
    DropdownModule,
    TooltipModule,
    PageHeaderComponent,
    EstatusSolicitudBadgeComponent,
    AutorizarPlanDialogComponent,
    IntegracionTableroDialogComponent,
    SolicitudDetalleDialogComponent,
  ],
  templateUrl: './backlog-desarrollos-page.component.html',
  styleUrl: './backlog-desarrollos-page.component.scss',
})
export class BacklogDesarrollosPageComponent implements OnInit, OnDestroy {
  private solicitudesService = inject(SolicitudesDesarrolloService);
  private proyectosService = inject(ProyectosDesarrolloService);
  private areasService = inject(AreasService);
  private tablerosService = inject(TablerosService);
  private tareasService = inject(TareasService);
  private responsablesService = inject(ResponsablesService);
  private accessControl = inject(AccessControlService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  private subs = new Subscription();

  usuarioActual: Usuario | null = null;
  responsableActual: Responsable | null = null;

  solicitudesTodas: SolicitudDesarrollo[] = [];
  proyectosTodos: ProyectoDesarrollo[] = [];
  proyectosActivos: ProyectoDesarrollo[] = [];
  proyectosMap = new Map<string, ProyectoDesarrollo>();
  areasMap = new Map<string, string>();
  tablerosDesarrollo: Tablero[] = [];
  tablerosMap = new Map<string, Tablero>();
  horasPorTableroMap = new Map<string, number>();
  progresoPorTableroMap = new Map<
    string,
    { total: number; completadas: number; porcentaje: number }
  >();
  responsablesTodos: Responsable[] = [];
  responsablesMap = new Map<string, Responsable>();

  readonly opcionesEstatus = CATALOGO_ESTATUS_SOLICITUD;
  readonly obtenerEtiquetaTipo = obtenerEtiquetaTipoSolicitud;

  filtroSegmento:
    | 'TODAS'
    | 'AUTORIZADAS'
    | 'EN_REVISION'
    | 'POST_CONFORMIDAD'
    | 'DESCARTADAS' = 'TODAS';
  filtroEstatus: string | null = null;
  filtroTipoAjuste: 'MENOR' | 'MAYOR' | null = null;
  busqueda = '';
  filtroProyectoId: string | null = null;
  reordenando = false;

  readonly opcionesTipoAjuste = [
    { label: 'Ajuste menor (≤ 8 h)', value: 'MENOR' },
    { label: 'Ajuste mayor (> 8 h)', value: 'MAYOR' },
  ];

  mostrarDetalle = false;
  mostrarIntegracion = false;
  mostrarAutorizarPlan = false;
  solicitudActivaId: string | null = null;

  get puedeGestionarTI(): boolean {
    return this.accessControl.can('desarrollos.gestion_ti.ver');
  }

  get puedeAutorizarDireccion(): boolean {
    return this.accessControl.can('desarrollos.autorizaciones.ver');
  }

  get puedeGestionarCultura(): boolean {
    return this.accessControl.can('desarrollos.cultura.ver');
  }

  get puedeVerTableros(): boolean {
    return this.accessControl.can('desarrollos.tableros.ver');
  }

  get solicitudActiva(): SolicitudDesarrollo | null {
    if (!this.solicitudActivaId) return null;
    return this.solicitudesTodas.find((s) => s.id === this.solicitudActivaId) || null;
  }

  /**
   * Ocupa un lugar activo en la fila de desarrollo (#1..#N).
   * Al firmar conformidad de entrega se libera el lugar para el siguiente en la fila.
   */
  esAutorizada(sol: SolicitudDesarrollo): boolean {
    return esEstatusEnFilaDesarrollo(sol.estatus);
  }

  get colaAutorizada(): SolicitudDesarrollo[] {
    return this.solicitudesTodas
      .filter((s) => this.esAutorizada(s))
      .sort((a, b) => {
        const oa = typeof a.ordenBacklog === 'number' ? a.ordenBacklog : Number.MAX_SAFE_INTEGER;
        const ob = typeof b.ordenBacklog === 'number' ? b.ordenBacklog : Number.MAX_SAFE_INTEGER;
        if (oa !== ob) return oa - ob;
        const fa = a.fechaClasificacion
          ? new Date(a.fechaClasificacion).getTime()
          : new Date(a.fechaCreacion).getTime();
        const fb = b.fechaClasificacion
          ? new Date(b.fechaClasificacion).getTime()
          : new Date(b.fechaCreacion).getTime();
        return fa - fb;
      });
  }

  get enRevisionList(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) =>
        s.estatus === 'PENDIENTE_CLASIFICACION' ||
        s.estatus === 'PENDIENTE_AUTORIZACION_DIRECCION' ||
        s.estatus === 'AUTORIZADA_PENDIENTE_KICKOFF' ||
        s.estatus === 'ALCANCE_FIRMADO_EN_PLANEACION' ||
        s.estatus === 'PENDIENTE_AUTORIZAR_PLAN'
    );
  }

  get postConformidadList(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) =>
        s.estatus === 'CONFORMIDAD_FIRMADA' ||
        s.estatus === 'EN_COMUNICACION_Y_CAPACITACION' ||
        s.estatus === 'LANZAMIENTO_PROGRAMADO' ||
        s.estatus === 'LANZADO' ||
        s.estatus === 'CERRADA'
    );
  }

  get descartadasList(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) => s.estatus === 'DESCARTADA' || s.estatus === 'CANCELADA'
    );
  }

  /**
   * Todas las solicitudes en el Backlog: primero la fila activa priorizada,
   * seguida de las que están en revisión/planeación, luego post-conformidad/cerradas
   * y al final descartadas/canceladas.
   */
  get todasOrdenadasBacklog(): SolicitudDesarrollo[] {
    return [
      ...this.colaAutorizada,
      ...this.enRevisionList,
      ...this.postConformidadList,
      ...this.descartadasList,
    ];
  }

  get cargaHorasFila(): number {
    const total = this.colaAutorizada.reduce((acc, sol) => {
      const horasTareas = sol.idTableroDestino
        ? this.horasPorTableroMap.get(sol.idTableroDestino) || 0
        : 0;
      return acc + horasTareas;
    }, 0);
    return Math.round(total * 100) / 100;
  }

  get solicitudesVisibles(): SolicitudDesarrollo[] {
    const base =
      this.filtroSegmento === 'AUTORIZADAS'
        ? this.colaAutorizada
        : this.filtroSegmento === 'EN_REVISION'
          ? this.enRevisionList
          : this.filtroSegmento === 'POST_CONFORMIDAD'
            ? this.postConformidadList
            : this.filtroSegmento === 'DESCARTADAS'
              ? this.descartadasList
              : this.todasOrdenadasBacklog;

    const q = this.busqueda.trim().toLowerCase();
    return base.filter((s) => {
      if (this.filtroEstatus && s.estatus !== this.filtroEstatus) return false;
      if (this.filtroTipoAjuste && s.tipoAjuste !== this.filtroTipoAjuste) return false;
      if (
        this.filtroProyectoId &&
        s.idProyectoDestino !== this.filtroProyectoId &&
        s.idProyectoSugerido !== this.filtroProyectoId
      ) {
        return false;
      }
      if (q) {
        const proy = this.obtenerNombreProyecto(s).toLowerCase();
        const match =
          s.folio?.toLowerCase().includes(q) ||
          s.titulo?.toLowerCase().includes(q) ||
          s.nombreSolicitante?.toLowerCase().includes(q) ||
          proy.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }

  ngOnInit(): void {
    this.usuarioActual = this.accessControl.obtenerUsuarioSesion();
    try {
      const rawResp = localStorage.getItem('responsable-tareas');
      this.responsableActual = rawResp ? JSON.parse(rawResp) : null;
    } catch {
      this.responsableActual = null;
    }

    this.subs.add(
      this.solicitudesService.solicitudes$.subscribe((lista) => {
        this.solicitudesTodas = lista;
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.proyectosService.proyectos$.subscribe((proyectos) => {
        this.proyectosTodos = proyectos;
        this.proyectosActivos = proyectos.filter((p) => p.activo);
        this.proyectosMap.clear();
        proyectos.forEach((p) => {
          if (p.id) this.proyectosMap.set(p.id, p);
        });
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.areasService.areas$.subscribe((areas) => {
        this.areasMap.clear();
        areas.forEach((a) => {
          if (a.id) this.areasMap.set(String(a.id), a.nombre);
        });
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.tablerosService.tableros$.subscribe((tableros) => {
        this.tablerosDesarrollo = tableros.filter((t) => t.ambito === 'DESARROLLO');
        this.tablerosMap.clear();
        this.tablerosDesarrollo.forEach((t) => {
          if (t.id) this.tablerosMap.set(t.id, t);
        });
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.tareasService.getTodasDeTablerosActivos().subscribe((tareas: Tarea[]) => {
        this.horasPorTableroMap.clear();
        this.progresoPorTableroMap.clear();

        const agrupadas = new Map<string, Tarea[]>();
        for (const t of tareas) {
          if (!t.idTablero) continue;
          const arr = agrupadas.get(t.idTablero) || [];
          arr.push(t);
          agrupadas.set(t.idTablero, arr);
        }

        agrupadas.forEach((lista, idTab) => {
          this.horasPorTableroMap.set(
            idTab,
            Math.round(sumarHorasEstimadasTareas(lista) * 100) / 100
          );
          const completadas = lista.filter((t) => t.idEstatus === '4').length;
          const porcentaje = lista.length > 0 ? Math.round((completadas / lista.length) * 100) : 0;
          this.progresoPorTableroMap.set(idTab, {
            total: lista.length,
            completadas,
            porcentaje,
          });
        });
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.responsablesService.responsables$.subscribe((resp) => {
        this.responsablesTodos = resp;
        this.responsablesMap.clear();
        resp.forEach((r) => {
          if (r.id) this.responsablesMap.set(r.id, r);
        });
        this.cdr.detectChanges();
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  obtenerPosicionGlobal(sol: SolicitudDesarrollo): number {
    const idx = this.colaAutorizada.findIndex((item) => item.id === sol.id);
    return idx >= 0 ? idx + 1 : 0;
  }

  esPrimeroGlobal(sol: SolicitudDesarrollo): boolean {
    return this.colaAutorizada[0]?.id === sol.id;
  }

  esUltimoGlobal(sol: SolicitudDesarrollo): boolean {
    const cola = this.colaAutorizada;
    return cola[cola.length - 1]?.id === sol.id;
  }

  async moverEnFila(sol: SolicitudDesarrollo, direccion: -1 | 1, event: Event): Promise<void> {
    event.stopPropagation();
    if (!this.puedeGestionarTI || this.reordenando || !sol.id || !this.esAutorizada(sol)) return;

    const cola = [...this.colaAutorizada];
    const idx = cola.findIndex((item) => item.id === sol.id);
    const destinoIdx = idx + direccion;
    if (idx < 0 || destinoIdx < 0 || destinoIdx >= cola.length) return;

    [cola[idx], cola[destinoIdx]] = [cola[destinoIdx], cola[idx]];

    const cambios = cola
      .filter((item): item is SolicitudDesarrollo & { id: string } => Boolean(item.id))
      .map((item, index) => ({
        id: item.id,
        ordenBacklog: index + 1,
      }));

    this.reordenando = true;
    try {
      await this.solicitudesService.actualizarOrdenBacklogLote(cambios);
    } finally {
      this.reordenando = false;
    }
  }

  obtenerNombreProyecto(sol: SolicitudDesarrollo): string {
    if (sol.idProyectoDestino) {
      return this.proyectosMap.get(sol.idProyectoDestino)?.nombre || 'Proyecto asignado';
    }
    if (sol.tipoSolicitud === 'PROYECTO_NUEVO') {
      return 'Proyecto nuevo';
    }
    if (sol.idProyectoSugerido) {
      return this.proyectosMap.get(sol.idProyectoSugerido)?.nombre || 'Proyecto existente';
    }
    return 'Por definir';
  }

  obtenerNombreArea(idArea?: string): string {
    if (!idArea) return '';
    return this.areasMap.get(String(idArea)) || '';
  }

  obtenerTablero(sol: SolicitudDesarrollo): Tablero | undefined {
    if (!sol.idTableroDestino) return undefined;
    return this.tablerosMap.get(sol.idTableroDestino);
  }

  obtenerProgresoTablero(idTablero?: string | null): {
    total: number;
    completadas: number;
    porcentaje: number;
  } {
    if (!idTablero) return { total: 0, completadas: 0, porcentaje: 0 };
    return (
      this.progresoPorTableroMap.get(idTablero) || {
        total: 0,
        completadas: 0,
        porcentaje: 0,
      }
    );
  }

  obtenerHorasTablero(idTablero?: string | null): number {
    if (!idTablero) return 0;
    return this.horasPorTableroMap.get(idTablero) || 0;
  }

  obtenerProgramadoresResponsables(sol: SolicitudDesarrollo): Responsable[] {
    return obtenerProgramadoresDeTablero(this.obtenerTablero(sol), this.responsablesMap);
  }

  obtenerNombresRestantes(programadores: Responsable[]): string {
    return obtenerNombresRestantesProgramadores(programadores);
  }

  abrirDetalle(sol: SolicitudDesarrollo, event?: Event): void {
    event?.stopPropagation();
    this.solicitudActivaId = sol.id || null;
    this.mostrarDetalle = true;
  }

  abrirIntegracion(sol: SolicitudDesarrollo, event?: Event): void {
    event?.stopPropagation();
    this.solicitudActivaId = sol.id || null;
    this.mostrarIntegracion = true;
  }

  abrirAutorizarPlan(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarAutorizarPlan = true;
  }

  irACultura(): void {
    if (!this.puedeGestionarCultura) return;
    this.mostrarDetalle = false;
    this.router.navigate(['/main/desarrollos/cultura']);
  }

  navegarATablero(idTablero: string | undefined, event?: Event): void {
    event?.stopPropagation();
    if (!idTablero || !this.puedeVerTableros) return;
    this.mostrarDetalle = false;
    this.router.navigate(['/main/desarrollos/tableros', idTablero]);
  }
}
