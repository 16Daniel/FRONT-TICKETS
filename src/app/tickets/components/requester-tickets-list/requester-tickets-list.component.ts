import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';
import { Timestamp } from '@angular/fire/firestore';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { AccordionModule } from 'primeng/accordion';
import { BadgeModule } from 'primeng/badge';
import { ConfirmationService, MessageService } from 'primeng/api';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DropdownModule } from 'primeng/dropdown';

import { Ticket } from '../../models/ticket.model';
import { TicketsService } from '../../services/tickets.service';
import { EstatusTicketService } from '../../services/estatus-ticket.service';
import { EstatusTicket } from '../../models/estatus-ticket.model';
import { RatingStarsComponent } from '../rating-stars/rating-stars.component';

import { Area } from '../../../areas/models/area.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { AreasService } from '../../../areas/services/areas.service';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { Sucursal } from '../../../sucursales/models/sucursal.model';

import { TicketSlaGaugeComponent } from '../ticket-sla-gauge/ticket-sla-gauge.component';
import { TicketMitigacionGaugeComponent } from '../ticket-mitigacion-gauge/ticket-mitigacion-gauge.component';
import { MiniMatrizUrgenciaComponent } from '../mini-matriz-urgencia/mini-matriz-urgencia.component';
import { Categoria } from '../../models/categoria.model';
import { CategoriasService } from '../../services/categorias.service';
import { htmlATextoPlano } from '../../../shared/helpers/html-text.helper';

