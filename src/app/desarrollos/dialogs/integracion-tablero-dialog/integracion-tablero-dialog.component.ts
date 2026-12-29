import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { MultiSelectModule } from 'primeng/multiselect';
import Swal from 'sweetalert2';
import { Tablero } from '../../../tareas/models/tablero.model';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-integracion-tablero-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, DropdownModule, MultiSelectModule],
  templateUrl: './integracion-tablero-dialog.component.html',
  styleUrl: './integracion-tablero-dialog.component.scss',
})
export class IntegracionTableroDialogComponent implements OnInit {
  @Input() visible = false;
  @Input() solicitud: SolicitudDesarrollo | null = null;
  @Input() proyectosCatalogo: ProyectoDesarrollo[] = [];
  @Input() tablerosDesarrollo: Tablero[] = [];
  @Input() responsables: Responsable[] = [];
  @Input() responsableActual: Responsable | null = null;

  @Output() closeEvent = new EventEmitter<void>();
  @Output() integrado = new EventEmitter<{ idProyectoDestino: string; idTableroDestino: string | null }>();

  private solicitudesService = inject(SolicitudesDesarrolloService);

  modoProyecto: 'EXISTENTE' | 'NUEVO' = 'EXISTENTE';
  idProyectoExistente: string | null = null;
  nombreNuevoProyecto = '';
  descripcionNuevoProyecto = '';

  modoTablero: 'CREAR_NUEVO' | 'EXISTENTE' | 'SIN_TABLERO' = 'CREAR_NUEVO';
  nombreTablero = '';
  idsResponsablesTablero: string[] = [];
  idTableroExistente: string | null = null;
  guardando = false;

  get textoSugerenciaSolicitante(): string {
    if (!this.solicitud) return '';
    if (this.solicitud.esProyectoNuevoPropuesto) {
      return 'Proyecto / plataforma nueva';
    }
    const proy = this.proyectosCatalogo.find((p) => p.id === this.solicitud?.idProyectoSugerido);
    return proy?.nombre || 'Proyecto existente';
  }

  get tablerosDesarrolloDisponibles(): Tablero[] {
    return this.tablerosDesarrollo.filter((t) => !t.archivado && !t.eliminado);
  }

  ngOnInit(): void {
    if (!this.solicitud) return;

    if (this.solicitud.idProyectoDestino) {
      this.modoProyecto = 'EXISTENTE';
      this.idProyectoExistente = this.solicitud.idProyectoDestino;
    } else if (this.solicitud.esProyectoNuevoPropuesto && !this.proyectosCatalogo.length) {
      this.modoProyecto = 'NUEVO';
      this.nombreNuevoProyecto = '';
    } else {
      this.modoProyecto = 'EXISTENTE';
      this.idProyectoExistente =
        this.solicitud.idProyectoSugerido || this.proyectosCatalogo[0]?.id || null;
      this.nombreNuevoProyecto = '';
    }

    this.nombreTablero = `${this.solicitud.folio} — ${this.solicitud.titulo}`;
    this.idsResponsablesTablero = this.responsableActual?.id ? [this.responsableActual.id] : [];

    if (this.solicitud.idTableroDestino) {
      this.modoTablero = 'EXISTENTE';
      this.idTableroExistente = this.solicitud.idTableroDestino;
    } else {
      this.modoTablero = 'CREAR_NUEVO';
    }
  }

  async guardar(): Promise<void> {
    if (!this.solicitud || this.guardando) return;

    if (this.modoProyecto === 'EXISTENTE' && !this.idProyectoExistente) {
      Swal.fire({
        icon: 'warning',
        title: 'Proyecto requerido',
        text: 'Selecciona un proyecto del catálogo o elige dar de alta uno nuevo.',
        customClass: { container: 'swal-topmost' },
      });
      return;
    }

    if (this.modoProyecto === 'NUEVO' && !this.nombreNuevoProyecto.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Nombre requerido',
        text: 'Escribe el nombre del nuevo proyecto para el catálogo.',
        customClass: { container: 'swal-topmost' },
      });
      return;
    }

    if (this.modoTablero === 'EXISTENTE' && !this.idTableroExistente) {
      Swal.fire({
        icon: 'warning',
        title: 'Tablero requerido',
        text: 'Selecciona el tablero existente al que deseas vincular la solicitud.',
        customClass: { container: 'swal-topmost' },
      });
      return;
    }

    this.guardando = true;
    try {
      const resultado = await this.solicitudesService.definirIntegracionYTablero(
        this.solicitud,
        {
          modoProyecto: this.modoProyecto,
          idProyectoExistente: this.idProyectoExistente,
          nuevoProyecto: {
            nombre: this.nombreNuevoProyecto,
            descripcion: this.descripcionNuevoProyecto,
          },
          modoTablero: this.modoTablero,
          idTableroExistente: this.idTableroExistente,
          nuevoTablero: {
            nombre: this.nombreTablero,
            idsResponsables: this.idsResponsablesTablero,
            visibleGlobal: true,
          },
        },
        this.responsableActual
      );

      this.integrado.emit(resultado);
      this.closeEvent.emit();
    } catch (error: any) {
      console.error('Error al integrar solicitud y tablero:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: error?.message || 'No se pudo completar la integración.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardando = false;
    }
  }
}
