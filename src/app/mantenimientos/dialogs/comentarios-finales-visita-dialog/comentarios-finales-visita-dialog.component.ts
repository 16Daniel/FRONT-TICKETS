import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccordionModule } from 'primeng/accordion';
import { DialogModule } from 'primeng/dialog';

@Component({
  selector: 'app-comentarios-finales-visita-dialog',
  standalone: true,
  imports: [CommonModule, DialogModule, FormsModule, AccordionModule],
  templateUrl: './comentarios-finales-visita-dialog.component.html',
  styleUrl: './comentarios-finales-visita-dialog.component.scss'
})
export class ComentariosFinalesVisitaDialogComponent {
  @Input() mantenimiento: any;
  @Input() mostrarModal: boolean = false;
  @Output() closeEvent = new EventEmitter<boolean>();

  onHide() {
    this.closeEvent.emit(); // Cerrar modal
  }
}
