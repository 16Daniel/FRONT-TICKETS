import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { FileUpload, FileUploadModule } from 'primeng/fileupload';
import { ProgressBarModule } from 'primeng/progressbar';
import { ToastModule } from 'primeng/toast';
import { Timestamp } from '@angular/fire/firestore';
import Swal from 'sweetalert2';

import { Usuario } from '../../../usuarios/models/usuario.model';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { ShoppingService } from '../../services/shopping.service';
import { ParticipanteChat } from '../../../shared/interfaces/participante-chat.model';
import { PagoAdicional } from '../../interfaces/AdministracionCompra';

@Component({
  selector: 'app-agregar-pago-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, FileUploadModule, ToastModule, ProgressBarModule],
  providers: [MessageService],
  templateUrl: './agregar-pago-dialog.component.html',
  styleUrl: './agregar-pago-dialog.component.scss',
})
export class AgregarPagoDialogComponent {
  @ViewChild('fileUpload') fileUpload!: FileUpload;
  @Output() closeEvent = new EventEmitter<boolean>();
  @Input() visible: boolean = false;
  @Input() tipoPago: number = 1;
  public readonly idAreaAdministracion: string = '13';
  public formSolicitante: string = '';
  public formBeneficiario: string = '';
  public formMonto: number = 0;
  public formJustificacion: string = '';
  public nombretab = '';
  public usuario: Usuario;

  constructor(
    private shopServ: ShoppingService,
    private usuariosService: UsuariosService,
  ) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
    this.usuariosService.initListener();
  }

  ngOnInit(): void {
    if (this.tipoPago == 1) {
      this.nombretab = 'VIÁTICO';
    }

    if (this.tipoPago == 2) {
      this.nombretab = 'BONO';
    }

    if (this.tipoPago == 3) {
      this.nombretab = 'FONDEO DE TARJETA';
    }

    if (this.tipoPago == 4) {
      this.nombretab = 'GASOLINA';
    }
  }

  onHide() {
    this.closeEvent.emit(false);
  }

  async guardar() {
    Swal.showLoading();
    const idsParticipantes = new Set<string>([String(this.usuario.id)]);
    for (const u of this.usuariosService.usuarios) {
      if (!u.eliminado && u.id && String(u.idArea ?? '').trim() === this.idAreaAdministracion) {
        idsParticipantes.add(String(u.id));
      }
    }
    const participantesChatData: ParticipanteChat[] = Array.from(idsParticipantes).map(
      (idUsuario) => ({ idUsuario, ultimoComentarioLeido: 0 }),
    );
    const data: PagoAdicional = {
      solicitante: this.formSolicitante.toUpperCase(),
      beneficiario: this.formBeneficiario.toLocaleUpperCase(),
      monto: this.formMonto,
      justificacion: this.formJustificacion.toUpperCase(),
      documentos: '',
      status: '1',
      fecha: Timestamp.fromDate(new Date()),
      idUsuario: this.usuario.id,
      idArea: this.usuario.idArea,
      comentarios: [],
      solicitudCancelacion: false,
      participantesChat: participantesChatData,
      tipoPago: this.tipoPago,
      fechaPago: null,
    };

    try {
      await this.shopServ.AgregarPago(data);
      Swal.close();
      this.closeEvent.emit(false);
      this.visible = false;
      Swal.fire({
        title: 'Success!',
        text: 'Guardado correctamente!',
        icon: 'success',
      });
    } catch (error) {
      console.log(error);
    }
  }
}
