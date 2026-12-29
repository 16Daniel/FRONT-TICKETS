import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import Swal from 'sweetalert2';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { ProyectosDesarrolloService } from '../../services/proyectos-desarrollo.service';

@Component({
  selector: 'app-proyecto-desarrollo-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule],
  templateUrl: './proyecto-desarrollo-dialog.component.html',
  styleUrl: './proyecto-desarrollo-dialog.component.scss',
})
export class ProyectoDesarrolloDialogComponent implements OnInit {
  @Input() visible = false;
  @Input() proyectoEditar: ProyectoDesarrollo | null = null;
  @Output() closeEvent = new EventEmitter<void>();
  @Output() guardado = new EventEmitter<string>();

  private proyectosService = inject(ProyectosDesarrolloService);

  modelo: ProyectoDesarrollo = new ProyectoDesarrollo();
  guardando = false;

  readonly coloresPreset = [
    '#0F62FE',
    '#10B981',
    '#8A00DA',
    '#F59E0B',
    '#D3152A',
    '#0EA5E9',
    '#6366F1',
    '#1E293B',
  ];

  readonly iconosPreset = [
    'bx-code-block',
    'bx-laptop',
    'bx-mobile-alt',
    'bx-data',
    'bx-store-alt',
    'bx-cube',
    'bx-globe',
    'bx-cog',
  ];

  get esEdicion(): boolean {
    return Boolean(this.proyectoEditar?.id);
  }

  ngOnInit(): void {
    this.modelo = this.proyectoEditar
      ? new ProyectoDesarrollo({ ...this.proyectoEditar })
      : new ProyectoDesarrollo();
  }

  async guardar(form: NgForm): Promise<void> {
    if (form.invalid || this.guardando) return;
    this.guardando = true;
    try {
      if (this.esEdicion && this.modelo.id) {
        await this.proyectosService.update(this.modelo, this.modelo.id);
        this.guardado.emit(this.modelo.id);
      } else {
        const nuevoId = await this.proyectosService.create(this.modelo);
        this.guardado.emit(nuevoId);
      }
      this.closeEvent.emit();
    } catch (error) {
      console.error('Error al guardar proyecto del catálogo:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo guardar el proyecto.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardando = false;
    }
  }
}
