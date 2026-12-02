import { CommonModule, registerLocaleData } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import localeEs from '@angular/common/locales/es';
import { DialogModule } from 'primeng/dialog';
import { EditorModule } from 'primeng/editor';

import { RequesterTicketsListComponent } from '../../../tickets/components/requester-tickets-list/requester-tickets-list.component';
import { DetalleTicketDialogComponent } from '../../../tickets/dialogs/detalle-ticket-dialog/detalle-ticket-dialog.component';
import { DetalleMantenimientoDialogComponent } from '../detalle-mantenimiento-dialog/detalle-mantenimiento-dialog.component';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { Ticket } from '../../../tickets/models/ticket.model';
import { TicketsService } from '../../../tickets/services/tickets.service';
import { MantenimientoFactoryService } from '../../services/maintenance-factory.service';
import { DatesHelperService } from '../../../shared/helpers/dates-helper.service';
import { SucursalProgramada } from '../../interfaces/sucursal-programada.interface';
import { MantenimientosSistemasService } from '../../services/mantenimientos-sistemas.service';
import { TablaMantenimientosSistemasComponent } from '../../components/tabla-mantenimientos-sistemas/tabla-mantenimientos-sistemas.component';
import { TablaMantenimientosMantenimientoComponent } from '../../components/tabla-mantenimientos-mantenimiento/tabla-mantenimientos-mantenimiento.component';
import { MaintenanceAvService } from '../../services/maintenance-av.service';
import { TablaMantenimientosAudioVideoComponent } from '../../components/tabla-mantenimientos-audio-video/tabla-mantenimientos-audio-video.component';

@Component({
  selector: 'app-detalle-visita-dialog',
  standalone: true,
  imports: [
    DialogModule,
    CommonModule,
    FormsModule,
    RequesterTicketsListComponent,
    TablaMantenimientosSistemasComponent,
    EditorModule,
    DetalleTicketDialogComponent,
    DetalleMantenimientoDialogComponent,
    TablaMantenimientosAudioVideoComponent,
    TablaMantenimientosMantenimientoComponent,
  ],
  templateUrl: './detalle-visita-dialog.component.html',
})

export default class DetalleVisitaDialogComponent implements OnInit {
  @Input() showModalEventeDetail: boolean = false;
  @Input() sucursal: SucursalProgramada | any;
  @Input() fecha: Date | any;
  @Input() usuariosHelp: Usuario[] = [];
  @Input() usuarioSeleccionado: Usuario | any;
  @Input() comentario: string = '';
  @Input() idsTickets: string[] = [];
  @Input() verFinzalizadosHoy: boolean = true;
  @Output() clickEvent = new EventEmitter<Ticket>();
  @Output() closeEvent = new EventEmitter<boolean>();

  tickets: Ticket[] = [];
  showModalTicketDetail: boolean = false;
  itemtk: Ticket | undefined;
  mostrarModalDetalleMantenimeinto: boolean = false;
  mantenimiento: any;
  loading: boolean = true;
  usuario: Usuario;
  mantenimientosDelDia: any[] = [];
  mantenimientosDelDiaAV: any[] = [];

  constructor(
    private ticketsService: TicketsService,
    private mantenimientoFactory: MantenimientoFactoryService,
    private cdr: ChangeDetectorRef,
    private datesHelper: DatesHelperService,
    private mantenimientosSistemasService: MantenimientosSistemasService,
    private maintenanceAvService: MaintenanceAvService,
  ) {
    registerLocaleData(localeEs);
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
  }

  async ngOnInit() {
    this.obtenerTickets();

    const idSucursal = this.sucursal?.id ? String(this.sucursal.id) : null;
    if (idSucursal && this.fecha) {
      if (this.usuarioSeleccionado?.idArea) {
        const servicio = this.mantenimientoFactory.getService(this.usuarioSeleccionado.idArea);
        if (servicio) {
          servicio.getMantenimientosPorSucursalYFecha([idSucursal], this.fecha).subscribe((result: any) => {
            let data = (result || []).filter((element: any) => element && element.length > 0);
            this.mantenimientosDelDia = [];
            for (let itemdata of data) {
              for (let item of itemdata) {
                this.mantenimientosDelDia.push(item);
              }
            }

            this.mantenimientosDelDia = this.mantenimientosDelDia.map(x => {
              x.fecha = this.datesHelper.getDate(x.fecha);
              return x;
            });

            this.cdr.markForCheck();
          });
        }
      }

      this.maintenanceAvService.getMantenimientosPorSucursalYFecha([idSucursal], this.fecha).subscribe((result: any) => {
        let data = (result || []).filter((element: any) => element && element.length > 0);
        this.mantenimientosDelDiaAV = [];
        for (let itemdata of data) {
          for (let item of itemdata) {
            this.mantenimientosDelDiaAV.push(item);
          }
        }

        this.mantenimientosDelDiaAV = this.mantenimientosDelDiaAV.map(x => {
          x.fecha = this.datesHelper.getDate(x.fecha);
          return x;
        });

        this.cdr.markForCheck();
      });
    }
  }

  onHide = () => this.closeEvent.emit();

  abrirModalDetalleTicket(ticket: Ticket | any) {
    this.itemtk = ticket;
    this.clickEvent.emit(ticket);
    this.showModalTicketDetail = true;
  }

  abrirModalDetalleMantenimiento(mantenimiento: any) {
    this.mantenimiento = mantenimiento;
    this.mostrarModalDetalleMantenimeinto = true;
  }

  async obtenerTickets() {
    this.loading = true;

    try {
      const idsTickets = this.sucursal?.idsTickets || [];
      const ticketsAsignados = idsTickets.length > 0 ? await this.ticketsService.getByIds(idsTickets) : [];

      let ticketsExtrasFinzalizadosHoy: Ticket[] = [];
      if (this.fecha && this.usuarioSeleccionado?.idArea && this.sucursal?.id) {
        ticketsExtrasFinzalizadosHoy = await this.ticketsService.getFinalizedTicketsByEndDate(
          this.fecha,
          this.usuarioSeleccionado.idArea,
          this.sucursal.id
        );
      }

      const idsExistentes = new Set(ticketsAsignados.map(t => t.id));

      if (this.verFinzalizadosHoy) {
        const nuevosTickets = ticketsExtrasFinzalizadosHoy.filter(t => !idsExistentes.has(t.id));
        this.tickets = [...ticketsAsignados, ...nuevosTickets];
      }
      else {
        this.tickets = [...ticketsAsignados];
      }

    } catch (error) {
      console.error('Error al obtener tickets:', error);
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

}
