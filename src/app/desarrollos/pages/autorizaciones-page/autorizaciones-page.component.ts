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
import { esEstatusEnFilaDesarrollo } from '../../constants/estatus-solicitud.constants';
import { AutorizarPlanDialogComponent } from '../../dialogs/autorizar-plan-dialog/autorizar-plan-dialog.component';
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
    AutorizarPlanDialogComponent,
    SolicitudDetalleDialogComponent,
  ],
  templateUrl: './autorizaciones-page.component.html',
  styleUrl: './autorizaciones-page.component.scss',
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

  tabActiva: 'INICIATIVAS' | 'PLANES' | 'AUTORIZADAS' | 'RECHAZADAS' = 'INICIATIVAS';
  busqueda = '';

  mostrarEvaluacion = false;
  mostrarAutorizarPlan = false;
  mostrarDetalle = false;
  solicitudActivaId: string | null = null;

  get puedeVerTableros(): boolean {
    return this.accessControl.can('desarrollos.tableros.ver');
  }

  get puedeGestionarBacklog(): boolean {
    return this.accessControl.can('desarrollos.gestion_ti.ver');
  }

  get solicitudActiva(): SolicitudDesarrollo | null {
    if (!this.solicitudActivaId) return null;
    return this.solicitudesTodas.find((s) => s.id === this.solicitudActivaId) || null;
  }

  get pendientesIniciativa(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) => s.estatus === 'PENDIENTE_AUTORIZACION_DIRECCION'
    );
  }

  get pendientesPlan(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) => s.estatus === 'PENDIENTE_AUTORIZAR_PLAN'
    );
  }

  get autorizadas(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) =>
        s.decisionDireccion?.autorizada === true &&
        s.estatus !== 'CANCELADA' &&
        s.estatus !== 'PENDIENTE_AUTORIZAR_PLAN'
    );
  }

  get rechazadasHistorial(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter(
      (s) => s.estatus === 'DESCARTADA' || s.estatus === 'CANCELADA'
    );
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

  get solicitudesVisibles(): SolicitudDesarrollo[] {
    const base =
      this.tabActiva === 'INICIATIVAS'
        ? this.pendientesIniciativa
        : this.tabActiva === 'PLANES'
          ? this.pendientesPlan
          : this.tabActiva === 'AUTORIZADAS'
            ? this.autorizadas
            : this.rechazadasHistorial;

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

    let primeraCarga = true;
    this.subs.add(
      this.solicitudesService.solicitudes$.subscribe((lista) => {
        this.solicitudesTodas = lista;
        if (primeraCarga && lista.length > 0) {
          primeraCarga = false;
          if (!this.pendientesIniciativa.length && this.pendientesPlan.length > 0) {
            this.tabActiva = 'PLANES';
          }
        }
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

  onEvaluarDireccion(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    if (sol.estatus === 'PENDIENTE_AUTORIZAR_PLAN') {
      this.mostrarAutorizarPlan = true;
    } else {
      this.mostrarEvaluacion = true;
    }
  }

  abrirAutorizarPlan(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarAutorizarPlan = true;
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
