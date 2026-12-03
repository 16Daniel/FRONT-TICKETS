import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-tickets-empty-state',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './tickets-empty-state.component.html',
  styleUrl: './tickets-empty-state.component.scss',
})
export class TicketsEmptyStateComponent {
  @Input() loading: boolean = false;
  @Input() titulo: string = 'Sin tickets pendientes';
  @Input() descripcion: string = 'No hay tickets activos o pendientes en este momento.';
  @Input() tituloCargando: string = 'Cargando tickets...';
  @Input() descripcionCargando: string = 'Consultando los tickets activos en tiempo real.';
  @Input() badgeTexto: string = '0 Pendientes';
  @Input() badgeCargandoTexto: string = 'Actualizando';
  @Input() icono: string = 'bx-check-shield';
  @Input() mostrarBotonCrear: boolean = false;
  @Input() textoBotonCrear: string = 'CREAR TICKET';

  @Output() crearTicketClick = new EventEmitter<void>();

  onCrearTicket(): void {
    this.crearTicketClick.emit();
  }
}
