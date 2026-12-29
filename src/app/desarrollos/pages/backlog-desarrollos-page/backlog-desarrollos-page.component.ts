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
import { ClasificarSolicitudDialogComponent } from '../../dialogs/clasificar-solicitud-dialog/clasificar-solicitud-dialog.component';
import { DecisionDireccionDialogComponent } from '../../dialogs/decision-direccion-dialog/decision-direccion-dialog.component';
import { IntegracionTableroDialogComponent } from '../../dialogs/integracion-tablero-dialog/integracion-tablero-dialog.component';
import { SolicitudDetalleDialogComponent } from '../../dialogs/solicitud-detalle-dialog/solicitud-detalle-dialog.component';
import { FiltroEmbudoBacklog } from '../../interfaces/filtro-embudo-backlog.type';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { ProyectosDesarrolloService } from '../../services/proyectos-desarrollo.service';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-backlog-desarrollos-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DropdownModule,
    PageHeaderComponent,
    TablaSolicitudesComponent,
    ClasificarSolicitudDialogComponent,
    DecisionDireccionDialogComponent,
    IntegracionTableroDialogComponent,
    SolicitudDetalleDialogComponent,
  ],
  template: `
    <div class="dev-page-wrapper">
      <div class="dev-container">
        <app-page-header
          subtitle="JEFATURA DE SISTEMAS Y TI • GESTIÓN DE EMBUDO"
          title="Backlog y Clasificación de Desarrollos">
        </app-page-header>

        <div class="dev-kpi-grid mb-4">
          <div class="kpi-card kpi-warning">
            <div class="kpi-icon"><i class="bx bx-slider-alt"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Por clasificar</span>
              <span class="kpi-value">{{ porClasificar.length }}</span>
            </div>
          </div>

          <div class="kpi-card kpi-info">
            <div class="kpi-icon"><i class="bx bx-check-shield"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">En Dirección (&gt; 8 h)</span>
              <span class="kpi-value">{{ enDireccion.length }}</span>
            </div>
          </div>

          <div class="kpi-card kpi-success">
            <div class="kpi-icon"><i class="bx bx-list-check"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Backlog autorizado</span>
              <span class="kpi-value">{{ backlogAutorizado.length }}</span>
            </div>
          </div>

          <div class="kpi-card kpi-admin">
            <div class="kpi-icon"><i class="bx bx-columns"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Con tablero vinculado</span>
              <span class="kpi-value">{{ conTableroVinculado }}</span>
            </div>
          </div>
        </div>

        <div class="top-nav-row mb-3">
          <div class="rw-segmented-control">
            <button
              type="button"
              class="seg-btn"
              [class.active]="embudoActivo === 'POR_CLASIFICAR'"
              (click)="embudoActivo = 'POR_CLASIFICAR'">
              <i class="bx bx-time-five"></i>
              <span>Por Clasificar</span>
              <span class="seg-badge">{{ porClasificar.length }}</span>
            </button>

            <button
              type="button"
              class="seg-btn"
              [class.active]="embudoActivo === 'BACKLOG_AUTORIZADO'"
              (click)="embudoActivo = 'BACKLOG_AUTORIZADO'">
              <i class="bx bx-rocket"></i>
              <span>Backlog Autorizado</span>
              <span class="seg-badge">{{ backlogAutorizado.length }}</span>
            </button>

            <button
              type="button"
              class="seg-btn"
              [class.active]="embudoActivo === 'EN_DIRECCION'"
              (click)="embudoActivo = 'EN_DIRECCION'">
              <i class="bx bx-check-shield"></i>
              <span>En Dirección</span>
              <span class="seg-badge">{{ enDireccion.length }}</span>
            </button>

            <button
              type="button"
              class="seg-btn"
              [class.active]="embudoActivo === 'DESCARTADAS'"
              (click)="embudoActivo = 'DESCARTADAS'">
              <i class="bx bx-x-circle"></i>
              <span>Descartadas</span>
              <span class="seg-badge">{{ descartadas.length }}</span>
            </button>

            <button
              type="button"
              class="seg-btn"
              [class.active]="embudoActivo === 'TODAS'"
              (click)="embudoActivo = 'TODAS'">
              <i class="bx bx-layer"></i>
              <span>Todas</span>
              <span class="seg-badge">{{ solicitudesTodas.length }}</span>
            </button>
          </div>
        </div>

        <div class="toolbar-card mb-4">
          <div class="search-input-wrapper">
            <i class="bx bx-search search-icon"></i>
            <input
              type="text"
              class="rw-search-input"
              [(ngModel)]="busqueda"
              placeholder="Buscar por folio, título, solicitante o plataforma..." />
            <button *ngIf="busqueda" type="button" class="search-clear-btn" (click)="busqueda = ''">
              <i class="bx bx-x"></i>
            </button>
          </div>

          <div class="d-flex align-items-center gap-2 flex-wrap">
            <p-dropdown
              [options]="opcionesTipoAjuste"
              [(ngModel)]="filtroTipoAjuste"
              optionLabel="label"
              optionValue="value"
              [showClear]="true"
              placeholder="Tipo de ajuste"
              appendTo="body"
              [style]="{ minWidth: '185px' }">
            </p-dropdown>

            <p-dropdown
              [options]="proyectosTodos"
              [(ngModel)]="filtroProyectoId"
              optionLabel="nombre"
              optionValue="id"
              [showClear]="true"
              [filter]="true"
              placeholder="Filtrar por proyecto"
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
          [puedeClasificar]="true"
          [puedeAutorizarDireccion]="puedeAutorizarDireccion"
          [puedeIntegrar]="true"
          [puedeVerTableros]="puedeVerTableros"
          mensajeVacio="No hay solicitudes en esta etapa del embudo."
          (verDetalle)="abrirDetalle($event)"
          (clasificar)="abrirClasificar($event)"
          (evaluarDireccion)="abrirEvaluacionDireccion($event)"
          (integrarTablero)="abrirIntegracion($event)"
          (abrirTablero)="navegarATablero($event)">
        </app-tabla-solicitudes>
      </div>
    </div>

    <app-clasificar-solicitud-dialog
      *ngIf="mostrarClasificar && solicitudActiva"
      [visible]="mostrarClasificar"
      [solicitud]="solicitudActiva"
      [usuarioActual]="usuarioActual"
      [responsableActual]="responsableActual"
      (closeEvent)="mostrarClasificar = false">
    </app-clasificar-solicitud-dialog>

    <app-decision-direccion-dialog
      *ngIf="mostrarEvaluacionDir && solicitudActiva"
      [visible]="mostrarEvaluacionDir"
      [solicitud]="solicitudActiva"
      [usuarioActual]="usuarioActual"
      [responsableActual]="responsableActual"
      (closeEvent)="mostrarEvaluacionDir = false">
    </app-decision-direccion-dialog>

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
      [puedeClasificar]="true"
      [puedeAutorizarDireccion]="puedeAutorizarDireccion"
      [puedeGestionarBacklog]="true"
      [puedeVerTableros]="puedeVerTableros"
      (closeEvent)="mostrarDetalle = false"
      (clasificarClick)="abrirClasificar($event)"
      (evaluarDireccionClick)="abrirEvaluacionDireccion($event)"
      (integrarTableroClick)="abrirIntegracion($event)"
      (abrirTableroClick)="navegarATablero($event)">
    </app-solicitud-detalle-dialog>
  `,
  styles: [
    `
      @use '../../styles/desarrollos-shared.scss';
    `,
  ],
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
  mostrarIntegracion = false;
  mostrarDetalle = false;
  solicitudActivaId: string | null = null;

  get puedeAutorizarDireccion(): boolean {
    return this.accessControl.can('desarrollos.autorizaciones.ver');
  }

  get puedeVerTableros(): boolean {
    return this.accessControl.can('desarrollos.tableros.ver');
  }

  get solicitudActiva(): SolicitudDesarrollo | null {
    if (!this.solicitudActivaId) return null;
    return this.solicitudesTodas.find((s) => s.id === this.solicitudActivaId) || null;
  }

  get porClasificar(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter((s) => s.estatus === 'PENDIENTE_CLASIFICACION');
  }

  get enDireccion(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) => s.estatus === 'PENDIENTE_AUTORIZACION_DIRECCION'
    );
  }

  get backlogAutorizado(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) =>
        s.estatus === 'AUTORIZADA_AJUSTE_MENOR' ||
        s.estatus === 'AUTORIZADA_PENDIENTE_KICKOFF'
    );
  }

  get descartadas(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter((s) => s.estatus === 'DESCARTADA');
  }

  get conTableroVinculado(): number {
    return this.solicitudesTodas.filter((s) => Boolean(s.idTableroDestino)).length;
  }

  get solicitudesFiltradas(): SolicitudDesarrollo[] {
    const base =
      this.embudoActivo === 'POR_CLASIFICAR'
        ? this.porClasificar
        : this.embudoActivo === 'BACKLOG_AUTORIZADO'
          ? this.backlogAutorizado
          : this.embudoActivo === 'EN_DIRECCION'
            ? this.enDireccion
            : this.embudoActivo === 'DESCARTADAS'
              ? this.descartadas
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
          if (this.porClasificar.length === 0 && this.backlogAutorizado.length > 0) {
            this.embudoActivo = 'BACKLOG_AUTORIZADO';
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
    this.mostrarEvaluacionDir = true;
  }

  abrirIntegracion(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarIntegracion = true;
  }

  abrirDetalle(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarDetalle = true;
  }

  navegarATablero(idTablero: string): void {
    if (!idTablero || !this.puedeVerTableros) return;
    this.mostrarDetalle = false;
    this.router.navigate(['/main/desarrollos/tableros', idTablero]);
  }
}
