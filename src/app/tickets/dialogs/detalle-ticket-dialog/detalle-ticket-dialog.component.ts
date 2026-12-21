import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { TabViewModule } from 'primeng/tabview';
import { firstValueFrom, Subscription, take } from 'rxjs';
import Swal from 'sweetalert2';

import { Ticket } from '../../models/ticket.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { EstatusTicket } from '../../models/estatus-ticket.model';
import { TipoSoporte } from '../../models/tipo-soporte.model';
import { Bitacora } from '../../../shared/interfaces/bitacora.model';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { CategoriasService } from '../../services/categorias.service';
import { EstatusTicketService } from '../../services/estatus-ticket.service';
import { TiposSoporteService } from '../../services/tipos-soporte.service';
import { TicketsService } from '../../services/tickets.service';
import { TicketDetailHelperService } from '../../services/ticket-detail-helper.service';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { ResponsablesService } from '../../../usuarios/services/responsables.service';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { ComitesService } from '../../services/comites.service';
import { MensajesPendientesService } from '../../../shared/services/mensajes-pendientes.service';
import { BitacoraComponent } from '../../../shared/components/bitacora/bitacora.component';
import { PlaneacionCatService } from '../../../devoluciones/services/planeacion.service';
import { ProveedorPlaneacion } from '../../../devoluciones/models/proveedor-planeacion.model';

import { TicketResumenKpisComponent } from '../../components/ticket-resumen-kpis/ticket-resumen-kpis.component';
import { TicketTabDetallesComponent } from '../../components/ticket-tab-detalles/ticket-tab-detalles.component';
import { TicketTabDescripcionComponent } from '../../components/ticket-tab-descripcion/ticket-tab-descripcion.component';
import { TicketTabArchivosComponent } from '../../components/ticket-tab-archivos/ticket-tab-archivos.component';
import { TicketTabHistorialComponent } from '../../components/ticket-tab-historial/ticket-tab-historial.component';
import { TicketTabComitesComponent } from '../../components/ticket-tab-comites/ticket-tab-comites.component';
import { TicketTabMitigacionComponent } from '../../components/ticket-tab-mitigacion/ticket-tab-mitigacion.component';

@Component({
  selector: 'app-detalle-ticket-dialog',
  standalone: true,
  imports: [
    CommonModule,
    DialogModule,
    TabViewModule,
    BitacoraComponent,
    TicketResumenKpisComponent,
    TicketTabDetallesComponent,
    TicketTabDescripcionComponent,
    TicketTabArchivosComponent,
    TicketTabHistorialComponent,
    TicketTabComitesComponent,
    TicketTabMitigacionComponent,
  ],
  providers: [MessageService],
  templateUrl: './detalle-ticket-dialog.component.html',
  styleUrl: './detalle-ticket-dialog.component.scss',
})
export class DetalleTicketDialogComponent implements OnInit, OnChanges, OnDestroy {
  @Input() ticket: Ticket | undefined;
  @Input() showModalTicketDetail: boolean = false;
  @Output() closeEvent = new EventEmitter<boolean>();

  usuario: Usuario;
  responsableTarea: Responsable | null;
  readonly moduloBitacora: Bitacora['modulo'] = 'TICKETS';
  tipoBitacora: Bitacora['tipo'] = 'COMENTARIO';

  sucursales: any[] = [];
  categorias: any[] = [];
  estatusTickets: EstatusTicket[] = [];
  tiposSoporte: TipoSoporte[] = [];
  proveedores: ProveedorPlaneacion[] = [];
  private proveedoresCargados = false;
  private cargandoProveedores = false;

  private statusTicketSub?: Subscription;
  private supportTypesSub?: Subscription;
  private categoriesSub?: Subscription;
  private branchesSub?: Subscription;
  private proveedoresSub?: Subscription;

