import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AccordionModule } from 'primeng/accordion';
import { BadgeModule } from 'primeng/badge';
import { TooltipModule } from 'primeng/tooltip';

import { RequesterTicketsListComponent } from '../requester-tickets-list/requester-tickets-list.component';
import { AdminTicketsListComponent } from '../admin-tickets-list/admin-tickets-list.component';
import { Ticket } from '../../models/ticket.model';

@Component({
  selector: 'app-acordeon-tickets-por-prioridad',
  standalone: true,
  imports: [
    RequesterTicketsListComponent,
    AdminTicketsListComponent,
    AccordionModule,
    BadgeModule,
    CommonModule,
    TooltipModule
  ],
  templateUrl: './acordeon-tickets-por-prioridad.component.html',
  styleUrl: './acordeon-tickets-por-prioridad.component.scss',
})
export class AcordeonTicketsPorPrioridadComponent {
  @Input() tickets: Ticket[] = [];
  @Input() esEspectadorActivo: boolean = false;
  @Input() esAdmin: boolean = false;
  @Input() mostrarSucursal: boolean = false;
  @Input() idArea: string = '';

  @Output() clickEvent = new EventEmitter<Ticket>();

  abrirModalDetalleTicket(ticket: Ticket | any) {
    this.clickEvent.emit(ticket);
  }

  obtenerContadorTickets(prioridad: string): number {
    return this.obtenerTicketsFiltrados(prioridad).length;
  }

  obtenerScore(tk: Ticket | any): number {
    if (tk.score) return tk.score;
    const urg = Math.min(3, Math.max(1, tk.urgencia || 2));
    const crit = Math.min(3, Math.max(1, tk.criticidad || 2));
    return crit * urg; // For legacy 3x3 this is max 9.
  }

  obtenerPrioridadTicket(tk: Ticket | any): string {
    const score = this.obtenerScore(tk);

    // If there is an explicit string, map it
    const pStr = String(tk.prioridad || '').toUpperCase();
    if (pStr.includes('CRÍT') || pStr.includes('CRIT') || pStr.includes('PÁN')) return 'Crítico';
    if (pStr.includes('ALT')) return 'Alto';
    if (pStr.includes('MED')) return 'Medio';
    if (pStr.includes('BAJ')) return 'Bajo';

    // Map by 18-point score scale
    if (score >= 14) return 'Crítico';
    if (score >= 10) return 'Alto';
    if (score >= 6) return 'Medio';
    if (score >= 2) return 'Bajo';

    // Fallback logic for legacy 9-point scale if it wasn't caught by the explicit strings
    // In legacy 3x3: 7-9 is Crítico, 5-6 Alto, 3-4 Medio, 1-2 Bajo
    if (score >= 7) return 'Crítico';
    if (score >= 5) return 'Alto';
    if (score >= 3) return 'Medio';
    return 'Bajo';
  }

  obtenerTicketsFiltrados(prioridad: string): Ticket[] {
    return this.tickets.filter((tk) => {
      const estatus = String(tk.idEstatusTicket);
      if (estatus === '3') return false;
      if (this.esAdmin && estatus === '7' && !tk.validacionAdmin) return false;
      return this.obtenerPrioridadTicket(tk) === prioridad;
    });
  }

  obtenerTicketsPorValidarSucursal(): Ticket[] {
    return this.tickets.filter((tk) =>
      String(tk.idEstatusTicket) === '7' && !tk.validacionAdmin
    );
  }

  obtenerTicketsPorValidar(): Ticket[] {
    return this.tickets.filter((tk) =>
      String(tk.idEstatusTicket) === '3' && !tk.validacionAdmin
    );
  }

  verificarTicketsPorValidar(tickets: Ticket[]) {
    return tickets.length > 0;
  }

}
