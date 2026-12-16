import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { TooltipModule } from 'primeng/tooltip';
import { Tarea } from '../../models/tarea.model';
import { EstatusTarea } from '../../interfaces/estatus-tarea.interface';

@Component({
  selector: 'app-tarea-acciones-bar',
  standalone: true,
  imports: [CommonModule, FormsModule, DropdownModule, TooltipModule],
  templateUrl: './tarea-acciones-bar.component.html',
  styleUrl: './tarea-acciones-bar.component.scss',
})
export class TareaAccionesBarComponent {
  @Input() tarea!: Tarea;
  @Input() estatusOpciones: EstatusTarea[] = [];
  @Input() esSubtarea: boolean = false;
  @Input() procesando: boolean = false;

  @Output() cambiarEstatusClick = new EventEmitter<string>();
  @Output() archivarClick = new EventEmitter<void>();

  onEstatusSelectChange(nuevoEstatus: string): void {
    if (this.procesando || !nuevoEstatus) return;
    this.cambiarEstatusClick.emit(String(nuevoEstatus));
  }

  onArchivar(): void {
    if (this.procesando || this.esSubtarea) return;
    this.archivarClick.emit();
  }

  obtenerColorEstatus(idEstatus?: string): string {
    switch (String(idEstatus || '1')) {
      case '1':
        return '#EF4444';
      case '2':
        return '#F59E0B';
      case '3':
        return '#8A00DA';
      case '4':
        return '#10B981';
      default:
        return '#64748B';
    }
  }
}
