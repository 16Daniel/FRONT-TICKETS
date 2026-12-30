import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  Input,
  OnDestroy,
  OnInit,
  Output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import { Tablero } from '../../../tareas/models/tablero.model';
import { sumarHorasEstimadasTareas, Tarea } from '../../../tareas/models/tarea.model';
import { TareasService } from '../../../tareas/services/tareas.service';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { EntregablePlanTrabajo } from '../../interfaces/entregable-plan-trabajo.interface';
import { PlanTrabajoDesarrollo } from '../../interfaces/plan-trabajo-desarrollo.interface';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-plan-trabajo-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, DropdownModule],
  templateUrl: './plan-trabajo-dialog.component.html',
  styleUrl: './plan-trabajo-dialog.component.scss',
})
export class PlanTrabajoDialogComponent implements OnInit, OnDestroy {
  @Input() visible = false;
  @Input() solicitud: SolicitudDesarrollo | null = null;
  @Input() tablero: Tablero | undefined;
  @Input() responsables: Responsable[] = [];
  @Input() usuarioActual: Usuario | null = null;
  @Input() responsableActual: Responsable | null = null;

  @Output() closeEvent = new EventEmitter<void>();
  @Output() abrirTableroClick = new EventEmitter<string>();
  @Output() planEnviado = new EventEmitter<void>();

  private tareasService = inject(TareasService);
  private solicitudesService = inject(SolicitudesDesarrolloService);
  private cdr = inject(ChangeDetectorRef);

  private tareasSub?: Subscription;

  cargandoTareas = false;
  tareasTablero: Tarea[] = [];

  diaReunionSemanal = 'Martes';
  horaReunionSemanal = '10:00';
  actividadesComunicacion = '';
  actividadesCapacitacion = '';
  notasPlan = '';
  guardando = false;

  readonly diasSemana = [
    { label: 'Lunes', value: 'Lunes' },
    { label: 'Martes', value: 'Martes' },
    { label: 'Miércoles', value: 'Miércoles' },
    { label: 'Jueves', value: 'Jueves' },
    { label: 'Viernes', value: 'Viernes' },
  ];

  get requiereComunicacionKickoff(): boolean {
    return Boolean(this.solicitud?.kickoff?.requiereComunicacion);
  }

  get requiereCapacitacionKickoff(): boolean {
    return Boolean(this.solicitud?.kickoff?.requiereCapacitacion);
  }

  get totalHorasEstimadas(): number {
    return Math.round(sumarHorasEstimadasTareas(this.tareasTablero) * 100) / 100;
  }

  get fechaInicioCalculada(): Date | null {
    const fechas = this.tareasTablero
      .map((t) => (t.fechaInicio ? new Date(t.fechaInicio).getTime() : NaN))
      .filter((ms) => !isNaN(ms));
    if (!fechas.length) return null;
    return new Date(Math.min(...fechas));
  }

  get fechaFinCalculada(): Date | null {
    const fechas = this.tareasTablero
      .map((t) => {
        const ref = t.deathline || t.fechaFin || t.fechaInicio;
        return ref ? new Date(ref).getTime() : NaN;
      })
      .filter((ms) => !isNaN(ms));
    if (!fechas.length) return null;
    return new Date(Math.max(...fechas));
  }

  ngOnInit(): void {
    if (this.solicitud?.planTrabajo) {
      const p = this.solicitud.planTrabajo;
      this.diaReunionSemanal = p.diaReunionSemanal || 'Martes';
      this.horaReunionSemanal = p.horaReunionSemanal || '10:00';
      this.actividadesComunicacion = p.actividadesComunicacion || '';
      this.actividadesCapacitacion = p.actividadesCapacitacion || '';
      this.notasPlan = p.notasPlan || '';
    }

    if (this.solicitud?.idTableroDestino) {
      this.cargandoTareas = true;
      this.tareasSub = this.tareasService
        .getByTablero(this.solicitud.idTableroDestino)
        .subscribe((tareas) => {
          this.tareasTablero = tareas;
          this.cargandoTareas = false;
          this.cdr.detectChanges();
        });
    }
  }

  ngOnDestroy(): void {
    this.tareasSub?.unsubscribe();
  }

  obtenerNombreResponsable(idResp?: string | null): string {
    if (!idResp) return 'Sin asignar';
    return this.responsables.find((r) => r.id === idResp)?.nombre || 'Responsable';
  }

  irATablero(): void {
    if (this.solicitud?.idTableroDestino) {
      this.abrirTableroClick.emit(this.solicitud.idTableroDestino);
    }
  }

  async enviarPlan(): Promise<void> {
    if (!this.solicitud || this.guardando) return;

    if (!this.solicitud.idTableroDestino) {
      Swal.fire({
        icon: 'warning',
        title: 'Tablero requerido',
        text: 'Primero vincula o crea el tablero de desarrollo de esta solicitud.',
        customClass: { container: 'swal-topmost' },
      });
      return;
    }

    if (!this.tareasTablero.length) {
      Swal.fire({
        icon: 'warning',
        title: 'Agrega tareas al tablero',
        text: 'El tablero debe tener al menos una tarea con su estimación para generar el plan de trabajo.',
        customClass: { container: 'swal-topmost' },
      });
      return;
    }

    if (!this.diaReunionSemanal || !this.horaReunionSemanal) {
      Swal.fire({
        icon: 'warning',
        title: 'Reunión semanal requerida',
        text: 'Define el día y hora de la reunión semanal obligatoria con la gerencia solicitante.',
        customClass: { container: 'swal-topmost' },
      });
      return;
    }

    const entregables: EntregablePlanTrabajo[] = this.tareasTablero.map((t) => ({
      idTarea: t.id || '',
      titulo: t.titulo,
      responsable: this.obtenerNombreResponsable(t.idResponsable),
      fechaInicio: t.fechaInicio ?? null,
      fechaLimite: t.deathline ?? t.fechaFin ?? null,
      horasEstimadas: Number(t.horasEstimadas) || 0,
      porcentaje: Number(t.porcentaje) || 0,
    }));

    const elaboradoPor =
      this.responsableActual?.nombre ||
      [this.usuarioActual?.nombre, this.usuarioActual?.apellidoP].filter(Boolean).join(' ').trim() ||
      'Jefatura TI';

    const plan: PlanTrabajoDesarrollo = {
      idTablero: this.solicitud.idTableroDestino,
      nombreTablero: this.tablero?.nombre || `${this.solicitud.folio} — ${this.solicitud.titulo}`,
      entregables,
      totalHorasEstimadas: this.totalHorasEstimadas,
      fechaInicioEstimada: this.fechaInicioCalculada,
      fechaFinEstimada: this.fechaFinCalculada,
      actividadesComunicacion: this.actividadesComunicacion.trim(),
      actividadesCapacitacion: this.actividadesCapacitacion.trim(),
      diaReunionSemanal: this.diaReunionSemanal,
      horaReunionSemanal: this.horaReunionSemanal,
      notasPlan: this.notasPlan.trim(),
      fechaElaboracion: new Date(),
      elaboradoPor,
    };

    this.guardando = true;
    try {
      await this.solicitudesService.enviarPlanTrabajoADireccion(
        this.solicitud,
        plan,
        this.responsableActual
      );
      this.planEnviado.emit();
      this.closeEvent.emit();
    } catch (error) {
      console.error('Error al enviar plan de trabajo:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo enviar el plan de trabajo.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardando = false;
    }
  }
}
