import { ChangeDetectorRef, Component, type OnDestroy, type OnInit } from '@angular/core';
import { CommonModule, registerLocaleData } from '@angular/common';
import { FormsModule } from '@angular/forms';
import localeEs from '@angular/common/locales/es';
import { Timestamp } from '@angular/fire/firestore';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { EditorModule } from 'primeng/editor';
import { Subscription } from 'rxjs';

import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { DetalleTicketDialogComponent } from '../../../tickets/dialogs/detalle-ticket-dialog/detalle-ticket-dialog.component';
import { CalendarioComponent } from '../../components/calendario/calendario.component';
import { VisitaFiltrosToolbarComponent } from '../../components/visita-filtros-toolbar/visita-filtros-toolbar.component';
import { VisitaSucursalesPicklistComponent } from '../../components/visita-sucursales-picklist/visita-sucursales-picklist.component';

import { Usuario } from '../../../usuarios/models/usuario.model';
import { Ticket } from '../../../tickets/models/ticket.model';
import { Guardia } from '../../../tickets/models/guardia.model';
import { Area } from '../../../areas/models/area.model';
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { ComentarioVisita } from '../../interfaces/comentario-visita.interface';
import { ParticipanteChat } from '../../../shared/interfaces/participante-chat.model';

import { TicketsService } from '../../../tickets/services/tickets.service';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { VisitasService } from '../../services/visitas.service';
import { GuardiasService } from '../../../tickets/services/guardias.service';
import { DocumentsService } from '../../../shared/services/documents.service';
import { MantenimientoFactoryService } from '../../services/maintenance-factory.service';
import { ActivosFijosService } from '../../../activos-fijos/services/activos-fijos.service';
import { DatesHelperService } from '../../../shared/helpers/dates-helper.service';
import { MaintenanceAvService } from '../../services/maintenance-av.service';
import { DispositivosSucursalesService } from '../../services/dispositivos-sucursales.service';
import { VisitaProgramada } from '../../models/visita-programada.model';

@Component({
  selector: 'app-constructor-calendario-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ToastModule,
    EditorModule,
    PageHeaderComponent,
    DetalleTicketDialogComponent,
    CalendarioComponent,
    VisitaFiltrosToolbarComponent,
    VisitaSucursalesPicklistComponent,
  ],
  providers: [MessageService],
  templateUrl: './constructor-calendario-page.component.html',
  styleUrl: './constructor-calendario-page.component.scss',
})
export default class ContructorCalendarioPageComponent implements OnInit, OnDestroy {
  sucursales: Sucursal[] = [];
  sucursalesOrdenadas: Sucursal[] = [];
  sucursalesSeleccionadas: Sucursal[] = [];
  usuariosHelp: Usuario[] = [];
  usuarioseleccionado: Usuario | undefined;
  fecha = new Date();
  tickets: Ticket[] = [];
  itemtk: Ticket | undefined;
  subscriptiontk: Subscription | undefined;
  loading: boolean = false;
  vercalendario: boolean = false;
  indicacionesVisitas: ComentarioVisita[] = [];
  registroDeVisita: VisitaProgramada | undefined = undefined;
  registroDeGuardia: Guardia | undefined = undefined;
  showModalTicketDetail: boolean = false;
  usuario: Usuario;
  area: Area | any;
  idArea: string = '1';

  constructor(
    private ticketsService: TicketsService,
    private messageService: MessageService,
    private cdr: ChangeDetectorRef,
    private UsuariosService: UsuariosService,
    private branchesService: SucursalesService,
    private visitasService: VisitasService,
    private guardiaService: GuardiasService,
    private documentService: DocumentsService,
    private mantenimientoFactory: MantenimientoFactoryService,
    private fixedAssetsService: ActivosFijosService,
    private maintenanceAvService: MaintenanceAvService,
    private dispositivosSucursalesService: DispositivosSucursalesService,
    private datesHelper: DatesHelperService
  ) {
    registerLocaleData(localeEs);
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
  }

  ngOnInit(): void {
    this.idArea = this.usuario.idArea;
    this.obtenerSucursales();
  }

  ngOnDestroy(): void {
    this.subscriptiontk?.unsubscribe();
  }

