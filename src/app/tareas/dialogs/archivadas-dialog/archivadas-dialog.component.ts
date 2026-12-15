import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { AvatarModule } from 'ngx-avatars';
import { TooltipModule } from 'primeng/tooltip';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';

import { Tarea, contarSubtareas } from '../../models/tarea.model';
import { TareasService } from '../../services/tareas.service';
import { Responsable } from '../../../usuarios/models/responsable.model';

@Component({
  selector: 'app-archivadas-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, AvatarModule, TooltipModule],
  templateUrl: './archivadas-dialog.component.html',
  styleUrl: './archivadas-dialog.component.scss',
})
export class ArchivadasDialogComponent implements OnInit, OnDestroy {
  @Input() visible: boolean = false;
  @Input() idTablero: string = '';
  @Input() nombreTablero: string = '';
  @Input() responsablesMap = new Map<string, Responsable>();

  @Output() closeEvent = new EventEmitter<void>();
  @Output() tareaRestaurada = new EventEmitter<void>();

  private tareasService = inject(TareasService);
  private sub?: Subscription;

  archivadas: Tarea[] = [];
  textoBusqueda: string = '';
  cargando: boolean = true;

  get archivadasFiltradas(): Tarea[] {
    const q = this.textoBusqueda.trim().toLowerCase();
    if (!q) return this.archivadas;
    return this.archivadas.filter(
      (t) =>
        t.titulo?.toLowerCase().includes(q) ||
        t.categoria?.toLowerCase().includes(q)
    );
  }

  ngOnInit(): void {
    this.cargando = true;
    this.sub = this.tareasService.getArchivadasByTablero(this.idTablero).subscribe({
      next: (lista) => {
        this.archivadas = lista;
        this.cargando = false;
      },
      error: () => {
        this.cargando = false;
      },
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  onHide(): void {
    this.closeEvent.emit();
  }

  obtenerResponsables(t: Tarea): Responsable[] {
    const ids = new Set<string>();
    if (t.idResponsable) ids.add(t.idResponsable);
    (t.idInvolucrados || []).forEach((id) => {
      if (id) ids.add(id);
    });
    return Array.from(ids)
      .map((id) => this.responsablesMap.get(id))
      .filter((r): r is Responsable => !!r);
  }

  resumenSubtareas(t: Tarea) {
    return contarSubtareas(t.subtareas || []);
  }

  async restaurar(t: Tarea): Promise<void> {
    if (!t.id) return;
    const result = await Swal.fire({
      title: '¿Restaurar tarea?',
      text: `"${t.titulo}" volverá a la columna DONE del tablero.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, restaurar',
      cancelButtonText: 'Cancelar',
      customClass: { container: 'swal-topmost' },
    });

    if (!result.isConfirmed) return;

    await this.tareasService.desarchivar(t.id);
    this.tareaRestaurada.emit();
  }
}
