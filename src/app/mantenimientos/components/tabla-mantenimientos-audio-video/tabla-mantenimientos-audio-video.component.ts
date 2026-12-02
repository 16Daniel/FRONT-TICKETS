import { ChangeDetectorRef, Component, EventEmitter, Input, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import Swal from 'sweetalert2';

import { ComentariosFinalesVisitaDialogComponent } from '../../dialogs/comentarios-finales-visita-dialog/comentarios-finales-visita-dialog.component';
import { ModalVisorVariasImagenesComponent } from '../../../shared/dialogs/modal-visor-varias-imagenes/modal-visor-varias-imagenes.component';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { DatesHelperService } from '../../../shared/helpers/dates-helper.service';
import { MantenimientosSistemasService } from '../../services/mantenimientos-sistemas.service';
import { MantenimientoFactoryService } from '../../services/maintenance-factory.service';
import { MantenimientoAudioVideo } from '../../models/mantenimiento-audio-video.model';
import { ChatVisitaAvDialogComponent } from '../../dialogs/chat-visita-av-dialog/chat-visita-av-dialog.component';
import { EvidenciaSysAv, VisorImagenesVisitaAvDialogComponent } from '../../dialogs/visor-imagenes-visita-av-dialog/visor-imagenes-visita-av-dialog.component';
import { SubirImagenesVisitaAvDialog2Component } from '../../dialogs/subir-imagenes-visita-av-dialog-2/subir-imagenes-visita-av-dialog-2.component';
import { SubirImagenesVisitaAvDialogComponent } from '../../dialogs/subir-imagenes-visita-av-dialog/subir-imagenes-visita-av-dialog.component';
import { MaintenanceAvService } from '../../services/maintenance-av.service';

@Component({
  selector: 'tabla-mantenimientos-audio-video',
  styleUrl: './tabla-mantenimientos-audio-video.component.scss',
  standalone: true,
  imports: [
    TableModule,
    TooltipModule,
    CommonModule,
    ComentariosFinalesVisitaDialogComponent,
    ModalVisorVariasImagenesComponent,
    ChatVisitaAvDialogComponent,
    SubirImagenesVisitaAvDialogComponent,
    SubirImagenesVisitaAvDialog2Component,
    VisorImagenesVisitaAvDialogComponent
  ],
  templateUrl: './tabla-mantenimientos-audio-video.component.html',
})
export class TablaMantenimientosAudioVideoComponent {
  @Input() mantenimientos: MantenimientoAudioVideo[] = [];
  @Input() usuariosHelp: Usuario[] = [];
  @Input() idSucursal?: string;
  @Input() mostrarChat: boolean = false;
  @Output() clickEvent = new EventEmitter<MantenimientoAudioVideo>();

  mantenimientoSeleccionado: MantenimientoAudioVideo | undefined;
  mostrarModalComentarios: boolean = false;
  mostrarModalChat: boolean = false;
  mostrarModalSubirImagen: boolean = false;
  mostrarModalSubirImagen2: boolean = false;
  mostrarModalVisorImagen: boolean = false;
  mostrarModalVisorImagenAV: boolean = false;
  tituloEvidencia: string | undefined;
  urlImagen: string | undefined;
  usuario: Usuario;
  tituloVisor: string | undefined;
  imagenes: string[] = [];
  imagenesPorDispositivo: string[][] = [];
  evidencias: EvidenciaSysAv[] = [];

  constructor(
    public dateHelpder: DatesHelperService,
    private cdr: ChangeDetectorRef,
    public mantenimientosAvService: MaintenanceAvService,
    private mantenimientoFactory: MantenimientoFactoryService,
    private datesHelper: DatesHelperService
  ) { this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!); }

  obtenerMantenimientos(idsSucursales: string[]) {
    const servicio = this.mantenimientoFactory.getService(this.usuario.idArea);

    servicio
      .getUltimosMantenimientos(idsSucursales)
      .subscribe((result: any) => {
        let data = result.filter((element: any) => element.length > 0);
        this.mantenimientos = [];
        for (let itemdata of data) {
          for (let item of itemdata) {
            this.mantenimientos.push(item);
          }
        }

        this.mantenimientos = this.mantenimientos.map(x => {
          x.fecha = this.datesHelper.getDate(x.fecha);
          return x;
        });

        this.cdr.detectChanges();
      });
  }

  obtenerNombreResponsable(idUsuario: string): string {
    let nombre = '';

    let temp = this.usuariosHelp.filter((x) => x.id == idUsuario);
    if (temp.length > 0) {
      nombre = temp[0].nombre + ' ' + temp[0].apellidoP;
    }
    return nombre;
  }

  abrirModalImagen(mantenimiento: any, campo: string) {
    this.mantenimientoSeleccionado = mantenimiento;
    this.tituloEvidencia = campo;
    const cantidad = this.obtenerCantidadEvidencias(mantenimiento, campo);

    if (this.usuario?.idRol === '4') {
      Swal.fire({
        title: `EVIDENCIA: ${campo}`,
        text: cantidad > 0 ? `Hay ${cantidad} foto(s) de evidencia.` : 'No hay fotos registradas aún.',
        showDenyButton: true,
        showCancelButton: true,
        confirmButtonText: 'VER IMÁGENES',
        denyButtonText: 'SUBIR IMAGEN',
        cancelButtonText: 'CANCELAR',
        confirmButtonColor: '#d3152a',
        denyButtonColor: '#0f172a',
      }).then((result) => {
        if (result.isConfirmed) {
          if (cantidad === 0) {
            Swal.fire({
              icon: 'info',
              title: 'Sin imágenes',
              text: `No hay evidencias fotográficas registradas en ${campo}.`,
              confirmButtonColor: '#d3152a',
            });
            return;
          }
          this.abrirModalVisorImagen(mantenimiento, campo);
          this.cdr.detectChanges();
        } else if (result.isDenied) {
          if (this.tituloEvidencia === 'PANTALLAS' || this.tituloEvidencia === 'BOCINAS') {
            this.mostrarModalSubirImagen2 = true;
          } else {
            this.mostrarModalSubirImagen = true;
          }
          this.cdr.detectChanges();
        }
      });
    } else {
      if (cantidad === 0) {
        Swal.fire({
          icon: 'info',
          title: 'Sin imágenes',
          text: `No hay evidencias fotográficas registradas en ${campo}.`,
          confirmButtonColor: '#d3152a',
        });
        return;
      }
      this.abrirModalVisorImagen(mantenimiento, campo);
    }
  }

  obtenerCantidadEvidencias(mantenimiento: MantenimientoAudioVideo, campo: string): number {
    if (!mantenimiento) return 0;
    switch (campo) {
      case 'PANTALLAS':
        return (mantenimiento.tvs || []).reduce((acc, tv) => acc + (tv.evidenciaUrls?.length || 0), 0);
      case 'VIDEO':
        return mantenimiento.mantenimientoSenalVideoEvidenciaUrls?.length || 0;
      case 'NIVELES':
        return mantenimiento.mantenimientoNivelesEvidenciaUrls?.length || 0;
      case 'BOCINAS':
        return (mantenimiento.bocinas || []).reduce((acc, b) => acc + (b.evidenciaUrls?.length || 0), 0);
      case 'AUDIO':
        return mantenimiento.mantenimientoTransmisionAudioEvidenciaUrls?.length || 0;
      case 'CABLEADO':
        return mantenimiento.mantenimientoOrdenamientoCableadoEvidenciaUrls?.length || 0;
      default:
        return 0;
    }
  }

  obtenerTooltipEvidencia(cantidad: number): string {
    if (cantidad === 1) {
      return '1 foto de evidencia adjunta • Clic para ver';
    } else if (cantidad > 1) {
      return `${cantidad} fotos de evidencia adjuntas • Clic para ver`;
    }
    return this.usuario?.idRol === '4'
      ? 'Sin fotos de evidencia • Clic para subir'
      : 'Sin fotos de evidencia adjuntas';
  }

  abrirModalVisorImagen(mantenimiento: MantenimientoAudioVideo, campo: string) {

    this.imagenes = [];
    this.imagenesPorDispositivo = [];
    this.evidencias = [];

    this.tituloVisor = campo;

    switch (campo) {

      case 'PANTALLAS':

        this.evidencias = mantenimiento.tvs || [];
        this.imagenesPorDispositivo =
          mantenimiento.tvs?.map(tv => tv.evidenciaUrls || []) || [];

        this.mostrarModalVisorImagenAV = true;

        break;

      case 'VIDEO':

        this.imagenes = mantenimiento.mantenimientoSenalVideoEvidenciaUrls || [];
        this.mostrarModalVisorImagen = true;

        break;

      case 'NIVELES':

        this.imagenes = mantenimiento.mantenimientoNivelesEvidenciaUrls || [];
        this.mostrarModalVisorImagen = true;

        break;

      case 'BOCINAS':

        this.evidencias = mantenimiento.bocinas || [];
        this.imagenesPorDispositivo =
          mantenimiento.bocinas?.map(b => b.evidenciaUrls || []) || [];

        this.mostrarModalVisorImagenAV = true;

        break;

      case 'AUDIO':

        this.imagenes = mantenimiento.mantenimientoTransmisionAudioEvidenciaUrls || [];
        this.mostrarModalVisorImagen = true;

        break;

      case 'CABLEADO':

        this.imagenes = mantenimiento.mantenimientoOrdenamientoCableadoEvidenciaUrls || [];
        this.mostrarModalVisorImagen = true;

        break;


    }

    this.cdr.detectChanges();
  }

  abrirModalDetalle(mantenimiento: any) {
    this.mantenimientoSeleccionado = mantenimiento;
    this.mostrarModalComentarios = true;
  }

  onClickChat(mantenimiento: any) {
    this.mantenimientoSeleccionado = mantenimiento;
    this.mostrarModalChat = true;
  }

  verificarChatNoLeido(mantenimiento: MantenimientoAudioVideo) {
    if (!mantenimiento.participantesChat)
      mantenimiento.participantesChat = [];

    if (!mantenimiento.comentarios)
      mantenimiento.comentarios = [];

    const participantes = mantenimiento.participantesChat.sort(
      (a, b) => b.ultimoComentarioLeido - a.ultimoComentarioLeido
    );
    const participante = participantes.find(
      (p) => p.idUsuario === this.usuario.id
    );

    if (participante) {
      const ultimoComentarioLeido = this.mostrarModalChat
        ? mantenimiento.comentarios.length
        : participante.ultimoComentarioLeido;
      const comentarios = mantenimiento.comentarios;

      // Si el último comentario leído es menor que la longitud actual de los comentarios
      return comentarios.length > ultimoComentarioLeido;
    }

    return false;
  }

  onEliminarImagen(event: any) {
    this.actualizarImagenesPorTitulo(event.titulo, event.url, event.dispositivoIndex)
  }

  async actualizarImagenesPorTitulo(titulo: string, url: string, dispositivoIndex?: number) {

    if (!this.mantenimientoSeleccionado) return;

    switch (titulo) {

      case 'PANTALLAS':

        if (this.mantenimientoSeleccionado.tvs && dispositivoIndex !== undefined) {

          this.mantenimientoSeleccionado.tvs[dispositivoIndex].evidenciaUrls =
            (this.mantenimientoSeleccionado.tvs[dispositivoIndex].evidenciaUrls || [])
              .filter(u => u !== url);

        }

        break;

      case 'VIDEO':

        this.mantenimientoSeleccionado.mantenimientoSenalVideoEvidenciaUrls =
          (this.mantenimientoSeleccionado.mantenimientoSenalVideoEvidenciaUrls || [])
            .filter(u => u !== url);

        break;

      case 'NIVELES':

        this.mantenimientoSeleccionado.mantenimientoNivelesEvidenciaUrls =
          (this.mantenimientoSeleccionado.mantenimientoNivelesEvidenciaUrls || [])
            .filter(u => u !== url);

        break;

      case 'BOCINAS':

        if (this.mantenimientoSeleccionado.bocinas && dispositivoIndex !== undefined) {

          this.mantenimientoSeleccionado.bocinas[dispositivoIndex].evidenciaUrls =
            (this.mantenimientoSeleccionado.bocinas[dispositivoIndex].evidenciaUrls || [])
              .filter(u => u !== url);

        }

        break;

      case 'AUDIO':

        this.mantenimientoSeleccionado.mantenimientoTransmisionAudioEvidenciaUrls =
          (this.mantenimientoSeleccionado.mantenimientoTransmisionAudioEvidenciaUrls || [])
            .filter(u => u !== url);

        break;

      case 'CABLEADO':

        this.mantenimientoSeleccionado.mantenimientoOrdenamientoCableadoEvidenciaUrls =
          (this.mantenimientoSeleccionado.mantenimientoOrdenamientoCableadoEvidenciaUrls || [])
            .filter(u => u !== url);

        break;


    }

    await this.mantenimientosAvService.update(
      this.mantenimientoSeleccionado.id,
      this.mantenimientoSeleccionado
    );
  }
}
