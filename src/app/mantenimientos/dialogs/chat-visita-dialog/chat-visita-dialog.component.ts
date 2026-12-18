import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { Subscription } from 'rxjs';

import { Usuario } from '../../../usuarios/models/usuario.model';
import { MantenimientoFactoryService } from '../../services/maintenance-factory.service';
import { DatesHelperService } from '../../../shared/helpers/dates-helper.service';
import { MensajesPendientesService } from '../../../shared/services/mensajes-pendientes.service';
import { MantenimientoSys } from '../../models/mantenimiento-sys.model';
import {
  TipoOrigenMensaje,
  obtenerTipoOrigenPorArea,
} from '../../../shared/interfaces/mensajes-pendientes.model';
import { actualizarLecturaParticipante } from '../../../shared/interfaces/participante-chat.model';

@Component({
  selector: 'app-chat-visita-dialog',
  standalone: true,
  imports: [FormsModule, CommonModule, DialogModule],
  templateUrl: './chat-visita-dialog.component.html',
  styleUrl: './chat-visita-dialog.component.scss',
})
export class ChatVisitaDialogComponent implements OnInit, OnDestroy {
  @Input() mostrarModal: boolean = false;
  @Input() idMnatenimiento?: string;
  @Input() idArea?: string;
  @Output() closeEvent = new EventEmitter<boolean>();
  @ViewChild('chatContainer') private chatContainer?: ElementRef<HTMLElement>;

  mantenimiento?: MantenimientoSys;
  userdata: Usuario;
  comentario: string = '';
  enviando: boolean = false;

  private mantenimientoSub?: Subscription;
  private tipoOrigen: TipoOrigenMensaje | null = null;
  private ultimoTotalComentarios: number = -1;

  constructor(
    private mantenimientoFactory: MantenimientoFactoryService,
    private messageService: MessageService,
    public datesHelper: DatesHelperService,
    private cdr: ChangeDetectorRef,
    private mensajesPendientesService: MensajesPendientesService
  ) {
    this.userdata = JSON.parse(localStorage.getItem('rwuserdatatk')!);
  }

  async ngOnInit(): Promise<void> {
    if (!this.idMnatenimiento || !this.idArea) {
      return;
    }

    this.tipoOrigen = obtenerTipoOrigenPorArea(this.idArea);

    if (this.tipoOrigen) {
      await this.mensajesPendientesService.marcarComoLeidos(
        this.idMnatenimiento,
        this.tipoOrigen,
        this.userdata.id
      );
    }

    const servicio = this.mantenimientoFactory.getService(this.idArea);

    this.mantenimientoSub = servicio.getById(this.idMnatenimiento).subscribe(
      async (mantenimiento) => {
        if (!mantenimiento) {
          this.mantenimiento = undefined;
          this.cdr.detectChanges();
          return;
        }

        const totalComentarios = mantenimiento.comentarios?.length ?? 0;
        const huboNuevosComentarios = totalComentarios !== this.ultimoTotalComentarios;
        const recibioMensajeExterno =
          this.ultimoTotalComentarios >= 0 &&
          totalComentarios > this.ultimoTotalComentarios &&
          mantenimiento.comentarios?.[totalComentarios - 1]?.idUsuario !== this.userdata.id;

        this.ultimoTotalComentarios = totalComentarios;
        this.mantenimiento = mantenimiento;
        this.cdr.detectChanges();

        if (huboNuevosComentarios) {
          this.programarScrollAlFinal();
        }

        try {
          await servicio.updateLastCommentRead(
            mantenimiento.id,
            this.userdata.id,
            totalComentarios,
            mantenimiento.participantesChat
          );

          if (recibioMensajeExterno && this.tipoOrigen) {
            await this.mensajesPendientesService.marcarComoLeidos(
              mantenimiento.id,
              this.tipoOrigen,
              this.userdata.id
            );
          }
        } catch (error) {
          console.error('Error al actualizar lectura del chat:', error);
        }
      }
    );
  }

  ngOnDestroy(): void {
    this.mantenimientoSub?.unsubscribe();
  }

  esmiId(id: string): boolean {
    return id === this.userdata?.id;
  }

  onHide = (): void => this.closeEvent.emit(false);

  async enviarComentarioChat(): Promise<void> {
    const texto = this.comentario.trim();
    if (!texto || !this.mantenimiento || !this.idArea || this.enviando) {
      return;
    }

    this.enviando = true;
    const idu = this.userdata.id;
    const nuevoComentario = {
      nombre: `${this.userdata.nombre} ${this.userdata.apellidoP}`.trim(),
      idUsuario: idu,
      comentario: texto,
      fecha: new Date(),
    };

    const comentariosActualizados = [...(this.mantenimiento.comentarios ?? []), nuevoComentario];
    const { participantes } = actualizarLecturaParticipante(
      this.mantenimiento.participantesChat,
      idu,
      comentariosActualizados.length,
      true
    );

    const mantenimientoActualizado: MantenimientoSys = {
      ...this.mantenimiento,
      comentarios: comentariosActualizados,
      participantesChat: participantes,
    };

    const servicio = this.mantenimientoFactory.getService(this.idArea);

    try {
      await servicio.update(mantenimientoActualizado.id, mantenimientoActualizado);

      this.mantenimiento = mantenimientoActualizado;
      this.ultimoTotalComentarios = comentariosActualizados.length;
      this.comentario = '';
      this.showMessage('success', 'Success', 'Enviado correctamente');
      this.cdr.detectChanges();
      this.programarScrollAlFinal();

      const origen = this.tipoOrigen ?? obtenerTipoOrigenPorArea(this.idArea);
      if (origen) {
        await this.mensajesPendientesService.crearMensajesPendientes(
          origen,
          mantenimientoActualizado.id,
          {
            idUsuario: idu,
            nombre: nuevoComentario.nombre,
            comentario: nuevoComentario.comentario,
          },
          participantes
        );
      }
    } catch (error) {
      console.error('Error al actualizar los comentarios:', error);
      this.showMessage('error', 'Error', 'No se pudo enviar el mensaje');
    } finally {
      this.enviando = false;
    }
  }

  showMessage(sev: string, summ: string, det: string): void {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  private programarScrollAlFinal(): void {
    setTimeout(() => {
      const el = this.chatContainer?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }, 0);
  }
}
