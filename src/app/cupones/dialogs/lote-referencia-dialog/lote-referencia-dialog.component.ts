import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';

import { CuponesService } from '../../services/cupones.service';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';

@Component({
  selector: 'app-lote-referencia-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule],
  templateUrl: './lote-referencia-dialog.component.html',
  styleUrl: './lote-referencia-dialog.component.scss',
})
export class LoteReferenciaDialogComponent {
  @Input() mostrarModal: boolean = false;
  @Input() lote: any = null;
  @Output() closeEvent = new EventEmitter<boolean>();

  private cuponesService = inject(CuponesService);
  private cdr = inject(ChangeDetectorRef);
  private messageService = inject(MessageService, { optional: true });

  referencia: number | null = null;
  guardando: boolean = false;

  onHide(): void {
    if (this.guardando) return;
    this.closeEvent.emit(false);
    this.referencia = null;
  }

  enviar(form: NgForm): void {
    if (form.form.status == 'INVALID') {
      Object.values(form.controls).forEach((control) => {
        control.markAsTouched();
      });
      return;
    }

    if (this.lote && this.referencia !== null && !this.guardando) {
      this.guardando = true;
      this.cdr.detectChanges();

      this.cuponesService.updateLoteReferencia(this.lote.lote, this.referencia).subscribe({
        next: () => {
          this.guardando = false;
          this.referencia = null;
          if (this.messageService) {
            this.messageService.add({
              severity: 'success',
              summary: 'Correcto',
              detail: 'Referencia actualizada correctamente',
            });
          } else {
            SwalRw.alert({
              variant: 'info',
              badge: 'Actualizado',
              badgeIcon: 'bx-check-circle',
              icon: 'bx-check-circle',
              title: 'Referencia actualizada',
              htmlMessage: 'La referencia del lote se actualizó correctamente.',
              confirmButtonText: 'ENTENDIDO',
            });
          }
          this.closeEvent.emit(true);
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.guardando = false;
          console.error(err);
          SwalRw.alert({
            variant: 'critical',
            badge: 'Error',
            title: 'Error al actualizar',
            htmlMessage: err.error?.message || 'Ocurrió un error al actualizar la referencia.',
            confirmButtonText: 'CERRAR',
          });
          this.cdr.detectChanges();
        },
      });
    }
  }
}
