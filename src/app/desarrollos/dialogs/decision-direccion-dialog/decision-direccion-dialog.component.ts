import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import Swal from 'sweetalert2';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { EstatusSolicitudDesarrollo } from '../../interfaces/estatus-solicitud-desarrollo.type';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-decision-direccion-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule],
  templateUrl: './decision-direccion-dialog.component.html',
  styleUrl: './decision-direccion-dialog.component.scss',
})
export class DecisionDireccionDialogComponent {
  @Input() visible = false;
  @Input() solicitud: SolicitudDesarrollo | null = null;
  @Input() usuarioActual: Usuario | null = null;
  @Input() responsableActual: Responsable | null = null;

  @Output() closeEvent = new EventEmitter<void>();
  @Output() resuelta = new EventEmitter<EstatusSolicitudDesarrollo>();

  private solicitudesService = inject(SolicitudesDesarrolloService);

  autorizada = true;
  motivoDescarte = '';
  comentarios = '';
  guardando = false;

  async confirmar(): Promise<void> {
    if (!this.solicitud || this.guardando) return;
    if (!this.autorizada && !this.motivoDescarte.trim()) return;

    this.guardando = true;
    try {
      const nombreUsuario =
        this.responsableActual?.nombre ||
        [this.usuarioActual?.nombre, this.usuarioActual?.apellidoP].filter(Boolean).join(' ').trim() ||
        'Dirección General';

      const nuevoEstatus = await this.solicitudesService.resolverAutorizacionDireccion(
        this.solicitud,
        {
          autorizada: this.autorizada,
          idUsuario: String(this.usuarioActual?.id || this.responsableActual?.id || ''),
          nombreUsuario,
          motivoDescarte: this.autorizada ? undefined : this.motivoDescarte,
          comentarios: this.comentarios,
        },
        this.responsableActual
      );

      this.resuelta.emit(nuevoEstatus);
      this.closeEvent.emit();
    } catch (error) {
      console.error('Error al registrar decisión de Dirección:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo guardar la evaluación.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardando = false;
    }
  }
}
