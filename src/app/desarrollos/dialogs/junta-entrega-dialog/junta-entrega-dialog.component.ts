import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import Swal from 'sweetalert2';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-junta-entrega-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule],
  templateUrl: './junta-entrega-dialog.component.html',
  styleUrl: './junta-entrega-dialog.component.scss',
})
export class JuntaEntregaDialogComponent implements OnInit {
  @Input() visible = false;
  @Input() modo: 'AGENDAR' | 'EVALUAR' = 'AGENDAR';
  @Input() solicitud: SolicitudDesarrollo | null = null;
  @Input() usuarioActual: Usuario | null = null;
  @Input() responsableActual: Responsable | null = null;

  @Output() closeEvent = new EventEmitter<void>();
  @Output() guardado = new EventEmitter<void>();

  private solicitudesService = inject(SolicitudesDesarrolloService);

  fechaHoraStr = '';
  notasAgenda = '';

  aceptada = true;
  comentariosOHallazgos = '';
  guardando = false;

  get esReagendar(): boolean {
    return Boolean(this.solicitud?.juntaEntrega);
  }

  get siguienteVuelta(): number {
    return (Number(this.solicitud?.vueltasCorreccion) || 0) + 1;
  }

  ngOnInit(): void {
    const baseDate = this.solicitud?.juntaEntrega?.fechaAgendada || new Date();
    this.fechaHoraStr = this.formatearDateTimeLocal(baseDate);
    this.notasAgenda = this.solicitud?.juntaEntrega?.notasAgenda || '';
  }

  async confirmarAgenda(): Promise<void> {
    if (!this.solicitud || !this.fechaHoraStr || this.guardando) return;
    const fecha = new Date(this.fechaHoraStr);
    if (isNaN(fecha.getTime())) return;

    this.guardando = true;
    try {
      await this.solicitudesService.agendarJuntaEntrega(
        this.solicitud,
        {
          fechaAgendada: fecha,
          notasAgenda: this.notasAgenda,
        },
        this.responsableActual
      );
      this.guardado.emit();
      this.closeEvent.emit();
    } catch (error) {
      console.error('Error al agendar junta de cierre:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo agendar la junta de cierre.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardando = false;
    }
  }

  async confirmarEvaluacion(): Promise<void> {
    if (!this.solicitud || this.guardando) return;
    if (!this.aceptada && !this.comentariosOHallazgos.trim()) return;

    this.guardando = true;
    try {
      const nombreUsuario =
        this.responsableActual?.nombre ||
        [this.usuarioActual?.nombre, this.usuarioActual?.apellidoP].filter(Boolean).join(' ').trim() ||
        'Gerencia Solicitante';

      await this.solicitudesService.evaluarEntregaPorGerencia(
        this.solicitud,
        {
          aceptada: this.aceptada,
          idUsuario: String(this.usuarioActual?.id || this.responsableActual?.id || ''),
          nombreUsuario,
          comentariosOHallazgos: this.comentariosOHallazgos,
        },
        this.responsableActual
      );
      this.guardado.emit();
      this.closeEvent.emit();
    } catch (error) {
      console.error('Error al evaluar entrega:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo registrar el resultado de la junta de entrega.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardando = false;
    }
  }

  private formatearDateTimeLocal(fecha: Date): string {
    const d = fecha instanceof Date ? fecha : new Date(fecha);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`;
  }
}
