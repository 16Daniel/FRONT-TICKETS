import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AvatarModule } from 'ngx-avatars';
import { DropdownModule } from 'primeng/dropdown';
import { TooltipModule } from 'primeng/tooltip';
import { ActividadTarea, contarActividades, generateSubtareaGUID } from '../../models/tarea.model';
import { Responsable } from '../../../usuarios/models/responsable.model';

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

    this.actividades.push({
      id: generateSubtareaGUID(),
      titulo,
      terminado: false,
      idResponsable: null,
    });
    this.nuevaActividad = '';
    this.actividadesChange.emit();
  }

  toggle(act: ActividadTarea): void {
    act.terminado = !act.terminado;
    this.actividadesChange.emit();
  }

  onResponsableChange(act: ActividadTarea, idResponsable: string | null): void {
    act.idResponsable = idResponsable || null;
    this.actividadesChange.emit();
  }

  eliminar(index: number): void {
    this.actividades.splice(index, 1);
    this.actividadesChange.emit();
  }

  obtenerResponsable(id?: string | null): Responsable | undefined {
    if (!id) return undefined;
    return this.responsables.find((r) => r.id === id);
  }
}
