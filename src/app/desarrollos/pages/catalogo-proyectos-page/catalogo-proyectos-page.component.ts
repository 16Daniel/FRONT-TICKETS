import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TooltipModule } from 'primeng/tooltip';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AccessControlService } from '../../../shared/services/access-control.service';
import { Tablero } from '../../../tareas/models/tablero.model';
import { sumarHorasEstimadasTareas, Tarea } from '../../../tareas/models/tarea.model';
import { TablerosService } from '../../../tareas/services/tableros.service';
import { TareasService } from '../../../tareas/services/tareas.service';
import { ProyectoDesarrolloDialogComponent } from '../../dialogs/proyecto-desarrollo-dialog/proyecto-desarrollo-dialog.component';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { ProyectosDesarrolloService } from '../../services/proyectos-desarrollo.service';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-catalogo-proyectos-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TooltipModule,
    PageHeaderComponent,
    ProyectoDesarrolloDialogComponent,
  ],
  template: `
    <div class="dev-page-wrapper">
      <div class="dev-container">
        <app-page-header
          subtitle="DESARROLLOS TI • CATÁLOGO OFICIAL"
          title="Catálogo de Proyectos y Plataformas">
        </app-page-header>

        <div class="dev-kpi-grid mb-4">
          <div class="kpi-card kpi-info">
            <div class="kpi-icon"><i class="bx bx-folder-open"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Proyectos en catálogo</span>
              <span class="kpi-value">{{ proyectos.length }}</span>
            </div>
          </div>

          <div class="kpi-card kpi-success">
            <div class="kpi-icon"><i class="bx bx-check-circle"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Activos en formulario</span>
              <span class="kpi-value">{{ totalActivos }}</span>
            </div>
          </div>

          <div class="kpi-card kpi-admin">
            <div class="kpi-icon"><i class="bx bx-columns"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Tableros de desarrollo</span>
              <span class="kpi-value">{{ tablerosDesarrollo.length }}</span>
            </div>
          </div>

          <div class="kpi-card kpi-warning">
            <div class="kpi-icon"><i class="bx bx-timer"></i></div>
            <div class="kpi-meta">
              <span class="kpi-label">Horas est. en tareas</span>
              <span class="kpi-value">{{ totalHorasGlobal }} h</span>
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
              placeholder="Buscar proyecto o plataforma..." />
            <button
              *ngIf="busqueda"
              type="button"
              class="search-clear-btn"
              (click)="busqueda = ''">
              <i class="bx bx-x"></i>
            </button>
          </div>

          <div class="d-flex align-items-center gap-3 flex-wrap">
            <label class="d-flex align-items-center gap-2 small fw-semibold text-secondary m-0" style="cursor: pointer;">
              <input
                type="checkbox"
                class="form-check-input m-0"
                [(ngModel)]="mostrarInactivos" />
              <span>Mostrar inactivos</span>
            </label>

            <button type="button" class="btn-rw-cta" (click)="abrirNuevo()">
              <i class="bx bx-plus"></i>
              <span>NUEVO PROYECTO</span>
            </button>
          </div>
        </div>

        <div *ngIf="!proyectosFiltrados.length" class="empty-box">
          <i class="bx bx-folder-open"></i>
          <h6>No hay proyectos registrados</h6>
          <p>Agrega las plataformas o sistemas oficiales para que aparezcan en el formulario de solicitudes.</p>
        </div>

        <div class="projects-grid" *ngIf="proyectosFiltrados.length">
          <div
            class="project-card"
            *ngFor="let proy of proyectosFiltrados"
            [class.is-inactive]="!proy.activo"
            [style.--proy-color]="proy.color || '#0F62FE'">

            <div class="proy-color-bar"></div>

            <div class="p-3 d-flex flex-column gap-2 flex-grow-1">
              <div class="d-flex justify-content-between align-items-start gap-2">
                <div class="proy-icon">
                  <i class="bx" [ngClass]="proy.icono || 'bx-code-block'"></i>
                </div>

                <div class="d-flex align-items-center gap-1">
                  <span
                    class="status-pill"
                    [class.active]="proy.activo"
                    [class.inactive]="!proy.activo">
                    {{ proy.activo ? 'Activo' : 'Inactivo' }}
                  </span>

                  <button
                    type="button"
                    class="icon-btn"
                    pTooltip="Editar proyecto"
                    tooltipPosition="top"
                    (click)="abrirEditar(proy)">
                    <i class="bx bx-edit-alt"></i>
                  </button>

                  <button
                    type="button"
                    class="icon-btn"
                    [pTooltip]="proy.activo ? 'Ocultar del formulario' : 'Activar en formulario'"
                    tooltipPosition="top"
                    (click)="toggleActivo(proy)">
                    <i class="bx" [ngClass]="proy.activo ? 'bx-hide' : 'bx-show'"></i>
                  </button>

                  <button
                    type="button"
                    class="icon-btn text-danger"
                    pTooltip="Eliminar del catálogo"
                    tooltipPosition="top"
                    (click)="eliminar(proy)">
                    <i class="bx bx-trash"></i>
                  </button>
                </div>
              </div>

              <h5 class="m-0 fw-bold text-dark">{{ proy.nombre }}</h5>
              <p class="text-secondary small m-0 flex-grow-1">
                {{ proy.descripcion || 'Sin descripción registrada.' }}
              </p>

              <ng-container *ngIf="obtenerMetricasProyecto(proy.id) as m">
                <div class="metrics-row pt-2 border-top mt-2">
                  <span><i class="bx bx-file-find"></i> {{ m.solicitudes }} solicitud(es)</span>
                  <span><i class="bx bx-columns"></i> {{ m.tableros }} tablero(s)</span>
                  <span><i class="bx bx-timer"></i> {{ m.horas }} h</span>
                </div>

                <button
                  *ngIf="puedeVerTableros && m.tableros > 0"
                  type="button"
                  class="btn btn-sm btn-light border fw-semibold w-100 mt-1"
                  (click)="irATablerosProyecto(proy.id!)">
                  Ver tableros de este proyecto
                </button>
              </ng-container>
            </div>
          </div>
        </div>
      </div>
    </div>

    <app-proyecto-desarrollo-dialog
      *ngIf="mostrarModal"
      [visible]="mostrarModal"
      [proyectoEditar]="proyectoEditar"
      (closeEvent)="mostrarModal = false">
    </app-proyecto-desarrollo-dialog>
  `,
  styles: [
    `
      @use '../../styles/desarrollos-shared.scss';

      .empty-box {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 14px;
        padding: 3rem 1.5rem;
        text-align: center;
        color: #64748b;

        i {
          font-size: 2.5rem;
          color: #94a3b8;
        }
        h6 {
          font-weight: 700;
          color: #1e293b;
          margin-top: 0.5rem;
        }
      }

      .projects-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
        gap: 1.1rem;
      }

      .project-card {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 14px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);

        &.is-inactive {
          opacity: 0.7;
        }
      }

      .proy-color-bar {
        height: 5px;
        background: var(--proy-color, #0f62fe);
      }

      .proy-icon {
        width: 40px;
        height: 40px;
        border-radius: 10px;
        background: color-mix(in srgb, var(--proy-color, #0f62fe) 12%, #ffffff);
        color: var(--proy-color, #0f62fe);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.25rem;
      }

      .status-pill {
        padding: 0.15rem 0.55rem;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 700;

        &.active {
          background: #ecfdf5;
          color: #047857;
        }
        &.inactive {
          background: #f1f5f9;
          color: #64748b;
        }
      }

      .icon-btn {
        width: 30px;
        height: 30px;
        border-radius: 7px;
        border: 1px solid #e2e8f0;
        background: #ffffff;
        color: #475569;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;

        &:hover {
          background: #f8fafc;
        }
      }

      .metrics-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 0.76rem;
        font-weight: 600;
        color: #475569;
      }
    `,
  ],
})
export class CatalogoProyectosPageComponent implements OnInit, OnDestroy {
  private proyectosService = inject(ProyectosDesarrolloService);
  private solicitudesService = inject(SolicitudesDesarrolloService);
  private tablerosService = inject(TablerosService);
  private tareasService = inject(TareasService);
  private accessControl = inject(AccessControlService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  private subs = new Subscription();

  proyectos: ProyectoDesarrollo[] = [];
  solicitudes: SolicitudDesarrollo[] = [];
  tablerosDesarrollo: Tablero[] = [];
  tareasTodas: Tarea[] = [];

  busqueda = '';
  mostrarInactivos = true;

  mostrarModal = false;
  proyectoEditar: ProyectoDesarrollo | null = null;

  get puedeVerTableros(): boolean {
    return this.accessControl.can('desarrollos.tableros.ver');
  }

  get totalActivos(): number {
    return this.proyectos.filter((p) => p.activo).length;
  }

  get totalHorasGlobal(): number {
    const idsTabDev = new Set(this.tablerosDesarrollo.map((t) => t.id).filter(Boolean));
    const tareasDev = this.tareasTodas.filter((t) => idsTabDev.has(t.idTablero));
    return Math.round(sumarHorasEstimadasTareas(tareasDev) * 100) / 100;
  }

  get proyectosFiltrados(): ProyectoDesarrollo[] {
    const q = this.busqueda.trim().toLowerCase();
    return this.proyectos.filter((p) => {
      if (!this.mostrarInactivos && !p.activo) return false;
      if (!q) return true;
      return (
        p.nombre?.toLowerCase().includes(q) ||
        p.descripcion?.toLowerCase().includes(q)
      );
    });
  }

  ngOnInit(): void {
    this.subs.add(
      this.proyectosService.proyectos$.subscribe((lista) => {
        this.proyectos = lista;
        this.cdr.detectChanges();
      })
    );
    this.subs.add(
      this.solicitudesService.solicitudes$.subscribe((lista) => {
        this.solicitudes = lista;
        this.cdr.detectChanges();
      })
    );
    this.subs.add(
      this.tablerosService.tableros$.subscribe((lista) => {
        this.tablerosDesarrollo = lista.filter((t) => t.ambito === 'DESARROLLO');
        this.cdr.detectChanges();
      })
    );
    this.subs.add(
      this.tareasService.getTodasDeTablerosActivos().subscribe((tareas) => {
        this.tareasTodas = tareas;
        this.cdr.detectChanges();
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  obtenerMetricasProyecto(idProyecto?: string): {
    solicitudes: number;
    tableros: number;
    horas: number;
  } {
    if (!idProyecto) return { solicitudes: 0, tableros: 0, horas: 0 };
    const solicitudes = this.solicitudes.filter(
      (s) => s.idProyectoDestino === idProyecto || (!s.idProyectoDestino && s.idProyectoSugerido === idProyecto)
    ).length;
    const tabs = this.tablerosDesarrollo.filter((t) => t.idProyectoDesarrollo === idProyecto);
    const idsTabs = new Set(tabs.map((t) => t.id).filter(Boolean));
    const horas =
      Math.round(
        sumarHorasEstimadasTareas(this.tareasTodas.filter((t) => idsTabs.has(t.idTablero))) * 100
      ) / 100;

    return { solicitudes, tableros: tabs.length, horas };
  }

  abrirNuevo(): void {
    this.proyectoEditar = null;
    this.mostrarModal = true;
  }

  abrirEditar(proy: ProyectoDesarrollo): void {
    this.proyectoEditar = proy;
    this.mostrarModal = true;
  }

  async toggleActivo(proy: ProyectoDesarrollo): Promise<void> {
    if (!proy.id) return;
    await this.proyectosService.cambiarActivo(proy.id, !proy.activo);
  }

  async eliminar(proy: ProyectoDesarrollo): Promise<void> {
    if (!proy.id) return;
    const res = await Swal.fire({
      icon: 'warning',
      title: '¿Eliminar proyecto del catálogo?',
      text: `Se ocultará "${proy.nombre}" del catálogo de proyectos.`,
      showCancelButton: true,
      confirmButtonColor: '#d3152a',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
    });
    if (res.isConfirmed) {
      await this.proyectosService.delete(proy.id);
    }
  }

  irATablerosProyecto(idProyecto: string): void {
    this.router.navigate(['/main/desarrollos/tableros'], {
      queryParams: { proyecto: idProyecto },
    });
  }
}
