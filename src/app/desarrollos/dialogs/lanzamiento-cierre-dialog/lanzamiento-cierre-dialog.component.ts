import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import Swal from 'sweetalert2';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-lanzamiento-cierre-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule],
  templateUrl: './lanzamiento-cierre-dialog.component.html',
  styleUrl: './lanzamiento-cierre-dialog.component.scss',
})
export class LanzamientoCierreDialogComponent implements OnInit {
  @Input() visible = false;
  @Input() modo: 'PROGRAMAR' | 'LANZAR' | 'CERRAR' = 'PROGRAMAR';
  @Input() solicitud: SolicitudDesarrollo | null = null;
  @Input() responsableActual: Responsable | null = null;

  @Output() closeEvent = new EventEmitter<void>();
  @Output() guardado = new EventEmitter<void>();

  private solicitudesService = inject(SolicitudesDesarrolloService);

  fechaProgramadaStr = '';
  notasAcuerdo = '';
  confirmaInventarioActualizado = false;
  notasCierre = '';
  guardando = false;

  get tieneCulturaPendiente(): boolean {
    return this.solicitud
      ? this.solicitudesService.tieneActividadesCulturaPendientes(this.solicitud)
      : false;
  }

  ngOnInit(): void {
    const ref = this.solicitud?.lanzamiento?.fechaProgramada || new Date();
    this.fechaProgramadaStr = this.formatearFechaInput(ref);
    this.notasAcuerdo = this.solicitud?.lanzamiento?.notasAcuerdo || '';
    this.notasCierre = this.solicitud?.lanzamiento?.notasCierre || '';
  }

  async confirmar(): Promise<void> {
    if (!this.solicitud || this.guardando) return;

    this.guardando = true;
    try {
      if (this.modo === 'PROGRAMAR') {
        if (!this.fechaProgramadaStr) return;
        const fecha = new Date(`${this.fechaProgramadaStr}T12:00:00`);
        await this.solicitudesService.programarLanzamiento(
          this.solicitud,
          { fechaProgramada: fecha, notasAcuerdo: this.notasAcuerdo },
          this.responsableActual
        );
      } else if (this.modo === 'LANZAR') {
        await this.solicitudesService.registrarLanzamiento(
          this.solicitud,
          this.responsableActual
        );
      } else if (this.modo === 'CERRAR') {
        if (!this.confirmaInventarioActualizado) return;
        await this.solicitudesService.cerrarSolicitudConInventario(
          this.solicitud,
          this.notasCierre,
          this.responsableActual
        );
      }

      this.guardado.emit();
      this.closeEvent.emit();
    } catch (error: any) {
      console.error('Error en etapa de lanzamiento/cierre:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: error?.message || 'No se pudo completar la acción.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardando = false;
    }
  }

  private formatearFechaInput(fecha: Date): string {
    const d = fecha instanceof Date ? fecha : new Date(fecha);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }
}
