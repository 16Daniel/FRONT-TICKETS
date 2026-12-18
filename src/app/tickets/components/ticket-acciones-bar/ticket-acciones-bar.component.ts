import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, Input, OnDestroy, OnInit } from '@angular/core';
import { Timestamp } from '@angular/fire/firestore';
import { MessageService } from 'primeng/api';
import { Ticket } from '../../models/ticket.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { TicketsService } from '../../services/tickets.service';
import { TicketDetailHelperService } from '../../services/ticket-detail-helper.service';
import { CategoriasService } from '../../services/categorias.service';
import { Categoria } from '../../models/categoria.model';
import { Subcategoria } from '../../interfaces/subcategoria.interface';
import { AreasService } from '../../../areas/services/areas.service';
import { WhatsappService } from '../../../areas/services/whatsapp.service';
import { firstValueFrom, Subscription, take } from 'rxjs';
import { environment } from '../../../../environments/environments';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { BitacoraService } from '../../../shared/services/bitacora.service';
import { Bitacora } from '../../../shared/interfaces/bitacora.model';
import { AccessControlService } from '../../../shared/services/access-control.service';

@Component({
  selector: 'app-ticket-acciones-bar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ticket-acciones-bar.component.html',
  styleUrl: './ticket-acciones-bar.component.scss',
})
export class TicketAccionesBarComponent implements OnInit, OnDestroy {
  @Input() ticket!: Ticket;
  @Input() usuario!: Usuario;

  private readonly permisoSoporteAnalista = 'tickets.inicio_analista.ver';
  private permisosSub?: Subscription;

