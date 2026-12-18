import { ChangeDetectorRef, Component, Input, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { DropdownModule } from 'primeng/dropdown';
import { TableModule } from 'primeng/table';
import { BadgeModule } from 'primeng/badge';
import { AccordionModule } from 'primeng/accordion';
import { TooltipModule } from 'primeng/tooltip';

import { AdminTicketsListComponent } from '../admin-tickets-list/admin-tickets-list.component';
import { FirebaseStorageService } from '../../../shared/services/firebase-storage.service';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { Ticket } from '../../models/ticket.model';
import { FiltroEstatusKpi } from '../iconos-notificaciones-tickets/iconos-notificaciones-tickets.component';
import { Area } from '../../../areas/models/area.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { Sucursal } from '../../../sucursales/models/sucursal.model';

@Component({
  selector: 'app-acordeon-tickets-por-sucursal',
  standalone: true,
  imports: [
    DropdownModule,
    CommonModule,
    FormsModule,
    TableModule,
    BadgeModule,
    AccordionModule,
    AdminTicketsListComponent,
    TooltipModule
  ],
  templateUrl: './acordeon-tickets-por-sucursal.component.html',
  styleUrl: './acordeon-tickets-por-sucursal.component.scss',
})
export class AcordeonTicketsPorSucursalComponent implements OnInit, OnChanges {
  @Input() tickets: Ticket[] = [];
  @Input() sucursales: Sucursal[] = [];
  @Input() idArea: string = '';
  @Input() escomite: boolean = false;
  @Input() filtroEstatus: FiltroEstatusKpi = null;

  sucursalesVisibles: Sucursal[] = [];

  areas: Area[] = [];
  ticket: Ticket | undefined;
  usuariosHelp: Usuario[] = [];
  usuario: Usuario | any;
  ticketSeleccionado: Ticket | undefined;

  constructor(
    private firebaseStorage: FirebaseStorageService,
    private branchesService: SucursalesService,
    private usuariosService: UsuariosService
  ) {}

  ngOnInit(): void {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['sucursales'] || changes['tickets'] || changes['filtroEstatus']) {
      this.sucursalesVisibles = this.ordenarSucursales();
    }
  }

  ordenarSucursales(): Sucursal[] {
    let lista = [...this.sucursales];
    if (this.filtroEstatus) {
      lista = lista.filter((s) => this.contarTickets(s.id) > 0);
    }
    return lista.sort((a, b) => {
      const ticketsA = this.contarTickets(a.id);
      const ticketsB = this.contarTickets(b.id);
      return ticketsB - ticketsA;
    });
  }

  filtrarTicketsPorSucursal(idSucursal: number | any) {
    return this.tickets.filter((x) => x.idSucursal == idSucursal);
  }

  contarTickets(idSucursal: number | any): number {
    if (this.filtroEstatus === '3') {
      return this.tickets.filter((x) => x.idSucursal == idSucursal && String(x.idEstatusTicket) === '3').length;
    }
    return this.tickets.filter((x) => x.idSucursal == idSucursal && String(x.idEstatusTicket) !== '3').length;
  }

  obtenerResponsablesUC(idSucursal: string): string {
    const responsable = this.usuariosService.obtenerResponsableSucursal(
      idSucursal,
      this.idArea
    );
    return responsable ? `${responsable.nombre} ${responsable.apellidoP}`.trim() : '';
  }

  obtenerColorTexto(value: number): string {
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

  obtenerClaseEstado(value: number): string {
    if (value >= 5) return 'status-critical';
    if (value > 0 && value <= 4) return 'status-warning';
    return 'status-success';
  }

  obtenerBackGroundAcordion(value: number): string {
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

  verificarTicketsNuevos(tickets: Ticket[]): boolean {
    let nuevosTickets = tickets.filter(x => x.idEstatusTicket == '1');
    return nuevosTickets.length > 0;
  }

  verificarTicketsPendientesValidar = (tickets: Ticket[]) =>
    tickets.filter(x => x.validacionAdmin == false && x.idEstatusTicket == '3').length > 0;
}