  constructor(
    private branchesService: SucursalesService,
    private categoriasService: CategoriasService,
    private estatusTicketService: EstatusTicketService,
    private tiposSoporteService: TiposSoporteService,
    private ticketsService: TicketsService,
    private helper: TicketDetailHelperService,
    private usuariosService: UsuariosService,
    public responsablesService: ResponsablesService,
    public comitesService: ComitesService,
    private mensajesPendientesService: MensajesPendientesService,
    private planeacionCatService: PlaneacionCatService,
    private cdr: ChangeDetectorRef
  ) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
    this.responsableTarea = JSON.parse(localStorage.getItem('responsable-tareas')!);
  }

  private normalizarValoresTicket(): void {
    if (this.ticket) {
      if (this.ticket.idEstatusTicket !== undefined && this.ticket.idEstatusTicket !== null) {
        this.ticket.idEstatusTicket = String(this.ticket.idEstatusTicket);
      }
      if (this.ticket.idTipoSoporte !== undefined && this.ticket.idTipoSoporte !== null) {
        this.ticket.idTipoSoporte = String(this.ticket.idTipoSoporte);
      }
    }
  }

  private marcarNotificacionesLeidas(): void {
    if (this.ticket?.id && this.usuario?.id) {
      this.mensajesPendientesService.marcarComoLeidos(
        this.ticket.id,
        'Tickets',
        this.usuario.id
      );
    }
  }

  private cargarProveedoresSiAplica(): void {
    const tieneProveedor =
      this.ticket?.codProveedor !== null &&
      this.ticket?.codProveedor !== undefined &&
      String(this.ticket.codProveedor).trim() !== '';
    if (!tieneProveedor || this.proveedoresCargados || this.cargandoProveedores) {
      return;
    }

    this.cargandoProveedores = true;
    this.proveedoresSub?.unsubscribe();
    this.proveedoresSub = this.planeacionCatService.getProveedoresPorModulo('TK').subscribe({
      next: (data) => {
        this.proveedores = Array.isArray(data) ? data : [];
        this.proveedoresCargados = true;
        this.cargandoProveedores = false;
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      },
      error: () => {
        this.cargandoProveedores = false;
      },
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['ticket'] && this.ticket) {
      this.tipoBitacora = 'COMENTARIO';
      this.normalizarValoresTicket();
      this.marcarNotificacionesLeidas();
      this.cargarProveedoresSiAplica();
      this.cdr.markForCheck();
      this.cdr.detectChanges();
    }
    if (changes['showModalTicketDetail'] && this.showModalTicketDetail) {
      this.marcarNotificacionesLeidas();
      this.cargarProveedoresSiAplica();
      this.cdr.markForCheck();
      this.cdr.detectChanges();
    }
  }

  onShow(): void {
    this.tipoBitacora = 'COMENTARIO';
    this.normalizarValoresTicket();
    this.marcarNotificacionesLeidas();
    this.cargarProveedoresSiAplica();
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  ngOnInit(): void {
    this.normalizarValoresTicket();
    this.marcarNotificacionesLeidas();
    this.cargarProveedoresSiAplica();

    this.sucursales = (this.branchesService as any).sucursales || [];
    if (!this.sucursales || this.sucursales.length === 0) {
      this.branchesSub = this.branchesService.get().subscribe({
        next: (data) => {
          this.sucursales = data;
          this.cdr.markForCheck();
          this.cdr.detectChanges();
        },
        error: () => {},
      });
    }

    this.categoriesSub = this.categoriasService.get().subscribe({
      next: (data) => {
        this.categorias = data.map((item: any) => ({
          ...item,
          id: item.id.toString(),
        }));
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      },
      error: () => {},
    });

    this.statusTicketSub = this.estatusTicketService.get().subscribe({
      next: (data) => {
        this.estatusTickets = (data || []).map((item: any) => ({
          ...item,
          id: String(item.id),
        }));
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      },
      error: () => {},
    });

    this.supportTypesSub = this.tiposSoporteService.get().subscribe({
      next: (data) => {
        this.tiposSoporte = (data || []).map((item: any) => ({
          ...item,
          id: String(item.id),
          name: item.name || item.nombre || '',
          nombre: item.nombre || item.name || '',
        }));
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      },
      error: () => {},
    });
  }

  ngOnDestroy(): void {
    this.statusTicketSub?.unsubscribe();
    this.supportTypesSub?.unsubscribe();
    this.categoriesSub?.unsubscribe();
    this.branchesSub?.unsubscribe();
    this.proveedoresSub?.unsubscribe();
  }

  get puedeCambiarResponsable(): boolean {
    const rol = String(this.usuario?.idRol ?? '').trim();
    return ['1', '3', '5', '9', '11'].includes(rol);
  }

  async onClickCambiarResponsable(): Promise<void> {
    if (!this.puedeCambiarResponsable || !this.ticket?.id) return;

    const areaObjetivo =
      String(this.ticket.idArea ?? '').trim() ||
      (String(this.usuario?.idRol ?? '').trim() === '5'
        ? String(this.usuario?.idArea ?? '').trim()
        : '');
    const filtrarArea = Boolean(areaObjetivo && areaObjetivo !== '0');

    await this.usuariosService.ensureRolesLoaded();

    let usuariosSoporte = this.usuariosService.usuarios.filter(
      (u) =>
        !u.eliminado &&
        (!filtrarArea || String(u.idArea) === areaObjetivo) &&
        this.usuariosService.esUsuarioDeSoporte(u, filtrarArea ? areaObjetivo : u.idArea)
    );

    if (usuariosSoporte.length === 0) {
      try {
        usuariosSoporte = await firstValueFrom(
          this.usuariosService
            .obtenerUsuariosSoporte(filtrarArea ? areaObjetivo : undefined)
            .pipe(take(1))
        );
      } catch (error) {
        console.error('Error al obtener usuarios de soporte:', error);
      }
    }

    usuariosSoporte = [...usuariosSoporte].sort((a, b) => {
      const nombreA = `${a.nombre || ''} ${a.apellidoP || ''} ${a.apellidoM || ''}`.trim();
      const nombreB = `${b.nombre || ''} ${b.apellidoP || ''} ${b.apellidoM || ''}`.trim();
      return nombreA.localeCompare(nombreB, 'es');
    });

    if (usuariosSoporte.length === 0) {
      await Swal.fire({
        icon: 'warning',
        title: 'Sin usuarios de soporte',
        text: 'No hay usuarios de soporte disponibles para asignar.',
        confirmButtonColor: '#D3152A',
        customClass: { container: 'swal-topmost' },
      });
      return;
    }

    const nuevoResponsable = await this.helper.mostrarSwalCambiarResponsable(
      usuariosSoporte,
      this.ticket.idResponsable
    );

    if (!nuevoResponsable?.id) return;

    const nuevoId = String(nuevoResponsable.id);
    const idAnterior = String(this.ticket.idResponsable ?? '');

    if (nuevoId === idAnterior) return;

    const responsableAnterior = this.usuariosService.usuarios.find(
      (u) => String(u.id) === idAnterior
    );
    const nombreAnterior = responsableAnterior
      ? `${responsableAnterior.nombre || ''} ${responsableAnterior.apellidoP || ''} ${responsableAnterior.apellidoM || ''}`
          .replace(/\s+/g, ' ')
          .trim()
      : '';
    const nombreNuevo = `${nuevoResponsable.nombre || ''} ${nuevoResponsable.apellidoP || ''} ${nuevoResponsable.apellidoM || ''}`
      .replace(/\s+/g, ' ')
      .trim();

    const involucradosPrevios = Array.isArray(this.ticket.idInvolucrados)
      ? [...this.ticket.idInvolucrados]
      : [];
    const involucradosActualizados = Array.from(
      new Set([
        ...involucradosPrevios.map(String).filter((id) => id !== nuevoId),
        ...(idAnterior ? [idAnterior] : []),
      ])
    );

    this.ticket.idResponsable = nuevoId;
    this.ticket.idInvolucrados = involucradosActualizados;
    this.cdr.markForCheck();
    this.cdr.detectChanges();

    try {
      await this.ticketsService.update({
        id: this.ticket.id,
        idResponsable: nuevoId,
        idInvolucrados: involucradosActualizados,
      });

      const mensajeBitacora = nombreAnterior
        ? `Responsable cambiado de <b>${nombreAnterior}</b> a <b>${nombreNuevo || nuevoId}</b>`
        : `Responsable asignado: <b>${nombreNuevo || nuevoId}</b>`;

      await this.helper.registrarBitacoraSistema(this.ticket.id, mensajeBitacora);

      await Swal.fire({
        icon: 'success',
        title: 'Responsable actualizado',
        text: `El ticket ahora está asignado a ${nombreNuevo || nuevoId}.`,
        timer: 1600,
        showConfirmButton: false,
        customClass: { container: 'swal-topmost' },
      });
    } catch (error) {
      console.error('Error al cambiar responsable del ticket:', error);
      this.ticket.idResponsable = idAnterior;
      this.ticket.idInvolucrados = involucradosPrevios;
      this.cdr.markForCheck();
      this.cdr.detectChanges();

      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No fue posible actualizar el responsable del ticket.',
        confirmButtonColor: '#D3152A',
        customClass: { container: 'swal-topmost' },
      });
    }
  }

  get puedeAccederBitacoraComite(): boolean {
    const idResponsable = this.responsableTarea?.id;
    if (!idResponsable) return false;

    return (this.ticket?.comites ?? []).some((idComite) => {
      const comite = this.comitesService.comites.find(
        (c) => String(c.id) === String(idComite)
      );
      return comite?.idsResponsables?.some(
        (idAsignado) => String(idAsignado) === String(idResponsable)
      );
    });
  }

  get tipoBitacoraEfectivo(): Bitacora['tipo'] {
    if (this.tipoBitacora === 'COMITE' && (!this.ticket?.comites?.length || !this.puedeAccederBitacoraComite)) {
      return 'COMENTARIO';
    }
    return this.tipoBitacora;
  }

  cambiarTipoBitacora(tipo: 'COMENTARIO' | 'COMITE'): void {
    if (tipo === 'COMITE' && !this.puedeAccederBitacoraComite) return;
    this.tipoBitacora = tipo;
  }

  onUsuariosEtiquetados(nuevosIds: string[]): void {
    if (!this.ticket || !nuevosIds?.length) return;
    const actuales = this.ticket.usuariosEtiquetados || [];
    this.ticket.usuariosEtiquetados = Array.from(new Set([...actuales, ...nuevosIds]));
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  onHide(): void {
    this.closeEvent.emit();
  }
}
