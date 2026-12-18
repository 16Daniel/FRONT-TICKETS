import { Component, EventEmitter, Input, OnInit, Output, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BadgeModule } from 'primeng/badge';
import { AccordionModule } from 'primeng/accordion';
import { TooltipModule } from 'primeng/tooltip';

import { RequesterTicketsListComponent } from '../requester-tickets-list/requester-tickets-list.component';
import { Ticket } from '../../models/ticket.model';
import { FiltroEstatusKpi } from '../iconos-notificaciones-tickets/iconos-notificaciones-tickets.component';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { Sucursal } from '../../../sucursales/models/sucursal.model';

@Component({
  selector: 'app-priority-tickets-accordion-analyst',
  standalone: true,
  imports: [
    CommonModule,
    BadgeModule,
    AccordionModule,
    RequesterTicketsListComponent,
    TooltipModule,
  ],
  templateUrl: './priority-tickets-accordion-analyst.component.html',
  styleUrl: './priority-tickets-accordion-analyst.component.scss',
})
export class PriorityTicketsAccordionAnalystComponent implements OnInit {
  @Input() tickets: Ticket[] = [];
  @Input() sucursales: Sucursal[] = [];
  @Input() esEspectadorActivo: boolean = false;
  @Input() filtroEstatus: FiltroEstatusKpi = null;
  idArea = input.required<string>();

  @Output() clickEvent = new EventEmitter<Ticket>();

  itemtk: Ticket | undefined;
  showModalTicketDetail: boolean = false;
  usuario: Usuario | any;

  constructor() {}

  ngOnInit(): void {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
  }

  obtenerColorDeFondoSucursal(value: number): string {
    let str = '';

    if (value >= 5) {
      str = '#ff0000';
    }

    if (value > 0 && value <= 4) {
      str = '#ffe800';
    }

    if (value == 0) {
      str = '#00a312';
    }

    return str;
  }

  obtenerClaseEstado(value: number): string {
    if (value >= 5) return 'status-critical';
    if (value > 0 && value <= 4) return 'status-warning';
    return 'status-success';
  }

  obtenerTicketsPorSucursal(idSucursal: number | any) {
    return this.tickets.filter((x) => x.idSucursal == idSucursal);
  }

  ordenarSucursalesUser(catsucursales: Sucursal[]): Sucursal[] {
    let lista = [...catsucursales];
    if (this.filtroEstatus) {
      lista = lista.filter((s) => this.obtenerTicketsPorSucursal(s.id).length > 0);
    }
    return lista.sort((a, b) => {
      const ticketsA = this.obtenerTicketsPorSucursal(a.id).length;
      const ticketsB = this.obtenerTicketsPorSucursal(b.id).length;
      return ticketsB - ticketsA; // Ordena de mayor a menor
    });
  }

  obtenerColorDeTexto(value: number): string {
    let str = '';

    if (value >= 5) {
      str = '#fff';
    }

    if (value > 0 && value <= 4) {
      str = '#000';
    }

    if (value == 0) {
      str = '#fff';
    }

    return str;
  }

  abrirModalDetalleTicket(ticket: Ticket | any) {
    this.clickEvent.emit(ticket);
  }

  verificarTicketsNuevos(tickets: Ticket[]) {
    let nuevosTickets = tickets.filter(x => x.idEstatusTicket == '1');
    return nuevosTickets.length > 0;
  }
}
