import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DialogModule } from 'primeng/dialog';

import { DevolucionFormComponent } from '../../components/devolucion-form/devolucion-form';
import { DevolucionAla } from '../../models/no-conformidad.model';
import { ProveedorPlaneacion } from '../../models/proveedor-planeacion.model';
import { Sucursal } from '../../../sucursales/models/sucursal.model';

@Component({
  selector: 'app-crear-reporte-no-conformidad-dialog',
  standalone: true,
  imports: [CommonModule, DialogModule, DevolucionFormComponent],
  templateUrl: './crear-reporte-no-conformidad-dialog.component.html',
  styleUrl: './crear-reporte-no-conformidad-dialog.component.scss',
})
export class CrearReporteNoConformidadDialogComponent {
  @Input() visible = false;
  @Input() proveedores: ProveedorPlaneacion[] = [];
  @Input() catStatus: string[] = [];
  @Input() sucursales: Sucursal[] = [];
  @Input() sucursal = '';
  @Input() devolucion: DevolucionAla | null = null;

  @Output() closeEvent = new EventEmitter<void>();
  @Output() saveCompleted = new EventEmitter<void>();

  onHide(): void {
    this.closeEvent.emit();
  }
}
