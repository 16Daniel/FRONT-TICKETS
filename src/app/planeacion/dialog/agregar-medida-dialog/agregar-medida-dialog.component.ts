import { ChangeDetectorRef, Component, EventEmitter, Input, Optional, Output } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';

import { ITproducto } from '../../models/producto.model';
import { PlaneacionService } from '../../services/planeacion.service';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';

@Component({
  selector: 'app-agregar-medida-dialog',
  standalone: true,
  imports: [CommonModule, DialogModule, FormsModule],
  templateUrl: './agregar-medida-dialog.component.html',
  styleUrl: './agregar-medida-dialog.component.scss',
})
export class AgregarMedidaDialogComponent {
  @Input() visible: boolean = false;
  @Input() itemumedidaupdate: ITproducto | undefined;
  @Output() closeEvent = new EventEmitter<boolean>();
  @Output() actualizartabla = new EventEmitter<void>();

  guardando: boolean = false;

  constructor(
    public apiserv: PlaneacionService,
    public cdr: ChangeDetectorRef,
    @Optional() private messageService?: MessageService,
  ) {}

  onHide(): void {
    if (this.guardando) return;
    this.closeEvent.emit(false);
  }

  actualizarDiccionario(): void {
    if (this.itemumedidaupdate == undefined || this.guardando) return;

    this.guardando = true;
    this.cdr.detectChanges();

    const item = this.itemumedidaupdate;
    const formdata = new FormData();

    formdata.append('rfc', String(item.rfc ?? ''));
    formdata.append('numid', String(item.noIdentificacion ?? ''));
    formdata.append('uds', String(item.uds ?? ''));
    formdata.append('umedida', String(item.umedida ?? ''));
    formdata.append('puds', String(item.p_uds ?? ''));
    formdata.append('pumedida', String(item.p_umedida ?? ''));
    formdata.append('iuds', String(item.i_uds ?? ''));
    formdata.append('iumedida', String(item.i_umedida ?? ''));
    const strplaneacion = item.planeacion === true ? 'T' : 'F';
    formdata.append('planeacion', strplaneacion);

    SwalRw.loading({
      badge: 'Actualizando',
      title: 'Guardando cambios',
      text: 'Actualizando unidades de medida en el diccionario...',
    });

    this.apiserv.actualizarDiccionario(formdata).subscribe({
      next: () => {
        SwalRw.close();
        this.guardando = false;
        this.actualizartabla.emit();
        this.closeEvent.emit(false);

        if (this.messageService) {
          this.messageService.add({
            severity: 'success',
            summary: 'Correcto',
            detail: '¡Actualizado correctamente!',
          });
        } else {
          SwalRw.alert({
            variant: 'info',
            badge: 'Actualizado',
            badgeIcon: 'bx-check-circle',
            icon: 'bx-check-circle',
            title: 'Cambios guardados',
            htmlMessage: 'Las unidades de medida se actualizaron correctamente.',
            confirmButtonText: 'ENTENDIDO',
          });
        }
        this.cdr.detectChanges();
      },
      error: (error) => {
        SwalRw.close();
        this.guardando = false;
        console.error(error);

        if (this.messageService) {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'No se pudo actualizar el registro.',
          });
        } else {
          SwalRw.alert({
            variant: 'critical',
            badge: 'Error',
            title: 'No se pudo actualizar',
            htmlMessage: 'Ocurrió un error al intentar guardar los cambios. Intenta nuevamente.',
            confirmButtonText: 'CERRAR',
          });
        }
        this.cdr.detectChanges();
      },
    });
  }
}
