import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { Subscription } from 'rxjs';

import { MensajesPendientesService } from '../../services/mensajes-pendientes.service';
import { ChatVisitaDialogComponent } from '../../../mantenimientos/dialogs/chat-visita-dialog/chat-visita-dialog.component';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { TicketsService } from '../../../tickets/services/tickets.service';
import { ShoppingService } from '../../../pagos/services/shopping.service';
import { Ticket } from '../../../tickets/models/ticket.model';
import {
  MensajePendiente,
  obtenerIdAreaPorTipoOrigen,
} from '../../interfaces/mensajes-pendientes.model';
import { AdminComprasChatDialogComponent } from '../../../pagos/dialogs/admin-compras-chat-dialog/admin-compras-chat-dialog.component';
import { ChatVisitaAvDialogComponent } from '../../../mantenimientos/dialogs/chat-visita-av-dialog/chat-visita-av-dialog.component';
import { DetalleTicketDialogComponent } from '../../../tickets/dialogs/detalle-ticket-dialog/detalle-ticket-dialog.component';

@Component({
  selector: 'app-chat-notifications-button',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    ChatVisitaDialogComponent,
    AdminComprasChatDialogComponent,
    ChatVisitaAvDialogComponent,
    DetalleTicketDialogComponent,
  ],
  providers: [MessageService],
  templateUrl: './chat-notifications-button.component.html',
  styleUrl: './chat-notifications-button.component.scss',
})
export class ChatNotificationsButtonComponent implements OnInit, OnDestroy {
  readonly limiteLeidos = 10;

  usuario!: Usuario;
  notificaciones: MensajePendiente[] = [];
  notificacionesLeidas: MensajePendiente[] = [];
  showNotifications = false;
  idArea!: string;

  private notificacionesSub?: Subscription;
  private ticketSub?: Subscription;
  private comprasSub?: Subscription;

  ticket!: Ticket;
  idMantenimientoSeleccionado?: string;
  compra!: any;

  mostrarModalChatTicket: boolean = false;
  mostrarModalChatMantenimiento: boolean = false;
  mostrarModalChatMantenimientoAV: boolean = false;
  mostrarModalChatCompra: boolean = false;

  constructor(
    private mensajesPendientesService: MensajesPendientesService,
    private ticketsService: TicketsService,
    private cdr: ChangeDetectorRef,
    private shopingService: ShoppingService
  ) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
  }

  ngOnInit(): void {
    if (!this.usuario?.id) return;

    this.notificacionesSub = this.mensajesPendientesService
      .obtenerBandejaPorUsuario(this.usuario.id, this.limiteLeidos)
      .subscribe(({ pendientes, leidos }) => {
        this.notificaciones = pendientes;
        this.notificacionesLeidas = leidos;
        this.cdr.detectChanges();
      });
  }

  ngOnDestroy(): void {
    this.notificacionesSub?.unsubscribe();
    this.ticketSub?.unsubscribe();
    this.comprasSub?.unsubscribe();
  }

  toggleNotifications(): void {
    this.showNotifications = !this.showNotifications;
  }

  @HostListener('document:click', ['$event'])
  clickOutside(event: Event): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.notification-wrapper')) {
      this.showNotifications = false;
    }
  }

  obtenerFecha(ts: any): Date | null {
    if (!ts) return null;
    if (ts instanceof Date) return isNaN(ts.getTime()) ? null : ts;
    if (typeof ts?.toDate === 'function') return ts.toDate();
    if (typeof ts?.seconds === 'number') return new Date(ts.seconds * 1000);
    const parsed = new Date(ts);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  seleccionarNotificacion(item: MensajePendiente): void {
    this.showNotifications = false;
    const origen = item.tipoOrigen as string;

    switch (origen) {
      case 'Tickets':
        this.abrirChatTicket(item.idOrigen);
        break;

      case 'Sistemas':
      case 'AudioVideo':
      case 'Mantenimiento':
      case 'Cadena de suministro':
      case '6x6':
        this.abrirChatMantenimiento(item.idOrigen, origen);
        break;

      case 'Compras':
        this.abrirChatCompras(item.idOrigen);
        break;

      case 'Pagos':
        this.abrirChatPagos(item.idOrigen);
        break;
    }
  }

  abrirChatTicket(id: string): void {
    this.ticketSub?.unsubscribe();

    this.ticketSub = this.ticketsService.getById(id).subscribe((ticket) => {
      this.ticket = ticket;
      this.mostrarModalChatTicket = true;
      this.cdr.detectChanges();
    });
  }

  cerrarChatTicket(): void {
    this.ticketSub?.unsubscribe();
    this.mostrarModalChatTicket = false;
  }

  abrirChatMantenimiento(id: string, tipoOrigen: string): void {
    this.cerrarChatMantenimiento();
    this.idMantenimientoSeleccionado = id;

    if (tipoOrigen === 'AudioVideo') {
      this.mostrarModalChatMantenimientoAV = true;
    } else {
      this.idArea = obtenerIdAreaPorTipoOrigen(tipoOrigen);
      this.mostrarModalChatMantenimiento = true;
    }

    this.cdr.detectChanges();
  }

  cerrarChatMantenimiento(): void {
    this.idMantenimientoSeleccionado = undefined;
    this.mostrarModalChatMantenimiento = false;
    this.mostrarModalChatMantenimientoAV = false;
  }

  abrirChatPagos(id: string): void {
    this.comprasSub?.unsubscribe();

    this.comprasSub = this.shopingService.getPagoById(id).subscribe((pago) => {
      this.compra = pago;
      this.mostrarModalChatCompra = true;
      this.cdr.detectChanges();
    });
  }

  abrirChatCompras(id: string): void {
    this.comprasSub?.unsubscribe();

    this.comprasSub = this.shopingService.getCompraById(id).subscribe((compra) => {
      this.compra = compra;
      this.mostrarModalChatCompra = true;
      this.cdr.detectChanges();
    });
  }

  cerrarChatCompras(): void {
    this.comprasSub?.unsubscribe();
    this.mostrarModalChatCompra = false;
  }
}
