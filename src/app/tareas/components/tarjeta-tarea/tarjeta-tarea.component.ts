import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { AvatarModule } from 'ngx-avatars';
import { TooltipModule } from 'primeng/tooltip';

import { contarActividades, contarSubtareas } from '../../models/tarea.model';
import {
  ElementoTablero,
  obtenerTodosParticipantesElemento,
} from '../../models/elemento-tablero.model';
import { Responsable } from '../../../usuarios/models/responsable.model';

@Component({
  selector: 'app-tarjeta-tarea',
  standalone: true,
  imports: [CommonModule, DragDropModule, AvatarModule, TooltipModule],
  templateUrl: './tarjeta-tarea.component.html',
  styleUrl: './tarjeta-tarea.component.scss',
})
export class TarjetaTareaComponent {
  @Input({ required: true }) elemento!: ElementoTablero;
  @Input() responsablesMap = new Map<string, Responsable>();
  @Input() tableroNombre: string = '';
  @Input() tableroColor: string = '#0F62FE';
  @Input() mostrarTablero: boolean = false;
  @Input() draggable: boolean = true;

  @Output() seleccionar = new EventEmitter<ElementoTablero>();
  @Output() archivar = new EventEmitter<ElementoTablero>();

  get esSubtarea(): boolean {
    return this.elemento?.tipo === 'SUBTAREA';
  }

  get responsablesAsignados(): Responsable[] {
    const ids = obtenerTodosParticipantesElemento(this.elemento || {});
    if (!ids.length) return [];
    return ids
      .map((id) => this.responsablesMap.get(id))
      .filter((r): r is Responsable => !!r);
  }

  get subtareasResumen(): { total: number; completadas: number } {
    if (this.esSubtarea) return { total: 0, completadas: 0 };
    return contarSubtareas(this.elemento?.tareaPadre?.subtareas || []);
  }

  get actividadesResumen(): { total: number; completadas: number } {
    const lista = this.esSubtarea
      ? this.elemento?.subtarea?.actividades || []
      : this.elemento?.tareaPadre?.actividades || [];
    return contarActividades(lista);
  }

  get eisenhowerInfo(): { code: string; label: string; cssClass: string } | null {
    switch (this.elemento?.idEisenhower) {
      case '1':
        return { code: 'C1', label: 'Urgente e Importante', cssClass: 'prio-c1' };
      case '2':
        return { code: 'C2', label: 'Importante (Planificar)', cssClass: 'prio-c2' };
      case '3':
        return { code: 'C3', label: 'Urgente (Delegar)', cssClass: 'prio-c3' };
      case '4':
        return { code: 'C4', label: 'Puede esperar', cssClass: 'prio-c4' };
      default:
        return null;
    }
  }

  get deadlineInfo(): { texto: string; estado: 'overdue' | 'soon' | 'ok' } | null {
    if (!this.elemento?.deathline) return null;
    const fin =
      this.elemento.deathline instanceof Date
        ? new Date(this.elemento.deathline)
        : new Date(this.elemento.deathline);
    if (isNaN(fin.getTime())) return null;

    fin.setHours(0, 0, 0, 0);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const diffDias = Math.round((fin.getTime() - hoy.getTime()) / 86400000);

    if (this.elemento.idEstatus === '4') {
      return { texto: this.formatearFechaCorta(fin), estado: 'ok' };
    }
    if (diffDias < 0) {
      return { texto: `Vencida (${Math.abs(diffDias)}d)`, estado: 'overdue' };
    }
    if (diffDias === 0) {
      return { texto: 'Hoy', estado: 'soon' };
    }
    if (diffDias <= 2) {
      return { texto: `En ${diffDias}d`, estado: 'soon' };
    }
    return { texto: this.formatearFechaCorta(fin), estado: 'ok' };
  }

  get progresoClase(): string {
    const p = this.elemento?.porcentaje ?? 0;
    if (p < 40) return 'fill-danger';
    if (p < 75) return 'fill-warning';
    return 'fill-success';
  }

  onCardClick(): void {
    this.seleccionar.emit(this.elemento);
  }

  onArchivarClick(event: MouseEvent): void {
    event.stopPropagation();
    this.archivar.emit(this.elemento);
  }

  private formatearFechaCorta(fecha: Date): string {
    return fecha.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short',
    });
  }
}
