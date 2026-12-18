import { ChangeDetectorRef, Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipModule } from 'primeng/tooltip';
import { Subscription } from 'rxjs';

import { Ticket } from '../../models/ticket.model';
import { Compra } from '../../../compras/models/compra.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { UsuarioSucursalService } from '../../../sucursales/services/usuario-sucursal.service';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';

export type FiltroEstatusKpi = '1' | '2' | '3' | '7' | '8' | null;

@Component({
  selector: 'app-iconos-notificaciones-tickets',
  standalone: true,
  imports: [CommonModule, TooltipModule],
  templateUrl: './iconos-notificaciones-tickets.component.html',
  styleUrl: './iconos-notificaciones-tickets.component.scss'
})
export class IconosNotificacionesTicketsComponent implements OnInit, OnDestroy {
  @Input() tickets: Ticket[] = [];
  @Input() compras: Compra[] = [];
  @Input() usuario?: Usuario | any;
  @Input() idArea?: string;
  @Input() mostrarTotales: boolean = true;
  @Input() filtroEstatusActivo: FiltroEstatusKpi = null;

  @Output() filtroEstatusChange = new EventEmitter<FiltroEstatusKpi>();

  loggedUser: Usuario | any;
  private usuarioSucursalSub?: Subscription;

  seleccionarFiltro(estatus: FiltroEstatusKpi): void {
    const siguiente: FiltroEstatusKpi =
      estatus === null ? null : (this.filtroEstatusActivo === estatus ? null : estatus);
    this.filtroEstatusChange.emit(siguiente);
  }

  onCardKeydown(event: KeyboardEvent, estatus: FiltroEstatusKpi): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.seleccionarFiltro(estatus);
    }
  }

  constructor(
    private usuarioSucursalService: UsuarioSucursalService,
    private usuariosService: UsuariosService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    try {
      const rawUser = localStorage.getItem('rwuserdatatk');
      this.loggedUser = rawUser ? JSON.parse(rawUser) : null;
    } catch {
      this.loggedUser = null;
    }

    this.usuarioSucursalSub = this.usuarioSucursalService.usuarioSucursal$.subscribe(() => {
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.usuarioSucursalSub?.unsubscribe();
  }

  /**
   * Evalúa si un ticket pertenece al usuario filtrado (si se proporcionó @Input() usuario).
   * Soporta analistas (usuarioSucursalService + responsable/involucrados), guardia, sucursal (idSucursal) y formato legado (sucursales[]).
   */
  private cumpleFiltroUsuario(tk: Ticket): boolean {
    if (!this.usuario) return true;

    if (this.usuario.esGuardia || String(this.usuario.idRol) === '7') {
      return true;
    }

    const idSucursalTicket = String(tk.idSucursal ?? '');
    const idUsuarioStr = String(this.usuario.id ?? '');
    const areaObjetivo =
      this.idArea && String(this.idArea) !== '0'
        ? String(this.idArea)
        : (this.usuario.idArea ? String(this.usuario.idArea) : undefined);

    if (this.usuariosService.esUsuarioDeSoporte(this.usuario, areaObjetivo)) {
      const idsSoporte = this.usuarioSucursalService.obtenerSucursalesPorUsuario(
        'SOPORTE',
        idUsuarioStr,
        areaObjetivo
      );
      if (idsSoporte.includes(idSucursalTicket)) return true;
      if (idUsuarioStr && String(tk.idResponsable ?? '') === idUsuarioStr) return true;
      if (
        idUsuarioStr &&
        Array.isArray(tk.idInvolucrados) &&
        tk.idInvolucrados.map(String).includes(idUsuarioStr)
      ) {
        return true;
      }
      return false;
    }

    if (this.usuario.idSucursal != null && String(this.usuario.idSucursal).trim() !== '') {
      return idSucursalTicket === String(this.usuario.idSucursal);
    }

    if (Array.isArray(this.usuario.sucursales) && this.usuario.sucursales.length > 0) {
      return this.usuario.sucursales
        .map((s: any) => String(s?.id ?? s))
        .includes(idSucursalTicket);
    }

    return true;
  }

  /**
   * TICKETS TOTALES (ACTIVOS)
   */
  get ticketsNotificacionTotales(): number {
    if (this.tickets.length === 0) return 0;

    return this.tickets.filter(
      (tk) => String(tk.idEstatusTicket) !== '3' && this.cumpleFiltroUsuario(tk)
    ).length;
  }

  /**
   * TICKETS TERMINADO (POR VALIDAR DE UN ADMIN)
   */
  get ticketsNotificacionTerminadoAdmin() {
    if (this.tickets.length === 0) return 0;

    return this.tickets.filter(
      (tk) => String(tk.idEstatusTicket) === '3' && this.cumpleFiltroUsuario(tk)
    ).length;
  }

  /**
   * TICKETS POR VALIDAR
   */
  get ticketsNotificacionPorValidar() {
    if (this.tickets.length === 0) return 0;

    return this.tickets.filter(
      (tk) => String(tk.idEstatusTicket) === '7' && this.cumpleFiltroUsuario(tk)
    ).length;
  }

  /**
   * NUEVO TICKET
   */
  get ticketsNotificacionNuevo() {
    if (this.tickets.length === 0) return 0;

    return this.tickets.filter(
      (tk) => String(tk.idEstatusTicket) === '1' && this.cumpleFiltroUsuario(tk)
    ).length;
  }

  /**
   * TICKETS TRABAJANDO
   */
  get ticketsNotificacionTrabajando() {
    if (this.tickets.length === 0) return 0;

    return this.tickets.filter(
      (tk) => String(tk.idEstatusTicket) === '2' && this.cumpleFiltroUsuario(tk)
    ).length;
  }

  /**
   * TICKETS EN MITIGACIÓN
   */
  get ticketsNotificacionMitigacion(): number {
    if (this.tickets.length === 0) return 0;

    return this.tickets.filter(
      (tk) => String(tk.idEstatusTicket) === '8' && this.cumpleFiltroUsuario(tk)
    ).length;
  }

  /**
   * COMPRAS
   */
  get ticketsNotificacionComprando() {
    if (this.compras.length === 0) return 0;

    return this.compras.filter((compra) => {
      const estatus = String(compra.idEstatusCompra);
      return estatus === '1' || estatus === '2';
    }).length;
  }
}
