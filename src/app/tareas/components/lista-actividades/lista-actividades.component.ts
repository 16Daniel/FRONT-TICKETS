import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AvatarModule } from 'ngx-avatars';
import { DropdownModule } from 'primeng/dropdown';
import { TooltipModule } from 'primeng/tooltip';
import { ActividadTarea, contarActividades, generateSubtareaGUID } from '../../models/tarea.model';
import { Responsable } from '../../../usuarios/models/responsable.model';

export interface EventoActividad {
  tipo: 'agregada' | 'completada' | 'reabierta' | 'responsable' | 'eliminada';
  actividad: ActividadTarea;
  nombreResponsable?: string;
}

@Component({
  selector: 'app-lista-actividades',
  standalone: true,
  imports: [CommonModule, FormsModule, AvatarModule, DropdownModule, TooltipModule],
  templateUrl: './lista-actividades.component.html',
  styleUrl: './lista-actividades.component.scss',
})
export class ListaActividadesComponent {
  @Input() actividades: ActividadTarea[] = [];
  @Input() responsables: Responsable[] = [];
  @Input() compacto: boolean = false;
  @Output() actividadesChange = new EventEmitter<void>();
  @Output() accionActividad = new EventEmitter<EventoActividad>();

  nuevaActividad: string = '';

  get resumen() {
    return contarActividades(this.actividades);
  }

  get porcentaje(): number {
    const { total, completadas } = this.resumen;
    return total > 0 ? Math.round((completadas / total) * 100) : 0;
  }

  agregar(): void {
    const titulo = this.nuevaActividad.trim();
    if (!titulo) return;

    const nueva: ActividadTarea = {
      id: generateSubtareaGUID(),
      titulo,
      terminado: false,
      idResponsable: null,
    };
    this.actividades.push(nueva);
    this.nuevaActividad = '';
    this.actividadesChange.emit();
    this.accionActividad.emit({ tipo: 'agregada', actividad: nueva });
  }

  toggle(act: ActividadTarea): void {
    act.terminado = !act.terminado;
    this.actividadesChange.emit();
    this.accionActividad.emit({
      tipo: act.terminado ? 'completada' : 'reabierta',
      actividad: act,
    });
  }

  onResponsableChange(act: ActividadTarea, idResponsable: string | null): void {
    act.idResponsable = idResponsable || null;
    const resp = this.obtenerResponsable(act.idResponsable);
    this.actividadesChange.emit();
    this.accionActividad.emit({
      tipo: 'responsable',
      actividad: act,
      nombreResponsable: resp?.nombre,
    });
  }

  eliminar(index: number): void {
    const eliminada = this.actividades[index];
    this.actividades.splice(index, 1);
    this.actividadesChange.emit();
    if (eliminada) {
      this.accionActividad.emit({ tipo: 'eliminada', actividad: eliminada });
    }
  }

  obtenerResponsable(id?: string | null): Responsable | undefined {
    if (!id) return undefined;
    return this.responsables.find((r) => r.id === id);
  }
}
