import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { DropdownModule } from 'primeng/dropdown';
import { ToastModule } from 'primeng/toast';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import { AreasService } from '../../../areas/services/areas.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AccessControlService } from '../../../shared/services/access-control.service';
import { CrearTicketDialogComponent } from '../../../tickets/dialogs/crear-ticket-dialog/crear-ticket-dialog.component';
import { Tablero } from '../../../tareas/models/tablero.model';
import { sumarHorasEstimadasTareas, Tarea } from '../../../tareas/models/tarea.model';
import { TablerosService } from '../../../tareas/services/tableros.service';
import { TareasService } from '../../../tareas/services/tareas.service';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { ResponsablesService } from '../../../usuarios/services/responsables.service';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { TablaSolicitudesComponent } from '../../components/tabla-solicitudes/tabla-solicitudes.component';
import { AutorizarPlanDialogComponent } from '../../dialogs/autorizar-plan-dialog/autorizar-plan-dialog.component';
import { ClasificarSolicitudDialogComponent } from '../../dialogs/clasificar-solicitud-dialog/clasificar-solicitud-dialog.component';
import { DecisionDireccionDialogComponent } from '../../dialogs/decision-direccion-dialog/decision-direccion-dialog.component';
import { IntegracionTableroDialogComponent } from '../../dialogs/integracion-tablero-dialog/integracion-tablero-dialog.component';
import { JuntaEntregaDialogComponent } from '../../dialogs/junta-entrega-dialog/junta-entrega-dialog.component';
import { NuevaSolicitudDialogComponent } from '../../dialogs/nueva-solicitud-dialog/nueva-solicitud-dialog.component';
import { PlanTrabajoDialogComponent } from '../../dialogs/plan-trabajo-dialog/plan-trabajo-dialog.component';
import { SolicitudDetalleDialogComponent } from '../../dialogs/solicitud-detalle-dialog/solicitud-detalle-dialog.component';
import {
  CATALOGO_ESTATUS_SOLICITUD,
  esEstatusEnFilaDesarrollo,
} from '../../constants/estatus-solicitud.constants';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { ProyectosDesarrolloService } from '../../services/proyectos-desarrollo.service';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-solicitudes-desarrollo-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DropdownModule,
    ToastModule,
    PageHeaderComponent,
    TablaSolicitudesComponent,
    NuevaSolicitudDialogComponent,
    SolicitudDetalleDialogComponent,
    ClasificarSolicitudDialogComponent,
    DecisionDireccionDialogComponent,
    AutorizarPlanDialogComponent,
    IntegracionTableroDialogComponent,
    PlanTrabajoDialogComponent,
    JuntaEntregaDialogComponent,
    CrearTicketDialogComponent,
  ],
  providers: [MessageService],
  template: `
    <div class="dev-page-wrapper">
      <div class="dev-container">
        <app-page-header
          subtitle="GERENCIAS SOLICITANTES • DESARROLLOS TI"
          title="Solicitudes de Desarrollo">
        </app-page-header>

        <div class="top-nav-row mb-4">
          <div class="rw-segmented-control" *ngIf="puedeVerTodas">
            <button
              type="button"
              class="seg-btn"
              [class.active]="alcanceVista === 'MI_AREA'"
              (click)="alcanceVista = 'MI_AREA'">
              <i class="bx bx-user"></i>
              <span>Mis solicitudes / Mi área</span>
            </button>
            <button
              type="button"
              class="seg-btn"
              [class.active]="alcanceVista === 'TODAS'"
              (click)="alcanceVista = 'TODAS'">
              <i class="bx bx-globe"></i>
              <span>Todas las áreas</span>
            </button>
          </div>
          <div *ngIf="!puedeVerTodas"></div>

          <button type="button" class="btn-rw-cta" (click)="iniciarFlujoNuevaSolicitud()">
            <i class="bx bx-plus-circle"></i>
            <span>NUEVA SOLICITUD</span>
          </button>
        </div>

        <div class="dev-kpi-grid mb-4">
          <div class="kpi-card kpi-info">
            <div class="kpi-icon"><i class="bx bx-file-find"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Total solicitudes</span>
              <span class="kpi-value">{{ kpis.total }}</span>
            </div>
          </div>

          <div class="kpi-card kpi-warning">
            <div class="kpi-icon"><i class="bx bx-time-five"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">En evaluación / autorización</span>
              <span class="kpi-value">{{ kpis.enEvaluacion }}</span>
            </div>
          </div>

          <div class="kpi-card kpi-success">
            <div class="kpi-icon"><i class="bx bx-rocket"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Autorizadas / En curso o cerradas</span>
              <span class="kpi-value">{{ kpis.autorizadas }}</span>
            </div>
          </div>

          <div class="kpi-card kpi-danger">
            <div class="kpi-icon"><i class="bx bx-x-circle"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Descartadas / Canceladas</span>
              <span class="kpi-value">{{ kpis.descartadas }}</span>
            </div>
          </div>
        </div>

        <div class="toolbar-card mb-4">
          <div class="search-input-wrapper">
            <i class="bx bx-search search-icon"></i>
            <input
              type="text"
              class="rw-search-input"
              [(ngModel)]="busqueda"
              placeholder="Buscar por folio, título o solicitante..." />
            <button *ngIf="busqueda" type="button" class="search-clear-btn" (click)="busqueda = ''">
              <i class="bx bx-x"></i>
            </button>
          </div>

          <div class="d-flex align-items-center gap-2 flex-wrap">
            <p-dropdown
              [options]="opcionesEstatus"
              [(ngModel)]="filtroEstatus"
              optionLabel="etiqueta"
              optionValue="codigo"
              [showClear]="true"
              placeholder="Todos los estatus"
              appendTo="body"
              [style]="{ minWidth: '220px' }">
            </p-dropdown>

            <p-dropdown
              [options]="proyectosTodos"
              [(ngModel)]="filtroProyectoId"
              optionLabel="nombre"
              optionValue="id"
              [showClear]="true"
              [filter]="true"
              placeholder="Todos los proyectos"
              appendTo="body"
              [style]="{ minWidth: '220px' }">
            </p-dropdown>
          </div>
        </div>

        <app-tabla-solicitudes
          [solicitudes]="solicitudesFiltradas"
          [proyectosMap]="proyectosMap"
          [areasMap]="areasMap"
          [tablerosMap]="tablerosMap"
          [horasPorTableroMap]="horasPorTableroMap"
          [responsables]="responsablesTodos"
          [puedeVerTableros]="puedeVerTableros"
          mensajeVacio="Aún no hay solicitudes registradas en esta bandeja."
          (verDetalle)="abrirDetalle($event)"
          (abrirTablero)="navegarATablero($event)">
        </app-tabla-solicitudes>
      </div>
    </div>

    <app-nueva-solicitud-dialog
      *ngIf="mostrarNueva"
      [visible]="mostrarNueva"
      [proyectosCatalogo]="proyectosActivos"
      [usuarioActual]="usuarioActual"
      [responsableActual]="responsableActual"
      (closeEvent)="mostrarNueva = false"
      (creada)="onSolicitudCreada($event)">
    </app-nueva-solicitud-dialog>

    <app-solicitud-detalle-dialog
      *ngIf="mostrarDetalle && solicitudActiva"
      [visible]="mostrarDetalle"
      [solicitud]="solicitudActiva"
      [proyectosMap]="proyectosMap"
      [areasMap]="areasMap"
      [tablerosMap]="tablerosMap"
      [horasPorTableroMap]="horasPorTableroMap"
      [responsables]="responsablesTodos"
      [responsableActual]="responsableActual"
      [puedeClasificar]="puedeGestionarBacklog"
      [puedeAutorizarDireccion]="puedeAutorizarDireccion"
      [puedeGestionarBacklog]="puedeGestionarBacklog"
      [puedeGestionarCultura]="puedeGestionarCultura"
      [puedeVerTableros]="puedeVerTableros"
      (closeEvent)="mostrarDetalle = false"
      (clasificarClick)="abrirClasificar($event)"
      (evaluarDireccionClick)="abrirDecisionDireccion($event)"
      (autorizarPlanClick)="abrirAutorizarPlan($event)"
      (integrarTableroClick)="abrirIntegracion($event)"
      (registrarCulturaClick)="irACultura()"
      (abrirTableroClick)="navegarATablero($event)">
    </app-solicitud-detalle-dialog>

    <app-clasificar-solicitud-dialog
      *ngIf="mostrarClasificar && solicitudActiva"
      [visible]="mostrarClasificar"
      [solicitud]="solicitudActiva"
      [usuarioActual]="usuarioActual"
      [responsableActual]="responsableActual"
      (closeEvent)="mostrarClasificar = false">
    </app-clasificar-solicitud-dialog>

    <app-decision-direccion-dialog
      *ngIf="mostrarDecisionDir && solicitudActiva"
      [visible]="mostrarDecisionDir"
      [solicitud]="solicitudActiva"
      [usuarioActual]="usuarioActual"
      [responsableActual]="responsableActual"
      (closeEvent)="mostrarDecisionDir = false">
    </app-decision-direccion-dialog>

    <app-autorizar-plan-dialog
      *ngIf="mostrarAutorizarPlan && solicitudActiva"
      [visible]="mostrarAutorizarPlan"
      [solicitud]="solicitudActiva"
      [colaActiva]="colaActivaFila"
      [usuarioActual]="usuarioActual"
      [responsableActual]="responsableActual"
      (closeEvent)="mostrarAutorizarPlan = false">
    </app-autorizar-plan-dialog>

    <app-integracion-tablero-dialog
      *ngIf="mostrarIntegracion && solicitudActiva"
      [visible]="mostrarIntegracion"
      [solicitud]="solicitudActiva"
      [proyectosCatalogo]="proyectosActivos"
      [tablerosDesarrollo]="tablerosDesarrollo"
      [responsables]="responsablesTodos"
      [responsableActual]="responsableActual"
      (closeEvent)="mostrarIntegracion = false">
    </app-integracion-tablero-dialog>

    <app-plan-trabajo-dialog
      *ngIf="mostrarPlanTrabajo && solicitudActiva"
      [visible]="mostrarPlanTrabajo"
      [solicitud]="solicitudActiva"
      [tablero]="tableroSolicitudActiva"
      [responsables]="responsablesTodos"
      [usuarioActual]="usuarioActual"
      [responsableActual]="responsableActual"
      (closeEvent)="mostrarPlanTrabajo = false"
      (abrirTableroClick)="navegarATablero($event)">
    </app-plan-trabajo-dialog>

    <app-junta-entrega-dialog
      *ngIf="mostrarEvaluarEntrega && solicitudActiva"
      [visible]="mostrarEvaluarEntrega"
      modo="EVALUAR"
      [solicitud]="solicitudActiva"
      [usuarioActual]="usuarioActual"
      [responsableActual]="responsableActual"
      (closeEvent)="mostrarEvaluarEntrega = false">
    </app-junta-entrega-dialog>

    <app-crear-ticket-dialog
      *ngIf="mostrarModalTicket"
      [mostrarModalGenerateTicket]="mostrarModalTicket"
      [ticketrapido]="false"
      [desdeMisTickets]="true"
      (closeEvent)="onCerrarModalTicket($event)">
    </app-crear-ticket-dialog>

    <p-toast
      [breakpoints]="{ '920px': { width: '100%', right: '0', left: '0' } }"
      [showTransformOptions]="'translateX(100%)'"
      [showTransitionOptions]="'400ms'"
      [hideTransitionOptions]="'400ms'">
    </p-toast>
  `,
  styles: [
    `
      @use '../../styles/desarrollos-shared.scss';
    `,
  ],
})
export class SolicitudesDesarrolloPageComponent implements OnInit, OnDestroy {
  private solicitudesService = inject(SolicitudesDesarrolloService);
  private proyectosService = inject(ProyectosDesarrolloService);
  private tablerosService = inject(TablerosService);
  private tareasService = inject(TareasService);
  private areasService = inject(AreasService);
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

