import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import { AreasService } from '../../../areas/services/areas.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AccessControlService } from '../../../shared/services/access-control.service';
import { Tablero } from '../../../tareas/models/tablero.model';
import { sumarHorasEstimadasTareas, Tarea } from '../../../tareas/models/tarea.model';
import { TablerosService } from '../../../tareas/services/tableros.service';
import { TareasService } from '../../../tareas/services/tareas.service';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { ResponsablesService } from '../../../usuarios/services/responsables.service';
import { EstatusSolicitudBadgeComponent } from '../../components/estatus-solicitud-badge/estatus-solicitud-badge.component';
import { SolicitudDetalleDialogComponent } from '../../dialogs/solicitud-detalle-dialog/solicitud-detalle-dialog.component';
import { SeguimientoCulturaDesarrollo } from '../../interfaces/seguimiento-cultura-desarrollo.interface';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { ProyectosDesarrolloService } from '../../services/proyectos-desarrollo.service';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-cultura-desarrollos-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    PageHeaderComponent,
    EstatusSolicitudBadgeComponent,
    SolicitudDetalleDialogComponent,
  ],
  templateUrl: './cultura-desarrollos-page.component.html',
  styleUrl: './cultura-desarrollos-page.component.scss',
})
export class CulturaDesarrollosPageComponent implements OnInit, OnDestroy {
  private solicitudesService = inject(SolicitudesDesarrolloService);
  private proyectosService = inject(ProyectosDesarrolloService);
  private areasService = inject(AreasService);
  private tablerosService = inject(TablerosService);
  private tareasService = inject(TareasService);
  private responsablesService = inject(ResponsablesService);
  private accessControl = inject(AccessControlService);
  private cdr = inject(ChangeDetectorRef);

  private subs = new Subscription();

  responsableActual: Responsable | null = null;

  solicitudesTodas: SolicitudDesarrollo[] = [];
  proyectosMap = new Map<string, ProyectoDesarrollo>();
  areasMap = new Map<string, string>();
  tablerosMap = new Map<string, Tablero>();
  horasPorTableroMap = new Map<string, number>();
  responsablesTodos: Responsable[] = [];

  tabActiva: 'ACTIVAS' | 'PROXIMAS' | 'COMPLETADAS' = 'ACTIVAS';
  busqueda = '';

  mostrarModalCultura = false;
  mostrarDetalle = false;
  solicitudActivaId: string | null = null;
  guardandoCultura = false;

  formCultura: SeguimientoCulturaDesarrollo = {
    requiereComunicacion: false,
    comunicacionCompletada: false,
    notasComunicacion: '',
    requiereCapacitacion: false,
    capacitacionCompletada: false,
    notasCapacitacion: '',
  };

  get solicitudActiva(): SolicitudDesarrollo | null {
    if (!this.solicitudActivaId) return null;
    return this.solicitudesTodas.find((s) => s.id === this.solicitudActivaId) || null;
  }

  get conAcuerdoCultura(): SolicitudDesarrollo[] {
    return this.solicitudesTodas.filter((s) =>
      this.solicitudesService.requiereCulturaSegunKickoff(s)
    );
  }

  /**
   * Iniciativas mayores cuya conformidad de entrega ya fue firmada y tienen
   * actividades de comunicación o capacitación pendientes para Cultura.
   */
  get activasParaCultura(): SolicitudDesarrollo[] {
    return this.conAcuerdoCultura.filter(
      (s) =>
        (s.estatus === 'CONFORMIDAD_FIRMADA' ||
          s.estatus === 'EN_COMUNICACION_Y_CAPACITACION') &&
        this.solicitudesService.tieneActividadesCulturaPendientes(s)
    );
  }

