import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MantenimientoSys } from '../../models/mantenimiento-sys.model';

@Component({
  selector: 'app-detalle-mantenimiento-dialog',
  standalone: true,
  imports: [DialogModule, CommonModule, FormsModule],
  templateUrl: './detalle-mantenimiento-dialog.component.html',
  styleUrl: './detalle-mantenimiento-dialog.component.scss'
})
export class DetalleMantenimientoDialogComponent {
  @Input() mantenimiento: MantenimientoSys | undefined;
  @Input() mostrarModalDetalleMantenimeinto: boolean = false;
  @Output() closeEvent = new EventEmitter<boolean>();

  onHide() {
    this.closeEvent.emit(); // Cerrar modal
  }
}