  readonly opcionesEstatus = CATALOGO_ESTATUS_SOLICITUD;

  alcanceVista: 'MI_AREA' | 'TODAS' = 'MI_AREA';
  busqueda = '';
  filtroEstatus: string | null = null;
  filtroProyectoId: string | null = null;

  mostrarNueva = false;
  mostrarModalTicket = false;
  mostrarDetalle = false;
  mostrarClasificar = false;
  mostrarDecisionDir = false;
  mostrarAutorizarPlan = false;
  mostrarIntegracion = false;
  mostrarPlanTrabajo = false;
  mostrarEvaluarEntrega = false;
  solicitudActivaId: string | null = null;

  get puedeGestionarBacklog(): boolean {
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

  get puedeVerTodas(): boolean {
    return this.puedeGestionarBacklog || this.puedeAutorizarDireccion;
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

  get solicitudesPorAlcance(): SolicitudDesarrollo[] {
    if (this.puedeVerTodas && this.alcanceVista === 'TODAS') {
      return this.solicitudesTodas;
    }
    const idUser = String(this.usuarioActual?.id || '');
    const idResp = String(this.responsableActual?.id || '');
    const idArea = String(this.usuarioActual?.idArea || '');

    return this.solicitudesTodas.filter((s) => {
      if (idUser && s.idUsuarioSolicitante === idUser) return true;
      if (idResp && s.idResponsableSolicitante === idResp) return true;
      if (idArea && s.idAreaSolicitante && String(s.idAreaSolicitante) === idArea) return true;
      return false;
    });
  }

  get solicitudesFiltradas(): SolicitudDesarrollo[] {
    const q = this.busqueda.trim().toLowerCase();
    return this.solicitudesPorAlcance.filter((s) => {
      if (this.filtroEstatus && s.estatus !== this.filtroEstatus) return false;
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

  get kpis() {
    const base = this.solicitudesPorAlcance;
    const enEvaluacion = base.filter(
      (s) =>
        s.estatus === 'PENDIENTE_CLASIFICACION' ||
        s.estatus === 'PENDIENTE_AUTORIZACION_DIRECCION' ||
        s.estatus === 'PENDIENTE_AUTORIZAR_PLAN'
    ).length;
    const descartadas = base.filter(
      (s) => s.estatus === 'DESCARTADA' || s.estatus === 'CANCELADA'
    ).length;
    return {
      total: base.length,
      enEvaluacion,
      autorizadas: Math.max(0, base.length - enEvaluacion - descartadas),
      descartadas,
    };
  }

  ngOnInit(): void {
    this.usuarioActual = this.accessControl.obtenerUsuarioSesion();
    try {
      const rawResp = localStorage.getItem('responsable-tareas');
      this.responsableActual = rawResp ? JSON.parse(rawResp) : null;
    } catch {
      this.responsableActual = null;
    }

    if (this.puedeVerTodas) {
      this.alcanceVista = 'TODAS';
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

  async iniciarFlujoNuevaSolicitud(): Promise<void> {
    const result = await Swal.fire({
      icon: 'question',
      title: '¿Es una falla o error de operación actual?',
      html: 'Las <b>fallas o errores</b> en sistemas actuales se atienden mediante un ticket de soporte.<br>Si es una <b>mejora o módulo nuevo</b>, continúa con la solicitud de desarrollo.',
      showDenyButton: true,
      showCloseButton: true,
      confirmButtonText: 'Es solicitud de desarrollo',
      confirmButtonColor: '#d3152a',
      denyButtonText: 'Es una falla (Crear Ticket)',
      denyButtonColor: '#1e293b',
      reverseButtons: true,
      customClass: { container: 'swal-topmost' },
    });

    if (result.isDenied) {
      this.mostrarModalTicket = true;
      this.cdr.detectChanges();
    } else if (result.isConfirmed) {
      this.mostrarNueva = true;
      this.cdr.detectChanges();
    }
  }

  onCerrarModalTicket(_ticketCreado?: boolean): void {
    this.mostrarModalTicket = false;
    this.cdr.detectChanges();
  }

  onSolicitudCreada(ev: { id: string; folio: string }): void {
    Swal.fire({
      icon: 'success',
      title: `Solicitud ${ev.folio} registrada`,
      text: 'Quedó en estado "Pendiente de clasificación" para revisión de Jefatura de Sistemas y TI.',
      confirmButtonColor: '#d3152a',
    });
  }

  abrirDetalle(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarDetalle = true;
  }

  abrirClasificar(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarClasificar = true;
  }

  abrirDecisionDireccion(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    if (sol.estatus === 'PENDIENTE_AUTORIZAR_PLAN') {
      this.mostrarAutorizarPlan = true;
    } else {
      this.mostrarDecisionDir = true;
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

  abrirEvaluarEntrega(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarEvaluarEntrega = true;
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
