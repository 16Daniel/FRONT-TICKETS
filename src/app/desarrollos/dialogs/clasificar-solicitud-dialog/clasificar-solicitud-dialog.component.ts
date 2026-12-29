import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import Swal from 'sweetalert2';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { EstatusSolicitudDesarrollo } from '../../interfaces/estatus-solicitud-desarrollo.type';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-clasificar-solicitud-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule],
  templateUrl: './clasificar-solicitud-dialog.component.html',
  styleUrl: './clasificar-solicitud-dialog.component.scss',
})
export class ClasificarSolicitudDialogComponent implements OnInit {
  @Input() visible = false;
  @Input() solicitud: SolicitudDesarrollo | null = null;
  @Input() usuarioActual: Usuario | null = null;
  @Input() responsableActual: Responsable | null = null;

  @Output() closeEvent = new EventEmitter<void>();
  @Output() clasificada = new EventEmitter<EstatusSolicitudDesarrollo>();

  private solicitudesService = inject(SolicitudesDesarrolloService);

  horasEstimadas: number | null = null;
  comentarios = '';
  guardando = false;

  get horasValida(): boolean {
    return this.horasEstimadas !== null && Number(this.horasEstimadas) > 0;
  }

  get esMenor(): boolean {
    return this.horasValida && Number(this.horasEstimadas) <= 8;
  }

  ngOnInit(): void {
    this.horasEstimadas = this.solicitud?.horasEstimadasInicial ?? null;
    this.comentarios = this.solicitud?.comentariosClasificacion ?? '';
  }

  async confirmar(): Promise<void> {
    if (!this.solicitud || !this.horasValida || this.guardando) return;

    this.guardando = true;
    try {
      const nombreClasificador =
        this.responsableActual?.nombre ||
        [this.usuarioActual?.nombre, this.usuarioActual?.apellidoP].filter(Boolean).join(' ').trim() ||
        'Jefatura TI';

      const nuevoEstatus = await this.solicitudesService.clasificarSolicitud(
        this.solicitud,
        {
          horasEstimadasInicial: Number(this.horasEstimadas),
          comentariosClasificacion: this.comentarios,
          idUsuarioClasificador: String(this.usuarioActual?.id || this.responsableActual?.id || ''),
          nombreClasificador,
        },
        this.responsableActual
      );

      this.clasificada.emit(nuevoEstatus);
      this.closeEvent.emit();
    } catch (error) {
      console.error('Error al clasificar solicitud:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo guardar la clasificación.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardando = false;
    }
  }
}
