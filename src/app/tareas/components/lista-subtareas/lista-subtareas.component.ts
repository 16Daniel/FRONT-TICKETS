import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AvatarModule } from 'ngx-avatars';
import { TooltipModule } from 'primeng/tooltip';
import { Subtarea, contarActividades, contarSubtareas } from '../../models/tarea.model';
import { Responsable } from '../../../usuarios/models/responsable.model';

export interface EventoSubtareaRapida {
  tipo: 'agregada' | 'completada' | 'reabierta' | 'eliminada';
  subtarea: Subtarea;
}

@Component({
  selector: 'app-lista-subtareas',
  standalone: true,
  imports: [CommonModule, FormsModule, AvatarModule, TooltipModule],
  templateUrl: './lista-subtareas.component.html',
  styleUrl: './lista-subtareas.component.scss',
})
export class ListaSubtareasComponent {
  @Input() subtareas: Subtarea[] = [];
  @Input() responsables: Responsable[] = [];

  @Output() subtareasChange = new EventEmitter<void>();
  @Output() accionSubtarea = new EventEmitter<EventoSubtareaRapida>();
  @Output() abrirSubtarea = new EventEmitter<Subtarea>();
  @Output() crearSubtareaDetalle = new EventEmitter<void>();

  nuevoTitulo: string = '';

  readonly estatusNombres: Record<string, string> = {
    '1': 'TO DO',
    '2': 'WORKING',
    '3': 'CHECK',
    '4': 'DONE',
  };

  get subtareasVisibles(): Subtarea[] {
    return (this.subtareas || []).filter((s) => !s.eliminado);
  }

  get resumen() {
    return contarSubtareas(this.subtareas);
  }

  get porcentajeTotal(): number {
    const { total, completadas } = this.resumen;
    return total > 0 ? Math.round((completadas / total) * 100) : 0;
  }

  agregarRapida(): void {
    const titulo = this.nuevoTitulo.trim();
    if (!titulo) return;

    const nueva = new Subtarea({
      titulo,
      orden: this.subtareas.length,
      fechaCreacion: new Date(),
    });
    this.subtareas.push(nueva);
    this.nuevoTitulo = '';
    this.subtareasChange.emit();
    this.accionSubtarea.emit({ tipo: 'agregada', subtarea: nueva });
  }

  toggleCompletada(st: Subtarea, event: MouseEvent): void {
    event.stopPropagation();
    st.terminado = !st.terminado;
    st.idEstatus = st.terminado ? '4' : '1';
    st.porcentaje = st.terminado ? 100 : 0;
    st.fechaFin = st.terminado ? new Date() : null;
    this.subtareasChange.emit();
    this.accionSubtarea.emit({
      tipo: st.terminado ? 'completada' : 'reabierta',
      subtarea: st,
    });
  }

  eliminarSubtarea(st: Subtarea, event: MouseEvent): void {
    event.stopPropagation();
    const idx = this.subtareas.indexOf(st);
    if (idx !== -1) {
      this.subtareas.splice(idx, 1);
      this.subtareasChange.emit();
      this.accionSubtarea.emit({ tipo: 'eliminada', subtarea: st });
    }
  }

  onAbrirSubtarea(st: Subtarea): void {
    this.abrirSubtarea.emit(st);
  }

  obtenerResponsables(st: Subtarea): Responsable[] {
    const ids = new Set<string>();
    if (st.idResponsable) ids.add(st.idResponsable);
    (st.idInvolucrados || []).forEach((id) => {
      if (id) ids.add(id);
    });
    if (!ids.size) return [];
    return Array.from(ids)
      .map((id) => this.responsables.find((r) => r.id === id))
      .filter((r): r is Responsable => !!r);
  }

  resumenActividades(st: Subtarea) {
    return contarActividades(st.actividades || []);
  }

  nombreEstatus(idEstatus: string): string {
    return this.estatusNombres[idEstatus] || 'TO DO';
  }
}
