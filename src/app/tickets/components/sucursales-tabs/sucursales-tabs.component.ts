import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TabViewModule } from 'primeng/tabview';
import { Subscription } from 'rxjs';

import { Usuario } from '../../../usuarios/models/usuario.model';
import { Ticket } from '../../models/ticket.model';
import { TicketsService } from '../../services/tickets.service';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { IconosNotificacionesTicketsComponent } from '../iconos-notificaciones-tickets/iconos-notificaciones-tickets.component';
import { SucursalAreaTabComponent } from '../sucursal-area-tab/sucursal-area-tab.component';
import { TicketsEmptyStateComponent } from '../tickets-empty-state/tickets-empty-state.component';
import { Area } from '../../../areas/models/area.model';
import { AreasService } from '../../../areas/services/areas.service';

@Component({
  selector: 'app-sucursales-tabs',
  standalone: true,
  imports: [
    CommonModule,
    TabViewModule,
    IconosNotificacionesTicketsComponent,
    SucursalAreaTabComponent,
    TicketsEmptyStateComponent
  ],
  templateUrl: './sucursales-tabs.component.html',
  styleUrl: './sucursales-tabs.component.scss',
})

export class SucursalesTabsComponent implements OnDestroy, OnInit {
  sucursales: Sucursal[] = [];
  sucursal: Sucursal;
  usuario: Usuario;
  subscripcionTicket: Subscription | undefined;
  loading: boolean = false;
  tickets: Ticket[] = [];
  todosLosTickets: Ticket[] = [];
  ticket: Ticket | undefined;

  areasTicket: Area[] = [];
  areasSub: Subscription | undefined;
  activeIndex: number = 0;
  tabsActivos: Record<string, boolean> = {};

  private unsubscribe!: () => void;

  constructor(
    private ticketsService: TicketsService,
    public cdr: ChangeDetectorRef,
    private sucursalesService: SucursalesService,
    private areasService: AreasService
  ) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
    this.sucursal = this.usuario?.idSucursal
      ? ({ id: String(this.usuario.idSucursal), nombre: '' } as Sucursal)
      : new Sucursal();
    this.obtenerTicketsPorSucursal(this.sucursal?.id);
    this.obtenerSucursales();
  }

  ngOnInit() {
    this.areasSub = this.areasService.areas$.subscribe((areas) => {
      let filteredAreas = areas.filter(a => a.activarTickets === true);

      this.areasTicket = filteredAreas;
      
      if (this.areasTicket.length > 0) {
        this.tabsActivos[this.areasTicket[0].nombre.toUpperCase()] = true;
      }
      this.cdr.detectChanges();
    });
  }

  ngOnDestroy() {
    if (this.subscripcionTicket) {
      this.subscripcionTicket.unsubscribe();
    }
    if (this.areasSub) {
      this.areasSub.unsubscribe();
    }
    if (this.unsubscribe) {
      this.unsubscribe();
    }
  }

  onTabChange(event: any) {
    const header = event.originalEvent.target.innerText.trim();
    this.activeIndex = event.index;
    this.tabsActivos[header] = true;
  }

  obtenerSucursales() {
    this.sucursalesService.get().subscribe(result => {
      this.sucursales = result;
      this.sucursal = this.sucursales.filter(x => String(x.id) == String(this.usuario.idSucursal))[0];
      this.cdr.detectChanges();

    });
  }

  private ordenarTickets(tickets: Ticket[]): Ticket[] {
    return [...tickets].sort((a, b) => {
      const scoreA = (a as any).score || (((a as any).criticidad && (a as any).urgencia) ? (a as any).criticidad * (a as any).urgencia : 4);
      const scoreB = (b as any).score || (((b as any).criticidad && (b as any).urgencia) ? (b as any).criticidad * (b as any).urgencia : 4);
      if (scoreB !== scoreA) {
        return scoreB - scoreA;
      }
      const timeA = a.fecha?.toDate ? a.fecha.toDate().getTime() : (a.fecha ? new Date(a.fecha).getTime() : 0);
      const timeB = b.fecha?.toDate ? b.fecha.toDate().getTime() : (b.fecha ? new Date(b.fecha).getTime() : 0);
      return timeB - timeA;
    });
  }

  async obtenerTicketsPorSucursal(idSucursal: string | any): Promise<void> {
    this.loading = true;
    this.subscripcionTicket = this.ticketsService
      .getByBranchId(idSucursal)
      .subscribe({
        next: (data) => {
          // console.log(data)
          this.tickets = this.ordenarTickets(data);
          this.todosLosTickets = [...this.tickets];

          if (this.ticket != undefined) {
            let temp = this.tickets.filter((x) => x.id == this.ticket!.id);
            if (temp.length > 0) {
              this.ticket = temp[0];
            }
          }

          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (error) => {
          this.loading = false;
          console.error('Error al escuchar los tickets:', error);
        },
      });
  }

  filtrarTicketsPorArea = (idArea: string) => {
    return this.tickets.filter(x => x.idArea == idArea);
  };
}