  /**
   * Iniciativas mayores que acordaron Cultura en el kick-off pero aún están en planeación/desarrollo.
   */
  get proximasCultura(): SolicitudDesarrollo[] {
    return this.conAcuerdoCultura.filter(
      (s) =>
        s.estatus !== 'DESCARTADA' &&
        s.estatus !== 'CANCELADA' &&
        s.estatus !== 'CONFORMIDAD_FIRMADA' &&
        s.estatus !== 'EN_COMUNICACION_Y_CAPACITACION' &&
        s.estatus !== 'LANZAMIENTO_PROGRAMADO' &&
        s.estatus !== 'LANZADO' &&
        s.estatus !== 'CERRADA'
    );
  }

  get completadasCultura(): SolicitudDesarrollo[] {
    return this.conAcuerdoCultura.filter(
      (s) =>
        !this.solicitudesService.tieneActividadesCulturaPendientes(s) &&
        (s.estatus === 'EN_COMUNICACION_Y_CAPACITACION' ||
          s.estatus === 'LANZAMIENTO_PROGRAMADO' ||
          s.estatus === 'LANZADO' ||
          s.estatus === 'CERRADA')
    );
  }

  get solicitudesVisibles(): SolicitudDesarrollo[] {
    const base =
      this.tabActiva === 'ACTIVAS'
        ? this.activasParaCultura
        : this.tabActiva === 'PROXIMAS'
          ? this.proximasCultura
          : this.completadasCultura;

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

  obtenerNombreProyecto(sol: SolicitudDesarrollo): string {
    if (sol.idProyectoDestino) {
      return this.proyectosMap.get(sol.idProyectoDestino)?.nombre || 'Proyecto confirmado';
    }
    if (sol.idProyectoSugerido) {
      return this.proyectosMap.get(sol.idProyectoSugerido)?.nombre || 'Proyecto existente';
    }
    return 'Proyecto nuevo';
  }

  abrirGestionCultura(sol: SolicitudDesarrollo, event?: Event): void {
    event?.stopPropagation();
    this.solicitudActivaId = sol.id || null;
    const seg = sol.seguimientoCultura;
    this.formCultura = {
      requiereComunicacion: Boolean(sol.kickoff?.requiereComunicacion),
      comunicacionCompletada: Boolean(seg?.comunicacionCompletada),
      fechaComunicacion: seg?.fechaComunicacion || null,
      notasComunicacion: seg?.notasComunicacion || '',
      requiereCapacitacion: Boolean(sol.kickoff?.requiereCapacitacion),
      capacitacionCompletada: Boolean(seg?.capacitacionCompletada),
      fechaCapacitacion: seg?.fechaCapacitacion || null,
      notasCapacitacion: seg?.notasCapacitacion || '',
    };
    this.mostrarModalCultura = true;
  }

  abrirDetalle(sol: SolicitudDesarrollo): void {
    this.solicitudActivaId = sol.id || null;
    this.mostrarDetalle = true;
  }

  async guardarCultura(): Promise<void> {
    if (!this.solicitudActiva || this.guardandoCultura) return;

    this.guardandoCultura = true;
    try {
      const usuario = this.accessControl.obtenerUsuarioSesion();
      const nombreAutor =
        this.responsableActual?.nombre ||
        [usuario?.nombre, usuario?.apellidoP].filter(Boolean).join(' ').trim() ||
        'Cultura';

      const payload: SeguimientoCulturaDesarrollo = {
        ...this.formCultura,
        fechaComunicacion: this.formCultura.comunicacionCompletada
          ? (this.formCultura.fechaComunicacion || new Date())
          : null,
        fechaCapacitacion: this.formCultura.capacitacionCompletada
          ? (this.formCultura.fechaCapacitacion || new Date())
          : null,
        actualizadoPor: nombreAutor,
      };

      await this.solicitudesService.guardarSeguimientoCultura(
        this.solicitudActiva,
        payload,
        this.responsableActual
      );

      this.mostrarModalCultura = false;
      Swal.fire({
        icon: 'success',
        title: 'Avance de Cultura guardado',
        timer: 1600,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error('Error al guardar avance de Cultura:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo actualizar el seguimiento de Cultura.',
      });
    } finally {
      this.guardandoCultura = false;
    }
  }
}
