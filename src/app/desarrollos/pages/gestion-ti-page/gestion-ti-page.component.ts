import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DropdownModule } from 'primeng/dropdown';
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
import { TablaSolicitudesComponent } from '../../components/tabla-solicitudes/tabla-solicitudes.component';
import { esEstatusEnFilaDesarrollo } from '../../constants/estatus-solicitud.constants';
import { AutorizarPlanDialogComponent } from '../../dialogs/autorizar-plan-dialog/autorizar-plan-dialog.component';
import { ClasificarSolicitudDialogComponent } from '../../dialogs/clasificar-solicitud-dialog/clasificar-solicitud-dialog.component';
import { DecisionDireccionDialogComponent } from '../../dialogs/decision-direccion-dialog/decision-direccion-dialog.component';
import { IntegracionTableroDialogComponent } from '../../dialogs/integracion-tablero-dialog/integracion-tablero-dialog.component';
import { PlanTrabajoDialogComponent } from '../../dialogs/plan-trabajo-dialog/plan-trabajo-dialog.component';
import { SolicitudDetalleDialogComponent } from '../../dialogs/solicitud-detalle-dialog/solicitud-detalle-dialog.component';
import { FiltroEmbudoBacklog } from '../../constants/filtro-embudo-backlog.type';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { ProyectosDesarrolloService } from '../../services/proyectos-desarrollo.service';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-gestion-ti-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DropdownModule,
    PageHeaderComponent,
    TablaSolicitudesComponent,
    ClasificarSolicitudDialogComponent,
    DecisionDireccionDialogComponent,
    AutorizarPlanDialogComponent,
    IntegracionTableroDialogComponent,
    PlanTrabajoDialogComponent,
    SolicitudDetalleDialogComponent,
  ],
  templateUrl: './gestion-ti-page.component.html',
  styleUrl: './gestion-ti-page.component.scss',
})
export class GestionTiPageComponent implements OnInit, OnDestroy {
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
  responsablesTodos: Responsable[] = [];

  embudoActivo: FiltroEmbudoBacklog = 'POR_CLASIFICAR';
  busqueda = '';
  filtroTipoAjuste: 'MENOR' | 'MAYOR' | null = null;
  filtroProyectoId: string | null = null;

  readonly opcionesTipoAjuste = [
    { label: 'Ajuste menor (≤ 8 h)', value: 'MENOR' },
    { label: 'Ajuste mayor (> 8 h)', value: 'MAYOR' },
  ];

  mostrarClasificar = false;
  mostrarEvaluacionDir = false;
  mostrarAutorizarPlan = false;
  mostrarIntegracion = false;
  mostrarPlanTrabajo = false;
  mostrarDetalle = false;
  solicitudActivaId: string | null = null;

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

  get tableroSolicitudActiva(): Tablero | undefined {
    const idTab = this.solicitudActiva?.idTableroDestino;
    return idTab ? this.tablerosMap.get(idTab) : undefined;
  }

  get colaActivaFila(): SolicitudDesarrollo[] {
    return this.solicitudesTodas
      .filter((s) => esEstatusEnFilaDesarrollo(s.estatus))
      .sort((a, b) => {
        const oa = typeof a.ordenBacklog === 'number' ? a.ordenBacklog : Number.MAX_SAFE_INTEGER;
        const ob = typeof b.ordenBacklog === 'number' ? b.ordenBacklog : Number.MAX_SAFE_INTEGER;
        return oa - ob;
      });
  }

  get porClasificar(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter((s) => s.estatus === 'PENDIENTE_CLASIFICACION');
  }