  constructor(
    private ticketsService: TicketsService,
    private messageService: MessageService,
    private helper: TicketDetailHelperService,
    private categoriasService: CategoriasService,
    private areasService: AreasService,
    private whatsappService: WhatsappService,
    private branchesService: SucursalesService,
    private UsuariosService: UsuariosService,
    private bitacoraService: BitacoraService,
    private accessControl: AccessControlService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.accessControl.inicializarEscuchaUsuario();
    this.permisosSub = this.accessControl.permisos$.subscribe(() => {
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.permisosSub?.unsubscribe();
  }

  get puedeDarSoporteTicket(): boolean {
    return this.accessControl.can(this.permisoSoporteAnalista);
  }

  get hasVisibleActions(): boolean {
    return (
      this.showBtnAsignarEspecialista ||
      this.showBtnTrabajar ||
      this.showBtnValidar ||
      this.showBtnFinalizar ||
      this.showBtnRechazar ||
      this.showBtnValidacionAdmin
    );
  }

  get tieneEspecialistaAsignado(): boolean {
    const ids = new Set<string>();
    if (this.ticket?.idResponsable) {
      ids.add(String(this.ticket.idResponsable));
    }
    if (Array.isArray(this.ticket?.idInvolucrados)) {
      this.ticket.idInvolucrados.forEach((id) => ids.add(String(id)));
    }
    if (ids.size === 0) {
      return false;
    }

    return this.UsuariosService.usuarios.some(
      (u) => String(u.idRol) === '7' && ids.has(String(u.id))
    );
  }

  get showBtnAsignarEspecialista(): boolean {
    return (
      String(this.usuario?.idArea) === '4' &&
      String(this.usuario?.idRol) === '4' &&
      !this.tieneEspecialistaAsignado
    );
  }

  get showBtnTrabajar(): boolean {
    return (
      this.puedeDarSoporteTicket &&
      !!this.ticket?.idEstatusTicket &&
      ['1', '4', '6'].includes(this.ticket.idEstatusTicket)
    );
  }

  get showBtnValidar(): boolean {
    return (
      this.puedeDarSoporteTicket &&
      this.ticket?.idEstatusTicket === '2'
    );
  }

  get esCreadorTicket(): boolean {
    const idUsuarioActual = String(this.usuario?.id ?? '').trim();
    const idUsuarioTicket = String(this.ticket?.idUsuario ?? '').trim();
    return idUsuarioActual !== '' && idUsuarioActual === idUsuarioTicket;
  }

  get puedeValidarComoSolicitante(): boolean {
    const esRolSucursal = String(this.usuario?.idRol ?? '').trim() === '2';
    return (
      String(this.ticket?.idEstatusTicket ?? '').trim() === '7' &&
      (esRolSucursal || this.esCreadorTicket)
    );
  }

  get showBtnFinalizar(): boolean {
    return this.puedeValidarComoSolicitante;
  }

  get showBtnRechazar(): boolean {
    return this.puedeValidarComoSolicitante;
  }

  private areaValidaAutomaticamenteAlFinalizar(idArea?: string | null): boolean {
    if (!idArea) return false;
    const areaTicket = this.areasService.areas.find(
      (area) => String(area.id) === String(idArea)
    );
    return areaTicket?.validarAutomaticamenteAlFinalizar === true;
  }

  get showBtnValidacionAdmin(): boolean {
    const rol = String(this.usuario?.idRol ?? '').trim();
    return (
      (rol === '1' || rol === '3' || rol === '5') &&
      this.ticket?.idEstatusTicket === '3' &&
      !this.ticket?.validacionAdmin &&
      !this.areaValidaAutomaticamenteAlFinalizar(this.ticket?.idArea)
    );
  }

  private showMessage(severity: string, summary: string, detail: string): void {
    this.messageService.add({ severity, summary, detail });
  }

  onClickTrabajarTicket(): void {
    if (!this.ticket) return;

    this.ticket.idEstatusTicket = '2';

    if (!this.ticket.fechaAtencion) {
      this.ticket.fechaAtencion = Timestamp.now();
    }

    this.ticketsService
      .update(this.ticket)
      .then(async () => {
        await this.helper.registrarBitacoraSistema(
          this.ticket.id!,
          `Ticket en atención (Trabajando)`
        );
        this.showMessage('success', 'Success', 'Enviado correctamente');
      })
      .catch((error) => console.error(error));
  }

  async onClickPendienteValidarSucursal(): Promise<void> {
    if (!this.ticket) return;
    const rating = await this.helper.mostrarSwalCalificacion(
      'Validar Ticket',
      'El estado del ticket se cambiará a <b>POR VALIDAR</b>.',
      'Sí, enviar a validar'
    );
    if (!rating) return;

    this.ticket.idEstatusTicket = '7';
    this.ticket.idResponsable = this.usuario.id;
    this.ticket.calificacionAnalista = rating;
    this.ticket.fechaFinSoporte = Timestamp.now();

    this.ticketsService
      .update(this.ticket)
      .then(async () => {
        await this.helper.registrarBitacoraSistema(
          this.ticket.id!,
          `Ticket enviado a <b>VALIDAR</b> por el analista</b>`
        );
        this.showMessage('success', 'Éxito', 'Ticket enviado a validación correctamente');
      })
      .catch((error) => console.error(error));
  }

  async onClickValidacionAdmin(ticket: Ticket | any): Promise<void> {
    const confirmed = await this.helper.mostrarSwalConfirmacion(
      'Confirmación',
      'Validar ticket cerrado ¿Desea continuar?'
    );
    if (!confirmed) return;

    ticket.validacionAdmin = true;
    this.ticketsService
      .update(ticket)
      .then(async () => {
        await this.helper.registrarBitacoraSistema(
          ticket.id!,
          `Validación de administrador <b>confirmada</b>`
        );
        this.showMessage('success', 'Éxito', 'Validación correcta');
      })
      .catch((error) => console.error(error));
  }

  async onClickAsignarEspecialista(): Promise<void> {
    if (!this.ticket?.id) return;

    let especialistas = this.UsuariosService.usuarios.filter(
      (u) => !u.eliminado && String(u.idRol) === '7' && String(u.idArea) === '4'
    );

    if (especialistas.length === 0) {
      try {
        especialistas = await firstValueFrom(
          this.UsuariosService.getUsuariosPorRol(['7'], '4').pipe(take(1))
        );
      } catch (error) {
        console.error('Error al obtener especialistas:', error);
      }
    }

    especialistas = [...especialistas].sort((a, b) => {
      const nombreA = `${a.nombre || ''} ${a.apellidoP || ''} ${a.apellidoM || ''}`.trim();
      const nombreB = `${b.nombre || ''} ${b.apellidoP || ''} ${b.apellidoM || ''}`.trim();
      return nombreA.localeCompare(nombreB, 'es');
    });

    if (especialistas.length === 0) {
      this.showMessage('warn', 'Sin especialistas', 'No hay usuarios especialistas disponibles');
      return;
    }

    const idsAsignadosActuales = [
      ...(Array.isArray(this.ticket.idInvolucrados) ? this.ticket.idInvolucrados : []),
      ...(this.ticket.idResponsable ? [this.ticket.idResponsable] : []),
    ];

    const especialistaSeleccionado = await this.helper.mostrarSwalAsignarEspecialista(
      especialistas,
      idsAsignadosActuales
    );

    if (!especialistaSeleccionado?.id) return;

    const idEspecialista = String(especialistaSeleccionado.id);
    const idResponsableAnterior = String(this.ticket.idResponsable ?? '').trim();
    const involucradosPrevios = Array.isArray(this.ticket.idInvolucrados)
      ? [...this.ticket.idInvolucrados]
      : [];

    if (idResponsableAnterior === idEspecialista) {
      this.showMessage('info', 'Especialista ya asignado', 'El especialista ya es el responsable del ticket');
      return;
    }

    const involucradosActualizados = Array.from(
      new Set([
        ...involucradosPrevios.map(String).filter((id) => id !== idEspecialista),
        ...(idResponsableAnterior ? [idResponsableAnterior] : []),
      ])
    );

    this.ticket.idResponsable = idEspecialista;
    this.ticket.idInvolucrados = involucradosActualizados;

    try {
      await this.ticketsService.update({
        id: this.ticket.id,
        idResponsable: idEspecialista,
        idInvolucrados: involucradosActualizados,
      });

      const nombreEspecialista = `${especialistaSeleccionado.nombre || ''} ${especialistaSeleccionado.apellidoP || ''} ${especialistaSeleccionado.apellidoM || ''}`
        .replace(/\s+/g, ' ')
        .trim();

      await this.helper.registrarBitacoraSistema(
        this.ticket.id,
        `Especialista asignado como responsable: <b>${nombreEspecialista || idEspecialista}</b>`
      );

      this.showMessage('success', 'Éxito', 'Especialista asignado como responsable correctamente');
    } catch (error) {
      console.error('Error al asignar especialista:', error);
      this.ticket.idResponsable = idResponsableAnterior;
      this.ticket.idInvolucrados = involucradosPrevios;
      this.showMessage('error', 'Error', 'No fue posible asignar el especialista');
    }
  }

  async onClickFinalizar(ticket: Ticket | any): Promise<void> {
    const rating = await this.helper.mostrarSwalCalificacion(
      'Finalizar Ticket',
      'El ticket se cerrará y cambiará a <b>FINALIZADO</b>.',
      'Sí, finalizar ticket'
    );
    if (!rating) return;

    ticket.idEstatusTicket = '3';
    ticket.calificacionSucursal = rating;
    ticket.fechaFin = Timestamp.now();
    if (this.areaValidaAutomaticamenteAlFinalizar(ticket.idArea)) {
      ticket.validacionAdmin = true;
    }

    this.ticketsService
      .update(ticket)
      .then(async () => {
        await this.enviarAvisoResolucionWhatsappSiCorresponde(ticket);
        const etiquetaActor =
          String(this.usuario?.idRol ?? '').trim() === '2' ? 'la sucursal' : 'el solicitante';
        await this.helper.registrarBitacoraSistema(
          ticket.id!,
          `Ticket <b>FINALIZADO</b> por ${etiquetaActor}`
        );
        this.showMessage('success', 'Éxito', 'Ticket finalizado correctamente');
      })
      .catch((error) => console.error(error));
  }

  private async enviarAvisoResolucionWhatsappSiCorresponde(ticket: Ticket): Promise<void> {
    const areaTicket = this.areasService.areas.find(
      area => String(area.id) === String(ticket.idArea)
    );
    const grupoNotificacionArea = areaTicket?.notificacionesTicket?.ticketCerrado === true
      ? areaTicket.gruponotificacion?.trim()
      : '';
    let notificarPorCategoria = false;

    try {
      const categorias = await firstValueFrom(
        this.categoriasService.get(String(ticket.idArea)).pipe(take(1))
      );
      const categoria = categorias.find(
        (item: Categoria) => String(item.id) === String(ticket.idCategoria)
      );
      const subcategoria = categoria && ticket.idSubcategoria
        ? this.buscarSubcategoria(categoria.subcategorias, String(ticket.idSubcategoria))
        : undefined;

      notificarPorCategoria =
        categoria?.alertaWhatsapp === true || subcategoria?.alertaWhatsapp === true;
    } catch (error) {
      console.error('Error al validar la notificación de resolución por categoría:', error);
    }

    if (!notificarPorCategoria && !grupoNotificacionArea) {
      return;
    }

    const categoriaCompleta = ticket.nombreSubcategoria
      ? `${ticket.nombreCategoria || 'Sin categoría'} - ${ticket.nombreSubcategoria}`
      : ticket.nombreCategoria || 'Sin categoría';
    let sucursal = String(ticket.idSucursal || 'Sin sucursal');
    try {
      const sucursales = await this.branchesService.getOnce();
      sucursal = sucursales.find(
        item => String(item.id) === String(ticket.idSucursal)
      )?.nombre || sucursal;
    } catch (error) {
      console.error('Error al obtener la sucursal para el aviso de cierre por WhatsApp:', error);
    }

    const responsable = this.UsuariosService.usuarios.find(
      usuario => String(usuario.id) === String(ticket.idResponsable)
    );
    const nombreResponsable = responsable
      ? `${responsable.nombre} ${responsable.apellidoP || ''} ${responsable.apellidoM || ''}`.trim()
      : 'Sin asignar';
    const descripcion = String(ticket.descripcion || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .trim();
    const descripcionCorta = descripcion.length > 500
      ? `${descripcion.slice(0, 497)}...`
      : descripcion;
    const tiempoAtencion = ticket.tiempoAtencion !== undefined
      ? `${ticket.tiempoAtencion}${ticket.unidadAtencion || ''}`
      : 'N/D';
    const tiempoResolucion = ticket.tiempoResolucion !== undefined
      ? `${ticket.tiempoResolucion}${ticket.unidadResolucion || ''}`
      : 'N/D';
    const mensaje = [
      '======================',
      '🟢 TICKET: TERMINADO',
      '======================',
      `Area: ${areaTicket?.nombre || ticket.idArea || 'Sin área'}`,
      `Sucursal: ${sucursal}`,
      `Ticket: ${ticket.folio || 'Sin folio'}`,
      `Responsable: ${nombreResponsable}`,
      `Prioridad: ${ticket.prioridad || 'Sin especificar'}`,
      `TA: ${tiempoAtencion}`,
      `TR: ${tiempoResolucion}`,
      `Categoria: ${categoriaCompleta}`,
      `Descripcion: ${descripcionCorta || 'Sin descripción'}`,
      '======================'
    ].join('\n');

    if (notificarPorCategoria) {
      try {
        await this.whatsappService.enviarMensajeTexto(environment.grupoWAGerencias, mensaje);
      } catch (error) {
        console.error('Error al enviar el aviso de resolución por WhatsApp:', error);
        this.showMessage(
          'warn',
          'Error al enviar WhatsApp',
          'El ticket se finalizó, pero no fue posible enviar el aviso de resolución.'
        );
      }
    }

    if (grupoNotificacionArea) {
      try {
        await this.whatsappService.enviarMensajeTexto(grupoNotificacionArea, mensaje);
      } catch (error) {
        console.error('Error al enviar el aviso de cierre al grupo del área:', error);
        this.showMessage(
          'warn',
          'Error al enviar WhatsApp',
          'El ticket se finalizó, pero no fue posible notificar al grupo de WhatsApp del área.'
        );
      }
    }
  }

  private buscarSubcategoria(
    subcategorias: Subcategoria[] | undefined,
    idSubcategoria: string
  ): Subcategoria | undefined {
    for (const subcategoria of subcategorias || []) {
      if (String(subcategoria.id) === idSubcategoria) {
        return subcategoria;
      }
      const encontrada = this.buscarSubcategoria(subcategoria.subcategorias, idSubcategoria);
      if (encontrada) {
        return encontrada;
      }
    }
    return undefined;
  }

  async onClickRechazar(ticket: Ticket | any): Promise<void> {
    const motivo = await this.helper.mostrarSwalRechazo();
    if (!motivo) return;

    ticket.idEstatusTicket = '1';
    this.ticketsService
      .update(ticket)
      .then(async () => {
        const etiquetaActor =
          String(this.usuario?.idRol ?? '').trim() === '2' ? 'la sucursal' : 'el solicitante';
        await this.helper.registrarBitacoraSistema(
          ticket.id!,
          `Soporte <b>RECHAZADO</b> por ${etiquetaActor}. El ticket regresa a <b>POR RESOLVER</b>.<br><b>Motivo:</b> ${motivo}`
        );

        let responsable: any = null;
        const rawResp = localStorage.getItem('responsable-tareas');
        if (rawResp) {
          responsable = JSON.parse(rawResp);
        }

        const bitacoraComentario: Bitacora = {
          modulo: 'TICKETS',
          referenciaId: ticket.id!,
          tipo: 'COMENTARIO',
          contenido: `<p><b>Motivo de rechazo:</b> ${motivo}</p>`,
          autor: {
            id: responsable?.id || this.usuario?.id || 'SUCURSAL',
            nombre:
              responsable?.nombre ||
              (this.usuario ? `${this.usuario.nombre} ${this.usuario.apellidoP}`.trim() : 'Sucursal'),
            color: responsable?.color || '#EF4444',
          },
          fechaCreacion: Timestamp.now(),
        };
        await this.bitacoraService.addEntrada(bitacoraComentario);

        this.showMessage('success', 'Éxito', 'Enviado correctamente');
      })
      .catch((error) => console.error(error));
  }
}
