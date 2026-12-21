import { ChangeDetectorRef, Component, Input, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { OverlayPanelModule } from 'primeng/overlaypanel';
import { catchError, combineLatest, distinctUntilChanged, map, of, Subscription, switchMap } from 'rxjs';
import Swal from 'sweetalert2';

import { AcordeonTicketsPorSucursalComponent } from '../../../tickets/components/acordeon-tickets-por-sucursal/acordeon-tickets-por-sucursal.component';
import { AcordeonTicketsPorUsuarioComponent } from '../../../tickets/components/acordeon-tickets-por-usuario/acordeon-tickets-por-usuario.component';
import { AcordeonTicketsPorPrioridadComponent } from '../../../tickets/components/acordeon-tickets-por-prioridad/acordeon-tickets-por-prioridad.component';
import { AdminAreaGroupingPanelComponent } from '../../../tickets/components/admin-area-grouping-panel/admin-area-grouping-panel.component';
import { DetalleTicketDialogComponent } from '../../../tickets/dialogs/detalle-ticket-dialog/detalle-ticket-dialog.component';
import { FiltroEstatusKpi, IconosNotificacionesTicketsComponent } from '../../../tickets/components/iconos-notificaciones-tickets/iconos-notificaciones-tickets.component';
import { TicketsEmptyStateComponent } from '../../../tickets/components/tickets-empty-state/tickets-empty-state.component';
import { TarjetaRendimientoSlaComponent, TotalesSlaDashboard } from '../tarjeta-rendimiento-sla/tarjeta-rendimiento-sla.component';
import { ComprasDialogComponent } from '../../../compras/dialogs/compras-dialog/compras-dialog.component';
import { CrearTicketDialogComponent } from '../../dialogs/crear-ticket-dialog/crear-ticket-dialog.component';
import { SolicitarCompraDialogComponent } from '../../../compras/dialogs/solicitar-compra-dialog/solicitar-compra-dialog.component';

import { Ticket } from '../../../tickets/models/ticket.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { Compra } from '../../../compras/models/compra.model';
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { Area } from '../../../areas/models/area.model';

import { TicketsService } from '../../../tickets/services/tickets.service';
import { TicketsFiltros } from '../../interfaces/tickets-filtros.interface';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { AreasService } from '../../../areas/services/areas.service';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { ComprasService } from '../../../compras/services/compras.service';
import { DatesHelperService } from '../../../shared/helpers/dates-helper.service';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';
import { KpiRadarService } from '../../services/kpi-radar.service';
import { MatrizUrgenciaService } from '../../services/matriz-urgencia.service';
import { MatrizUrgencia } from '../../models/matriz-urgencia.model';

@Component({
  selector: 'app-admin-area-tab',
  standalone: true,
  imports: [
    ToastModule,
    CommonModule,
    FormsModule,
    ConfirmDialogModule,
    OverlayPanelModule,
    CrearTicketDialogComponent,
    AcordeonTicketsPorSucursalComponent,
    AcordeonTicketsPorUsuarioComponent,
    AcordeonTicketsPorPrioridadComponent,
    AdminAreaGroupingPanelComponent,
    DetalleTicketDialogComponent,
    IconosNotificacionesTicketsComponent,
    ComprasDialogComponent,
    SolicitarCompraDialogComponent,
    TarjetaRendimientoSlaComponent,
    TicketsEmptyStateComponent
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './admin-area-tab.component.html',
  styleUrl: './admin-area-tab.component.scss'
})
export class AdminAreaTabComponent implements OnInit, OnDestroy {
  @Input() idArea!: string;
  @Input() areaName!: string;

  tickets: Ticket[] = [];
  ticketsParaKpi: Ticket[] = [];
  todosLostickets: Ticket[] = [];
  ticket: Ticket | undefined;
  
  sucursales: Sucursal[] = [];
  areasParaAgrupar: Area[] = [];
  usuariosHelp: Usuario[] = [];
  compras: Compra[] = [];

  mostrarModalGenerateTicket: boolean = false;
  ticketRapido: boolean = false;
  mostrarModalFilterTickets: boolean = false;
  mostrarAgrupacion: boolean = false;
  mostrarModalTicketDetail: boolean = false;
  mostrarModalCompras: boolean = false;
  mostrarModalSolicitarCompra: boolean = false;

  usuario: Usuario;
  sucursal: Sucursal | undefined;
  usergroup: Usuario | undefined;
  agruparPorPrioridad: boolean = false;
  private actualizandoAgrupacion = false;
  filtroActivo: 'slaAtencion' | 'slaResolucion' | 'desbloqueo' | 'panico' | null = null;
  filtroEstatusKpi: FiltroEstatusKpi = null;
  loading: boolean = false;

  subscripcionTicket: Subscription | undefined;

  // SLA general del área (mes actual, sin filtrar por usuario)
  loadingSla: boolean = false;
  mesActualNombre: string = '';
  matrizUrgenciaArea?: MatrizUrgencia;
  private matricesPorArea = new Map<string, MatrizUrgencia>();
  totalesSla: TotalesSlaDashboard = {
    totalTickets: 0,
    totalTerminados: 0,
    slaAtencion: 0,
    slaAtencionCumplidos: 0,
    slaResolucion: 0,
    slaResolucionCumplidos: 0
  };
  private ticketsSlaMes: Ticket[] = [];
  private subscripcionSla?: Subscription;
  private subscripcionAreas?: Subscription;
  private subscripcionSucursales?: Subscription;
  private subscripcionUsuarios?: Subscription;
  private subscripcionCompras?: Subscription;

  get esVistaGlobal(): boolean {
    return String(this.idArea) === '0';
  }

  constructor(
    public cdr: ChangeDetectorRef,
    private messageService: MessageService,
    private ticketsService: TicketsService,
    private UsuariosService: UsuariosService,
    private areasService: AreasService,
    private branchesService: SucursalesService,
    private purchaseService: ComprasService,
    private datesHelper: DatesHelperService,
    private matrizUrgenciaService: MatrizUrgenciaService,
    private kpiRadarService: KpiRadarService
  ) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
    this.sucursal = this.usuario?.idSucursal
      ? ({ id: String(this.usuario.idSucursal), nombre: '' } as Sucursal)
      : undefined;
  }

  ngOnInit() {
    this.definirMesActual();
    this.obtenerTickets();
    this.obtenerAreasParaAgrupar();
    this.obtenerUsuariosHelp();
    this.obtenerSucursales();
    this.obtenerCompras();
    this.cargarDatosSlaMes();
  }

  ngOnDestroy() {
    this.subscripcionTicket?.unsubscribe();
    this.subscripcionSla?.unsubscribe();
    this.subscripcionAreas?.unsubscribe();
    this.subscripcionSucursales?.unsubscribe();
    this.subscripcionUsuarios?.unsubscribe();
    this.subscripcionCompras?.unsubscribe();
  }

  private definirMesActual(): void {
    const now = new Date();
    const meses = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    this.mesActualNombre = `${meses[now.getMonth()]} ${now.getFullYear()}`;
  }

  private cargarDatosSlaMes(): void {
    this.loadingSla = true;
    const now = new Date();
    const fechaInicio = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const fechaFin = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    const filtros: TicketsFiltros = { fechaInicio, fechaFin };

    const matrices$ = this.esVistaGlobal
      ? this.areasService.areas$.pipe(
          switchMap((areas) => {
            const activas = areas.filter((a) => a.activarTickets === true && !a.eliminado);
            if (activas.length === 0) return of([] as MatrizUrgencia[]);
            return combineLatest(
              activas.map((a) =>
                this.matrizUrgenciaService.obtenerMatrizPorArea(String(a.id), a.nombre).pipe(
                  catchError(() => of(this.matrizUrgenciaService.obtenerMatrizPredeterminada(String(a.id), a.nombre)))
                )
              )
            );
          })
        )
      : this.matrizUrgenciaService.obtenerMatrizPorArea(this.idArea).pipe(
          map((m) => (m ? [m] : [])),
          catchError((err) => {
            console.error('Error al obtener matriz de urgencia:', err);
            return of([] as MatrizUrgencia[]);
          })
        );

    const tickets$ = this.ticketsService.getTicketsPorFiltrosTiempoReal(this.idArea, filtros);

    this.subscripcionSla?.unsubscribe();
    this.subscripcionSla = combineLatest([matrices$, tickets$]).subscribe({
      next: ([matrices, tickets]) => {
        this.matricesPorArea.clear();
        for (const m of matrices) {
          this.matricesPorArea.set(String(m.idArea), m);
        }
        this.matrizUrgenciaArea = this.esVistaGlobal ? undefined : matrices[0];
        this.ticketsSlaMes = tickets || [];
        this.procesarMetricasSla();
        this.loadingSla = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al escuchar tickets del mes actual para el área:', err);
        this.loadingSla = false;
        this.cdr.detectChanges();
      }
    });
  }

  private obtenerMatrizDeTicket(t: Ticket): MatrizUrgencia | undefined {
    if (this.esVistaGlobal) {
      return this.matricesPorArea.get(String(t.idArea));
    }
    return this.matrizUrgenciaArea;
  }

  /** Misma regla que la vista del analista: responsable o involucrado (o toda el área si es guardia). */
  private filtrarTicketsSlaPorUsuario(tickets: Ticket[], user: Usuario): Ticket[] {
    const idUsuarioStr = String(user.id);

    return tickets.filter(t => {
      if (user.esGuardia) {
        return String(t.idArea) === String(user.idArea);
      }
      const esResponsable = String(t.idResponsable) === idUsuarioStr;
      const esInvolucrado = Array.isArray(t.idInvolucrados) &&
        t.idInvolucrados.map(String).includes(idUsuarioStr);
      return esResponsable || esInvolucrado;
    });
  }

  get tituloSla(): string {
    if (this.usergroup) {
      return `Rendimiento de ${this.usergroup.nombre} ${this.usergroup.apellidoP}`;
    }
    return this.esVistaGlobal ? 'Rendimiento global del mes' : 'Rendimiento general del mes';
  }

  private procesarMetricasSla(): void {
    // Sin usuario agrupado: métricas generales del área.
    // Con usuario agrupado: solo los tickets donde participa ese usuario.
    const tickets = this.usergroup
      ? this.filtrarTicketsSlaPorUsuario(this.ticketsSlaMes, this.usergroup)
      : this.ticketsSlaMes;

    const totalTickets = tickets.length;
    const terminados = tickets.filter(t => String(t.idEstatusTicket) === '3');
    const totalTerminados = terminados.length;

    let slaAtencionCumplidos = 0;
    let slaResolucionCumplidos = 0;

    terminados.forEach(t => {
      const evalSla = this.kpiRadarService.evaluarSlaTicket(t, this.obtenerMatrizDeTicket(t));
      if (evalSla.atencion) {
        slaAtencionCumplidos++;
      }
      if (evalSla.resolucion) {
        slaResolucionCumplidos++;
      }
    });

    const slaAtencion = totalTerminados > 0
      ? (slaAtencionCumplidos / totalTerminados) * 100
      : 0;

    const slaResolucion = totalTerminados > 0
      ? (slaResolucionCumplidos / totalTerminados) * 100
      : 0;

    this.totalesSla = {
      totalTickets,
      totalTerminados,
      slaAtencion,
      slaAtencionCumplidos,
      slaResolucion,
      slaResolucionCumplidos
    };
  }

  showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  async obtenerTickets(): Promise<void> {
    this.loading = true;
    SwalRw.loading({
      badge: 'Tickets',
      title: 'Cargando tickets',
      text: 'Espere por favor...'
    });

    const incluirPorValidarAdmin$ = this.areasService.areas$.pipe(
      map((areas) => {
        if (this.esVistaGlobal) {
          const activas = areas.filter(a => a.activarTickets === true && !a.eliminado);
          return activas.length === 0 || activas.some(a => a.validarAutomaticamenteAlFinalizar !== true);
        }
        const areaActual = areas.find(a => String(a.id) === String(this.idArea));
        return areaActual?.validarAutomaticamenteAlFinalizar !== true;
      }),
      distinctUntilChanged()
    );

    const tickets$ = incluirPorValidarAdmin$.pipe(
      switchMap((incluirPorValidarAdmin) =>
        this.ticketsService.getByArea(this.idArea, incluirPorValidarAdmin)
      )
    );

    this.subscripcionTicket?.unsubscribe();
    this.subscripcionTicket = combineLatest([tickets$, this.areasService.areas$]).subscribe({
      next: ([data, areas]) => {
        const areasAutoValidadas = new Set(
          areas
            .filter(a => a.validarAutomaticamenteAlFinalizar === true)
            .map(a => String(a.id))
        );

        this.tickets = data.filter(
          (ticket) =>
            !(String(ticket.idEstatusTicket) === '3' && areasAutoValidadas.has(String(ticket.idArea)))
        );
        this.tickets.sort((a, b) => {
          const scoreA = (a as any).score || (((a as any).criticidad && (a as any).urgencia) ? (a as any).criticidad * (a as any).urgencia : 4);
          const scoreB = (b as any).score || (((b as any).criticidad && (b as any).urgencia) ? (b as any).criticidad * (b as any).urgencia : 4);
          if (scoreB !== scoreA) {
            return scoreB - scoreA;
          }
          const timeA = a.fecha?.toDate ? a.fecha.toDate().getTime() : (a.fecha ? new Date(a.fecha).getTime() : 0);
          const timeB = b.fecha?.toDate ? b.fecha.toDate().getTime() : (b.fecha ? new Date(b.fecha).getTime() : 0);
          return timeB - timeA;
        });

        if (this.ticket != undefined) {
          let temp = this.tickets.filter((x) => x.id == this.ticket!.id);
          if (temp.length > 0) {
            this.ticket = temp[0];
          }
        }

        this.todosLostickets = this.tickets.filter(x => x.validacionAdmin != true).map((item: any) => ({
          ...item,
          idCategoria: item.idCategoria ? item.idCategoria.toString() : item.idCategoria
        }));

        this.aplicarFiltrosVista();
        this.loading = false;
        this.cdr.detectChanges();
        setTimeout(() => { Swal.close(); }, 1000);
      },
      error: (error) => {
        console.error('Error al escuchar los tickets:', error);
        this.loading = false;
        Swal.close();
      },
    });
  }

  obtenerSucursales() {
    this.subscripcionSucursales = this.branchesService.get().subscribe({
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

  obtenerUsuariosHelp() {
    this.subscripcionUsuarios = this.UsuariosService.obtenerUsuariosSoporte(
      this.esVistaGlobal ? undefined : this.idArea
    ).subscribe(usuarios => this.usuariosHelp = usuarios);
  }

  private obtenerAreasParaAgrupar(): void {
    this.subscripcionAreas = this.areasService.areas$.subscribe(areas => {
      this.areasParaAgrupar = areas
        .filter(area => area.activarTickets === true && !area.eliminado)
        .sort((a, b) => a.nombre.localeCompare(b.nombre));
    });
  }

  obtenerCompras() {
    this.subscripcionCompras = this.purchaseService.getByArea(this.idArea).subscribe(result => {
      this.compras = result;
    });
  }

  agrupar(user: Usuario) {
    this.usergroup = user;
    this.agruparPorPrioridad = false;
    this.mostrarAgrupacion = true;
    this.aplicarFiltrosVista();
    this.procesarMetricasSla();
    this.cdr.detectChanges();
  }

  seleccionarAgrupacionPorPrioridad(): void {
    const activar = !(this.agruparPorPrioridad && !this.usergroup);
    this.usergroup = undefined;
    this.aplicarFiltrosVista();
    this.procesarMetricasSla();
    this.cambiarAgrupacionPorPrioridad(activar);
  }

  cambiarAgrupacionPorPrioridad(agrupar: boolean): void {
    if (this.actualizandoAgrupacion || agrupar === this.agruparPorPrioridad) return;

    this.actualizandoAgrupacion = true;
    SwalRw.loading({
      badge: 'Tickets',
      title: 'Actualizando vista',
      text: `Organizando tickets por ${agrupar ? 'prioridad' : 'sucursales'}...`
    });

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        try {
          this.agruparPorPrioridad = agrupar;
          this.cdr.detectChanges();
        } finally {
          requestAnimationFrame(() => {
            SwalRw.close();
            this.actualizandoAgrupacion = false;
          });
        }
      });
    });
  }

  agruparPorSucursal() {
    this.usergroup = undefined;
    this.agruparPorPrioridad = false;
    this.mostrarAgrupacion = true;
    this.aplicarFiltrosVista();
    this.procesarMetricasSla();
    this.cdr.detectChanges();
  }

  aplicarFiltroRapido(filtro: 'slaAtencion' | 'slaResolucion' | 'desbloqueo' | 'panico' | null) {
    this.filtroActivo = this.filtroActivo === filtro ? null : filtro;
    this.aplicarFiltrosVista();
    this.cdr.detectChanges();
  }

  aplicarFiltroEstatusKpi(estatus: FiltroEstatusKpi): void {
    this.filtroEstatusKpi = estatus;
    this.aplicarFiltrosVista();
    this.cdr.detectChanges();
  }

  private aplicarFiltrosVista(): void {
    let lista = [...this.todosLostickets];

    if (this.filtroActivo === 'slaAtencion') {
      lista = lista.filter(t => this.tieneSlaAtencionVencido(t));
    } else if (this.filtroActivo === 'slaResolucion') {
      lista = lista.filter(t => this.tieneSlaResolucionVencido(t));
    } else if (this.filtroActivo === 'desbloqueo') {
      lista = lista.filter(t => t.revisionDesbloqueo === true);
    } else if (this.filtroActivo === 'panico') {
      lista = lista.filter(t => Number(t.score) > 8);
    }

    this.ticketsParaKpi = lista;

    if (this.filtroEstatusKpi) {
      lista = lista.filter(t => String(t.idEstatusTicket) === this.filtroEstatusKpi);
    }

    this.tickets = lista;
  }

  private obtenerHorasUrgenciaSla(t: Ticket): number {
    if (t.horasAtencion && t.horasAtencion > 0) {
      return t.horasAtencion;
    }
    const impacto = Math.min(3, Math.max(1, t.criticidad || 2));
    const urgencia = Math.min(3, Math.max(1, t.urgencia || 2));
    const celda = this.matrizUrgenciaService.obtenerCelda(this.obtenerMatrizDeTicket(t), impacto, urgencia);
    return celda?.horas ?? 24;
  }

  private tieneSlaAtencionVencido(t: Ticket): boolean {
    const fechaCreacion = t.fecha?.toDate ? t.fecha.toDate() : (t.fecha ? this.datesHelper.getDate(t.fecha) : new Date());
    const fechaAtencion = t.fechaAtencion
      ? (t.fechaAtencion?.toDate ? t.fechaAtencion.toDate() : this.datesHelper.getDate(t.fechaAtencion))
      : null;
    const horasUrgenciaSla = this.obtenerHorasUrgenciaSla(t);
    const refFin = fechaAtencion || new Date();
    const horasTranscurridas = Math.max(0, refFin.getTime() - fechaCreacion.getTime()) / (1000 * 60 * 60);
    return horasTranscurridas > horasUrgenciaSla;
  }

  private tieneSlaResolucionVencido(t: Ticket): boolean {
    const fechaAtencion = t.fechaAtencion
      ? (t.fechaAtencion?.toDate ? t.fechaAtencion.toDate() : this.datesHelper.getDate(t.fechaAtencion))
      : null;
    if (!fechaAtencion) return false;

    let horasResolucionSla = 24;
    if (t.horasResolucion && t.horasResolucion > 0) {
      horasResolucionSla = t.horasResolucion;
    } else if (t.tiempoResolucion && t.tiempoResolucion > 0) {
      const u = t.unidadResolucion || 'h';
      horasResolucionSla = u === 'm' ? t.tiempoResolucion / 60 : (u === 'd' ? t.tiempoResolucion * 24 : t.tiempoResolucion);
    } else {
      horasResolucionSla = this.obtenerHorasUrgenciaSla(t) || 24;
    }

    const fechaFin = t.fechaFin
      ? (t.fechaFin?.toDate ? t.fechaFin.toDate() : this.datesHelper.getDate(t.fechaFin))
      : null;
    const refFin = fechaFin || new Date();
    const horasTranscurridas = Math.max(0, refFin.getTime() - fechaAtencion.getTime()) / (1000 * 60 * 60);
    return horasTranscurridas > horasResolucionSla;
  }

  abrirModalDetalleTicket(itemticket: Ticket | any) {
    this.mostrarModalTicketDetail = true;
    this.ticket = itemticket;
  }
}
