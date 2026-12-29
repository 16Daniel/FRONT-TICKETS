import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { MultiSelectModule } from 'primeng/multiselect';
import { AvatarModule } from 'ngx-avatars';
import { TooltipModule } from 'primeng/tooltip';
import Swal from 'sweetalert2';

import { AmbitoTablero, Tablero } from '../../models/tablero.model';
import { TablerosService } from '../../services/tableros.service';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { ResponsablesService } from '../../../usuarios/services/responsables.service';

@Component({
  selector: 'app-tablero-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    MultiSelectModule,
    AvatarModule,
    TooltipModule,
  ],
  templateUrl: './tablero-dialog.component.html',
  styleUrl: './tablero-dialog.component.scss',
})
export class TableroDialogComponent implements OnInit {
  @Input() visible: boolean = false;
  @Input() tableroEditar: Tablero | null = null;
  @Input() responsables: Responsable[] = [];
  @Input() sucursalesMap = new Map<string, string>();
  @Input() responsableActual: Responsable | null = null;
  @Input() ambitoDefault: AmbitoTablero = 'GENERAL';
  @Input() idProyectoDesarrolloDefault: string | null = null;

  @Output() closeEvent = new EventEmitter<void>();
  @Output() guardado = new EventEmitter<{ accion: 'creado' | 'actualizado' | 'eliminado' | 'archivado'; id?: string }>();

  private tablerosService = inject(TablerosService);
  public responsablesService = inject(ResponsablesService);

  tablero: Tablero = new Tablero();
  guardando: boolean = false;

  readonly coloresPreset: string[] = [
    '#0F62FE',
    '#10B981',
    '#8A00DA',
    '#F59E0B',
    '#EF4444',
    '#0EA5E9',
    '#6366F1',
    '#1E1E24',
  ];

  readonly iconosPreset: string[] = [
    'bx-columns',
    'bx-briefcase',
    'bx-rocket',
    'bx-store-alt',
    'bx-cog',
    'bx-bullseye',
    'bx-layer',
    'bx-shield-quarter',
    'bx-line-chart',
    'bx-group',
  ];

  get esEdicion(): boolean {
    return Boolean(this.tableroEditar?.id);
  }

  get miembrosSeleccionados(): Responsable[] {
    if (!this.tablero.idsResponsables?.length) return [];
    return this.responsables.filter((r) => this.tablero.idsResponsables.includes(r.id!));
  }

  ngOnInit(): void {
    if (this.tableroEditar) {
      this.tablero = new Tablero({
        ...this.tableroEditar,
        idsResponsables: [...(this.tableroEditar.idsResponsables || [])],
      });
    } else {
      const idCreador = this.responsableActual?.id || '';
      this.tablero = new Tablero({
        color: '#0F62FE',
        icono: 'bx-columns',
        idResponsableCreador: idCreador,
        idsResponsables: idCreador ? [idCreador] : [],
        visibleGlobal: false,
        ambito: this.ambitoDefault,
        idProyectoDesarrollo: this.idProyectoDesarrolloDefault,
      });
    }
  }

  onHide(): void {
    this.closeEvent.emit();
  }

  obtenerSucursalResponsable(r: Responsable): string {
    return this.sucursalesMap.get(this.responsablesService.obtenerIdSucursal(r)) || '';
  }

  async enviar(form: NgForm): Promise<void> {
    if (form.invalid || this.guardando) {
      Object.values(form.controls).forEach((c) => c.markAsTouched());
      return;
    }

    this.guardando = true;
    try {
      // Asegurar que el creador siempre quede dentro de los miembros
      if (
        this.tablero.idResponsableCreador &&
        !this.tablero.idsResponsables.includes(this.tablero.idResponsableCreador)
      ) {
        this.tablero.idsResponsables = [
          this.tablero.idResponsableCreador,
          ...this.tablero.idsResponsables,
        ];
      }

      if (this.esEdicion && this.tablero.id) {
        await this.tablerosService.update(this.tablero, this.tablero.id);
        this.guardado.emit({ accion: 'actualizado', id: this.tablero.id });
      } else {
        const nuevoId = await this.tablerosService.create(this.tablero);
        this.guardado.emit({ accion: 'creado', id: nuevoId });
      }

      this.onHide();
    } catch (error) {
      console.error('Error al guardar tablero:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo guardar el tablero. Intenta nuevamente.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardando = false;
    }
  }

  async toggleArchivar(): Promise<void> {
    if (!this.tablero.id) return;
    const nuevoEstado = !this.tablero.archivado;
    const result = await Swal.fire({
      title: nuevoEstado ? '¿Archivar tablero?' : '¿Restaurar tablero?',
      text: nuevoEstado
        ? 'El tablero se ocultará de la lista activa pero conservará sus tareas.'
        : 'El tablero volverá a aparecer en la lista activa.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: nuevoEstado ? 'Sí, archivar' : 'Sí, restaurar',
      cancelButtonText: 'Cancelar',
      customClass: { container: 'swal-topmost' },
    });

    if (!result.isConfirmed) return;

    this.guardando = true;
    try {
      await this.tablerosService.archivar(this.tablero.id, nuevoEstado);
      this.guardado.emit({ accion: 'archivado', id: this.tablero.id });
      this.onHide();
    } finally {
      this.guardando = false;
    }
  }

  async eliminarTablero(): Promise<void> {
    if (!this.tablero.id) return;
    const result = await Swal.fire({
      title: '¿Eliminar tablero?',
      text: `Se marcará como eliminado el tablero "${this.tablero.nombre}".`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d3152a',
      customClass: { container: 'swal-topmost' },
    });

    if (!result.isConfirmed) return;

    this.guardando = true;
    try {
      await this.tablerosService.delete(this.tablero.id);
      this.guardado.emit({ accion: 'eliminado', id: this.tablero.id });
      this.onHide();
    } finally {
      this.guardando = false;
    }
  }
}