  get planeacionKickoff(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) =>
        s.estatus === 'AUTORIZADA_PENDIENTE_KICKOFF' ||
        s.estatus === 'ALCANCE_FIRMADO_EN_PLANEACION'
    );
  }

  get enDireccion(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) =>
        s.estatus === 'PENDIENTE_AUTORIZACION_DIRECCION' ||
        s.estatus === 'PENDIENTE_AUTORIZAR_PLAN'
    );
  }

  get ejecucionEntrega(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter((s) => esEstatusEnFilaDesarrollo(s.estatus));
  }

  get lanzamientoCierre(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) =>
        s.estatus === 'CONFORMIDAD_FIRMADA' ||
        s.estatus === 'EN_COMUNICACION_Y_CAPACITACION' ||
        s.estatus === 'LANZAMIENTO_PROGRAMADO' ||
        s.estatus === 'LANZADO'
    );
  }

  get finalizadas(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) =>
        s.estatus === 'CERRADA' ||
        s.estatus === 'DESCARTADA' ||
        s.estatus === 'CANCELADA'
    );
  }

  get pendientesDeTableroCount(): number {
    return this.solicitudesTodas.filter(
      (s) =>
        !s.idTableroDestino &&
        (s.estatus === 'AUTORIZADA_AJUSTE_MENOR' ||
          s.estatus === 'AUTORIZADA_PENDIENTE_KICKOFF' ||
          s.estatus === 'ALCANCE_FIRMADO_EN_PLANEACION' ||
          s.estatus === 'EN_FILA')
    ).length;
  }

  get solicitudesFiltradas(): SolicitudDesarrollo[] {
    const base =
      this.embudoActivo === 'POR_CLASIFICAR'
        ? this.porClasificar
        : this.embudoActivo === 'PLANEACION_KICKOFF'
          ? this.planeacionKickoff
          : this.embudoActivo === 'EN_DIRECCION'
            ? this.enDireccion
            : this.embudoActivo === 'EJECUCION_ENTREGA'
              ? this.ejecucionEntrega
              : this.embudoActivo === 'LANZAMIENTO_CIERRE'
                ? this.lanzamientoCierre
                : this.embudoActivo === 'FINALIZADAS'
                  ? this.finalizadas
                  : this.solicitudesTodas;

    const q = this.busqueda.trim().toLowerCase();
    return base.filter((s) => {
      if (this.filtroTipoAjuste && s.tipoAjuste !== this.filtroTipoAjuste) return false;
      if (
        this.filtroProyectoId &&
        s.idProyectoDestino !== this.filtroProyectoId &&
        s.idProyectoSugerido !== this.filtroProyectoId
      ) {
        return false;
      }
      if (q) {
        const match =
          s.folio?.toLowerCase().includes(q) ||
          s.titulo?.toLowerCase().includes(q) ||
          s.nombreSolicitante?.toLowerCase().includes(q);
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

    let primeraCarga = true;
    this.subs.add(
      this.solicitudesService.solicitudes$.subscribe((lista) => {
        this.solicitudesTodas = lista;
        if (primeraCarga && lista.length > 0) {
          primeraCarga = false;
          if (this.porClasificar.length === 0) {
            if (this.planeacionKickoff.length > 0) {
              this.embudoActivo = 'PLANEACION_KICKOFF';
            } else if (this.ejecucionEntrega.length > 0) {
              this.embudoActivo = 'EJECUCION_ENTREGA';
            } else if (this.lanzamientoCierre.length > 0) {
              this.embudoActivo = 'LANZAMIENTO_CIERRE';
            }
          }
        }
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
        });
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.responsablesService.responsables$.subscribe((resp) => {
        this.responsablesTodos = resp;
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  abrirClasificar(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarClasificar = true;
  }

  abrirEvaluacionDireccion(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    if (sol.estatus === 'PENDIENTE_AUTORIZAR_PLAN') {
      this.mostrarAutorizarPlan = true;
    } else {
      this.mostrarEvaluacionDir = true;
    }
  }

  abrirAutorizarPlan(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarAutorizarPlan = true;
  }

  abrirIntegracion(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarIntegracion = true;
  }

  abrirPlanTrabajo(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarPlanTrabajo = true;
  }

  abrirDetalle(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarDetalle = true;
  }

  irACultura(): void {
    if (!this.puedeGestionarCultura) return;
    this.mostrarDetalle = false;
    this.router.navigate(['/main/desarrollos/cultura']);
  }

  navegarATablero(idTablero: string): void {
    if (!idTablero || !this.puedeVerTableros) return;
    this.mostrarDetalle = false;
    this.mostrarPlanTrabajo = false;
    this.router.navigate(['/main/desarrollos/tableros', idTablero]);
  }
}
