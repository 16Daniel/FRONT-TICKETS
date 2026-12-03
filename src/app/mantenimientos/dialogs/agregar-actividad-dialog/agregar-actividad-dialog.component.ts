import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';

@Component({
  selector: 'app-agregar-actividad-dialog',
  standalone: true,
  imports: [CommonModule, DialogModule, FormsModule],
  templateUrl: './agregar-actividad-dialog.component.html',
  styleUrl: './agregar-actividad-dialog.component.scss'
})
export class AgregarActividadDialogComponent {
  @Input() mostrarModal: boolean = false;
  @Output() closeEvent = new EventEmitter<boolean>();
  @Output() activityEvent = new EventEmitter<string>();

  actividad: string = '';

  onHide() {
    this.closeEvent.emit(); // Cerrar modal
  }

  enviar(form: NgForm) {
    if (form.form.status == 'INVALID') {
      Object.values(form.controls).forEach((control) => {
        control.markAsTouched();
      });

      return;
    }


    this.activityEvent.emit(this.actividad);
  }
}
