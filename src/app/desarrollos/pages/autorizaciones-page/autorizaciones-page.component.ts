import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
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
import { DecisionDireccionDialogComponent } from '../../dialogs/decision-direccion-dialog/decision-direccion-dialog.component';
import { SolicitudDetalleDialogComponent } from '../../dialogs/solicitud-detalle-dialog/solicitud-detalle-dialog.component';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { ProyectosDesarrolloService } from '../../services/proyectos-desarrollo.service';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-autorizaciones-direccion-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PageHeaderComponent,
    TablaSolicitudesComponent,
    DecisionDireccionDialogComponent,
    SolicitudDetalleDialogComponent,
  ],
  template: `
    <div class="dev-page-wrapper">
      <div class="dev-container">
        <app-page-header
          subtitle="DIRECCIÓN GENERAL • DESARROLLOS TI"
          title="Autorización de Iniciativas Mayores">
        </app-page-header>

        <div class="dev-kpi-grid mb-4">
          <div class="kpi-card kpi-warning">
            <div class="kpi-icon"><i class="bx bx-check-shield"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Pendientes de evaluar</span>
              <span class="kpi-value">{{ pendientes.length }}</span>
            </div>
          </div>

          <div class="kpi-card kpi-info">
            <div class="kpi-icon"><i class="bx bx-timer"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Horas en evaluación</span>
              <span class="kpi-value">{{ horasEnEvaluacion }} h</span>
            </div>
          </div>

          <div class="kpi-card kpi-success">
            <div class="kpi-icon"><i class="bx bx-check-double"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Autorizadas por Dirección</span>
              <span class="kpi-value">{{ autorizadas.length }}</span>
            </div>
          </div>

          <div class="kpi-card kpi-danger">
            <div class="kpi-icon"><i class="bx bx-block"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Descartadas (Historial)</span>
              <span class="kpi-value">{{ descartadas.length }}</span>
            </div>
          </div>
        </div>

        <div class="top-nav-row mb-4">
          <div class="rw-segmented-control">
            <button
              type="button"
              class="seg-btn"
              [class.active]="tabActiva === 'PENDIENTES'"
              (click)="tabActiva = 'PENDIENTES'">
              <i class="bx bx-time-five"></i>
              <span>Por Autorizar</span>
              <span class="seg-badge">{{ pendientes.length }}</span>
            </button>

            <button
              type="button"
              class="seg-btn"
              [class.active]="tabActiva === 'AUTORIZADAS'"
              (click)="tabActiva = 'AUTORIZADAS'">
              <i class="bx bx-check-circle"></i>
              <span>Autorizadas</span>
              <span class="seg-badge">{{ autorizadas.length }}</span>
            </button>

            <button
              type="button"
              class="seg-btn"
              [class.active]="tabActiva === 'DESCARTADAS'"
              (click)="tabActiva = 'DESCARTADAS'">
              <i class="bx bx-x-circle"></i>
              <span>Descartadas (Historial)</span>
              <span class="seg-badge">{{ descartadas.length }}</span>
            </button>
          </div>

          <div class="search-input-wrapper">
            <i class="bx bx-search search-icon"></i>
            <input
              type="text"
              class="rw-search-input bg-white"
              [(ngModel)]="busqueda"
              placeholder="Buscar iniciativa por folio, título o solicitante..." />
          </div>
        </div>

        <app-tabla-solicitudes
          [solicitudes]="solicitudesVisibles"
          [proyectosMap]="proyectosMap"
          [areasMap]="areasMap"
          [tablerosMap]="tablerosMap"
          [horasPorTableroMap]="horasPorTableroMap"
          [puedeAutorizarDireccion]="true"
          [puedeVerTableros]="puedeVerTableros"
          mensajeVacio="No hay iniciativas mayores en esta bandeja."
          (verDetalle)="abrirDetalle($event)"
          (evaluarDireccion)="abrirEvaluacion($event)"
          (abrirTablero)="navegarATablero($event)">
        </app-tabla-solicitudes>
      </div>
    </div>

    <app-decision-direccion-dialog
      *ngIf="mostrarEvaluacion && solicitudActiva"
      [visible]="mostrarEvaluacion"
      [solicitud]="solicitudActiva"
      [usuarioActual]="usuarioActual"
      [responsableActual]="responsableActual"
      (closeEvent)="mostrarEvaluacion = false">
    </app-decision-direccion-dialog>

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
      [puedeAutorizarDireccion]="true"
      [puedeGestionarBacklog]="puedeGestionarBacklog"
      [puedeVerTableros]="puedeVerTableros"
      (closeEvent)="mostrarDetalle = false"
      (evaluarDireccionClick)="abrirEvaluacion($event)"
      (abrirTableroClick)="navegarATablero($event)">
    </app-solicitud-detalle-dialog>
  `,
  styles: [
    `
      @use '../../styles/desarrollos-shared.scss';
    `,
  ],
})
export class AutorizacionesDireccionPageComponent implements OnInit, OnDestroy {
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
  proyectosMap = new Map<string, ProyectoDesarrollo>();
  areasMap = new Map<string, string>();
  tablerosMap = new Map<string, Tablero>();
  horasPorTableroMap = new Map<string, number>();
  responsablesTodos: Responsable[] = [];

  tabActiva: 'PENDIENTES' | 'AUTORIZADAS' | 'DESCARTADAS' = 'PENDIENTES';
  busqueda = '';

  mostrarEvaluacion = false;
  mostrarDetalle = false;
  solicitudActivaId: string | null = null;

  get puedeVerTableros(): boolean {
    return this.accessControl.can('desarrollos.tableros.ver');
  }

  get puedeGestionarBacklog(): boolean {
    return this.accessControl.can('desarrollos.backlog.ver');
  }

  get solicitudActiva(): SolicitudDesarrollo | null {
    if (!this.solicitudActivaId) return null;
    return this.solicitudesTodas.find((s) => s.id === this.solicitudActivaId) || null;
  }

  get pendientes(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) => s.estatus === 'PENDIENTE_AUTORIZACION_DIRECCION'
    );
  }

  get autorizadas(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter((s) => s.decisionDireccion?.autorizada === true);
  }

  get descartadas(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter((s) => s.estatus === 'DESCARTADA');
  }

  get horasEnEvaluacion(): number {
    return this.pendientes.reduce((acc, s) => acc + (Number(s.horasEstimadasInicial) || 0), 0);
  }

  get solicitudesVisibles(): SolicitudDesarrollo[] {
    const base =
      this.tabActiva === 'PENDIENTES'
        ? this.pendientes
        : this.tabActiva === 'AUTORIZADAS'
          ? this.autorizadas
          : this.descartadas;

    const q = this.busqueda.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        s.folio?.toLowerCase().includes(q) ||
        s.titulo?.toLowerCase().includes(q) ||
        s.nombreSolicitante?.toLowerCase().includes(q)
    );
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
        this.tablerosMap.clear();
        tableros
          .filter((t) => t.ambito === 'DESARROLLO')
          .forEach((t) => {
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

  abrirEvaluacion(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarEvaluacion = true;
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