@Component({
  selector: 'app-requester-tickets-list',
  standalone: true,
  imports: [
    TableModule,
    CommonModule,
    AccordionModule,
    BadgeModule,
    RatingStarsComponent,
    TooltipModule,
    ConfirmDialogModule,
    DropdownModule,
    FormsModule,
    TicketSlaGaugeComponent,
    TicketMitigacionGaugeComponent,
    MiniMatrizUrgenciaComponent
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './requester-tickets-list.component.html',
  styleUrl: './requester-tickets-list.component.scss',
})
export class RequesterTicketsListComponent implements OnInit, OnChanges {
  @Input() tickets: Ticket[] = [];
  // @Input() mostrarAccionChat: boolean = true;
  // @Input() mostrarAccionPanico: boolean = true;
  // @Input() mostrarAccionFinalizar: boolean = true;
  @Input() mostrarEstrellas: boolean = true;
  // @Input() mostrarFedchaEstimacion: boolean = true;
  @Input() mostrarSucursal: boolean = false;
  @Input() esEspectadorActivo: boolean = false;
  @Input() mostrarFechaSolicitud: boolean = false;
  @Input() mostrarFechaTermino: boolean = false;
  @Input() mostrarDescripcion: boolean = false;

  @Output() clickEvent = new EventEmitter<Ticket>();

  showModalChatTicket: boolean = false;
  areas: Area[] = [];
  ticketSeleccionado: Ticket | undefined;
  usuario: any;
  usuariosHelp: Usuario[] = [];
  ticketAccion: Ticket | any;
  chatsSinLeer = 0;
  estatusTickets: EstatusTicket[] = [];
  sucursales: Sucursal[] = [];

  categorias: Categoria[] = [];

  constructor(
    private cdr: ChangeDetectorRef,
    private messageService: MessageService,
    private UsuariosService: UsuariosService,
    private confirmationService: ConfirmationService,
    private ticketsService: TicketsService,
    private areasService: AreasService,
    private estatusTicketService: EstatusTicketService,
    private branchesService: SucursalesService,
    private categoriasService: CategoriasService
  ) {
    this.obtenerCatalogoEstatusTickets();
    this.obtenerSucursales();
    this.obtenerCategorias();
  }

  obtenerCategorias() {
    this.categoriasService.get().subscribe({
      next: (data) => {
        this.categorias = data.map((item: any) => ({
          ...item,
          id: item.id.toString()
        }));
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.log(error);
      },
    });
  }

  ngOnInit(): void {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
    this.obtenerAreas();
    this.obtenerUsuariosHelp();
  }

  ngOnChanges(changes: SimpleChanges) {
    this.observaActualizacionesChatTicket(changes);
  }

  obtenerCatalogoEstatusTickets() {
    this.estatusTicketService
      .get()
      .subscribe((result) => {
        this.estatusTickets = result;
        this.cdr.detectChanges();
      });
  }

  observaActualizacionesChatTicket(changes: SimpleChanges) {
    if (changes['tickets'] && changes['tickets'].currentValue) {
      if (this.ticketAccion)
        this.ticketAccion = this.tickets.filter(
          (x) => x.id == this.ticketAccion.id
        )[0];
    }
  }

  obtenerNombreSucursal(idSucursal: string): string {
    let str = '';
    let temp = this.sucursales.filter((x) => x.id == idSucursal);
    if (temp.length > 0) {
      str = temp[0].nombre;
    }
    return str;
  }

  obtenerEstatusInfo(idStatus?: string): any {
    if (!idStatus) return undefined;
    return this.estatusTickets.find(s => String(s.id) === String(idStatus));
  }

  esMitigacion(ticket?: Ticket | null): boolean {
    return String(ticket?.idEstatusTicket ?? '') === '8';
  }

  get mostrarColumnaValidacionSolicitante(): boolean {
    if (String(this.usuario?.idRol ?? '').trim() === '2') return true;
    const uid = String(this.usuario?.id ?? '').trim();
    if (!uid || !Array.isArray(this.tickets)) return false;
    return this.tickets.some(
      (t) => String(t?.idEstatusTicket ?? '').trim() === '7' && String(t?.idUsuario ?? '').trim() === uid
    );
  }

  puedeValidarTicketSolicitante(ticket?: Ticket | null): boolean {
    if (String(ticket?.idEstatusTicket ?? '').trim() !== '7') return false;
    if (String(this.usuario?.idRol ?? '').trim() === '2') return true;
    const uid = String(this.usuario?.id ?? '').trim();
    return uid !== '' && String(ticket?.idUsuario ?? '').trim() === uid;
  }

  obtenerAreas() {
    this.areasService.areas$.subscribe(areas => {
      this.areas = areas;
      this.cdr.detectChanges();
    });
  }

  onClick() {
    this.clickEvent.emit(this.ticketSeleccionado);
  }

  obtenerDescripcionTexto(html?: string | null): string {
    return htmlATextoPlano(html);
  }

  showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  getDate(tsmp: Timestamp | any): Date {
    try {
      // Supongamos que tienes un timestamp llamado 'firestoreTimestamp'
      const firestoreTimestamp = tsmp; // Ejemplo
      const date = firestoreTimestamp.toDate(); // Convierte a Date
      return date;
    } catch {
      return tsmp;
    }
  }

  obtenerNombreResponsable(id: string): string {
    let nombre = '';

    let temp = this.usuariosHelp.filter((x) => x.id == id);
    if (temp.length > 0) {
      nombre = temp[0].nombre + ' ' + temp[0].apellidoP;
    }
    return nombre;
  }

  obtenerUsuariosHelp() {
    this.UsuariosService.usuarios$.subscribe(usuarios => {
      this.usuariosHelp = usuarios;
      this.cdr.detectChanges();
    });
  }

  obtenerNombreEstatusTicket(idEstatusTicket: string) {
    if (this.estatusTickets.length == 0) return;
    let nombre: string = this.estatusTickets.filter(
      (x) => x.id == idEstatusTicket
    )[0].nombre;

    return nombre;
  }

  obtenerSucursales() {
    this.branchesService.get().subscribe({
      next: (data) => {
        this.sucursales = data;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.log(error);
        this.showMessage('error', 'Error', 'Error al procesar la solicitud');
      },
    });
  }

}