  showMessage(sev: string, summ: string, det: string): void {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  obtenerSucursales(): void {
    this.branchesService.get().subscribe({
      next: (data) => {
        this.sucursales = data.map((item: any) => ({ ...item, id: item.id.toString() }));
        this.obtenerTodosLosTickets();
        this.cdr.detectChanges();
      },
      error: () => this.showMessage('error', 'Error', 'Error al procesar la solicitud'),
    });
  }

  obtenerTodosLosTickets(): void {
    this.loading = true;
    const pesoPrioridad: Record<string, number> = { Crítico: 1, Alto: 2, Medio: 3, Bajo: 4 };

    this.subscriptiontk = this.ticketsService.get(this.usuario.idArea).subscribe({
      next: (data) => {
        this.tickets = [...data].sort((a, b) => {
          const pA = pesoPrioridad[a.prioridad] ?? 99;
          const pB = pesoPrioridad[b.prioridad] ?? 99;
          return pA !== pB ? pA - pB : b.fecha.toDate().getTime() - a.fecha.toDate().getTime();
        });
        if (this.itemtk !== undefined) {
          this.itemtk = this.tickets.find((x) => x.id == this.itemtk!.id) ?? this.itemtk;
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

  async llenarInfoUsuario(): Promise<void> {
    this.sucursalesSeleccionadas = [];
    this.sucursalesOrdenadas = [];
    this.indicacionesVisitas = [];

    if (!this.vercalendario && this.usuarioseleccionado !== undefined) {
      this.loading = true;
      const visitas = await this.visitasService.obtenerVisitaUsuario(
        this.fecha,
        this.usuarioseleccionado.id
      );
      const guardias = await this.guardiaService.obtenerGuardiaUsuario(
        this.fecha,
        this.usuarioseleccionado.id,
        this.usuarioseleccionado.idArea
      );

      this.registroDeVisita = visitas.length > 0 ? visitas[0] : undefined;
      this.registroDeGuardia = guardias.length > 0 ? guardias[0] : undefined;
    }

    this.loading = false;
    this.cdr.detectChanges();
  }

  private armarParticipantesChat(
    idUsuarioAnalista: string,
    idSucursal: string,
    idsAreas: string[]
  ): ParticipanteChat[] {
    const ids = new Set<string>();
    if (idUsuarioAnalista) {
      ids.add(String(idUsuarioAnalista));
    }

    const sucursalNormalizada = String(idSucursal).trim();
    const areasSet = new Set(idsAreas.map((a) => String(a).trim()));

    for (const u of this.UsuariosService.usuarios) {
      if (!u?.id || u.eliminado) continue;

      const idRol = String(u.idRol ?? '').trim();
      const esAdminDeArea =
        (idRol === '1' || idRol === '5') && areasSet.has(String(u.idArea ?? '').trim());
      const esUsuarioDeSucursal =
        idRol === '2' && String(u.idSucursal ?? '').trim() === sucursalNormalizada;

      if (esAdminDeArea || esUsuarioDeSucursal) {
        ids.add(String(u.id));
      }
    }

    return Array.from(ids).map((idUsuario) => ({
      idUsuario,
      ultimoComentarioLeido: 0,
    }));
  }

  async guardarVisita(): Promise<void> {
    if (!this.usuarioseleccionado) return;

    this.loading = true;
    if (this.sucursalesSeleccionadas.some((x) => x.id == '-999')) {
      await this.registrarGuardia();
    }

    const sucursalesProgramadas = this.sucursalesSeleccionadas
      .filter((x) => x.id != '-999')
      .map((sucursal) => ({
        ...sucursal,
        idsTickets: this.tickets
          .filter((x) => x.idSucursal == sucursal.id)
          .map((t) => t.id),
      }));

    const idAnalista = this.usuarioseleccionado.id;
    const idAreaUsuario = String(this.usuario.idArea);

    const visita: VisitaProgramada = {
      idUsuario: idAnalista,
      fecha: Timestamp.fromDate(this.fecha),
      sucursalesProgramadas,
      comentarios: this.indicacionesVisitas,
      idArea: this.usuario.idArea,
    };

    try {
      await this.visitasService.create(visita);

      const sucursalesConMantenimiento = this.sucursalesSeleccionadas.filter(
        (sucursal) =>
          sucursal.id != '-999' &&
          sucursal.id != '-998' &&
          this.tieneMantenimientosActivos(sucursal.id)
      );

      if (sucursalesConMantenimiento.length > 0) {
        const servicio = this.mantenimientoFactory.getService(idAreaUsuario);

        for (const sucursal of sucursalesConMantenimiento) {
          const participantesChat = this.armarParticipantesChat(
            idAnalista,
            sucursal.id,
            [idAreaUsuario]
          );

          if (idAreaUsuario === '4') {
            const freidoras = await this.fixedAssetsService.obtenerFredioras(sucursal.id);
            if (freidoras.length === 0) {
              this.messageService.add({
                severity: 'warn',
                summary: 'Warning',
                detail: 'Se registró la visita pero no se encontraron freidoras en activos fijos',
                life: 7000,
              });
            } else {
              await Promise.all(
                freidoras.map((element) =>
                  servicio.create({
                    idSucursal: sucursal.id,
                    idUsuario: idAnalista,
                    fecha: this.fecha,
                    participantesChat,
                    idActivoFijo: element.id!,
                    descripcion: element.descripcion,
                    referencia: element.referencia,
                  })
                )
              );
            }
          } else if (idAreaUsuario !== '2') {
            const participantesChatAv = this.armarParticipantesChat(
              idAnalista,
              sucursal.id,
              [idAreaUsuario, '2']
            );

            await Promise.all([
              servicio.create({
                idSucursal: sucursal.id,
                idUsuario: idAnalista,
                fecha: this.fecha,
                participantesChat,
              }),
              this.registrarMantenimientoAudioVideo(sucursal, participantesChatAv),
            ]);
          }
        }
      }

      this.showMessage('success', 'Success', 'Guardado correctamente');
      this.sucursalesOrdenadas = [];
      this.sucursalesSeleccionadas = [];
      this.usuarioseleccionado = undefined;
      this.registroDeGuardia = undefined;
      this.registroDeVisita = undefined;
      this.indicacionesVisitas = [];
    } catch (error) {
      console.error('Error al guardar la visita:', error);
      this.showMessage('error', 'Error', 'Error al guardar');
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  async registrarMantenimientoAudioVideo(
    sucursal: Sucursal,
    participantesChat: ParticipanteChat[]
  ): Promise<void> {
    if (this.usuario.idArea == '1') {
      const dispDoc = await this.dispositivosSucursalesService.getOnceBySucursalId(sucursal.id);
      const tvs = this.dispositivosSucursalesService
        .obtenerPorTipo(dispDoc, 'tv')
        .map((tv) => ({ dispositivo: tv, evidenciaUrls: [] }));
      const bocinas = this.dispositivosSucursalesService
        .obtenerPorTipo(dispDoc, 'bocina')
        .map((b) => ({ dispositivo: b, evidenciaUrls: [] }));

      await this.maintenanceAvService.create({
        idSucursal: String(sucursal.id),
        idUsuario: this.usuarioseleccionado!.id,
        fecha: this.fecha,
        tvs,
        bocinas,
        participantesChat,
      });
    }
  }

  tieneMantenimientosActivos(idSucursal: string | number): boolean {
    const sucursal = this.sucursales.find((s) => String(s.id) === String(idSucursal));
    return (
      !!sucursal &&
      Array.isArray(sucursal.activoMantenimientos) &&
      sucursal.activoMantenimientos.includes(String(this.usuario.idArea))
    );
  }

  async registrarGuardia(): Promise<void> {
    const guardia: Guardia = {
      idUsuario: this.usuarioseleccionado!.id,
      idArea: this.usuarioseleccionado!.idArea,
      fecha: Timestamp.fromDate(this.fecha),
    };
    try {
      await this.guardiaService.create(guardia);
      this.showMessage('success', 'Success', 'Guardado correctamente');
    } catch {}
  }

  actualizarListasComentarios(): void {
    this.indicacionesVisitas = [];
    for (const item of this.sucursalesSeleccionadas) {
      if (item.id != '-999') {
        const comentario =
          this.registroDeVisita?.comentarios.find((x) => x.idSucursal == item.id)?.comentario ??
          '';
        this.indicacionesVisitas.push({ idSucursal: item.id, comentario });
      }
    }
  }

  obtenerNombreSucursal(idSucursal: string): string {
    return this.sucursales.find((x) => x.id == idSucursal)?.nombre ?? '';
  }

  async actualizar(): Promise<void> {
    if (!this.usuarioseleccionado) return;

    this.loading = true;
    try {
      if (this.registroDeGuardia !== undefined) {
        await this.documentService.deleteDocument('guardias', this.registroDeGuardia.id);
      }

      if (this.registroDeVisita !== undefined) {
        const fechaVisita = this.datesHelper.getDate(this.registroDeVisita.fecha);
        const servicio = this.mantenimientoFactory.getService(this.usuario.idArea);

        for (const sucursal of this.registroDeVisita.sucursalesProgramadas) {
          if (sucursal.id == '-999' || sucursal.id == '-998') continue;

          const [temp, tempAv] = await Promise.all([
            servicio.obtenerMantenimientoVisitaPorFechaArea(new Date(fechaVisita), sucursal.id),
            this.maintenanceAvService.obtenerMantenimientoVisitaPorFechaArea(
              new Date(fechaVisita),
              sucursal.id
            ),
          ]);

          await Promise.all([
            ...temp.map((el: any) => servicio.delete(el.id)),
            ...tempAv.map((el: any) => this.maintenanceAvService.delete(el.id)),
          ]);
        }

        await this.documentService.deleteDocument('visitas_programadas', this.registroDeVisita.id);
      }

      await this.guardarVisita();
    } catch (error) {
      console.error('Error al actualizar la visita:', error);
      this.showMessage('error', 'Error', 'Error al actualizar');
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  agregarActividad(texto: string): void {
    const actividad: any = { id: '-998', nombre: `ACTIVIDAD: ${texto}` };
    this.sucursalesSeleccionadas = [actividad, ...this.sucursalesSeleccionadas];
    this.actualizarListasComentarios();
  }
}
