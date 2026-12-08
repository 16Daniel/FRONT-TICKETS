import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';

import { ProveedorPlaneacion } from '../../../devoluciones/models/proveedor-planeacion.model';
import { PlaneacionCatService } from '../../../devoluciones/services/planeacion.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-proveedores-cadena-suministro-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    DropdownModule,
    ButtonModule,
    ToastModule,
    ConfirmDialogModule,
    TooltipModule,
    PageHeaderComponent,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './proveedores-cadena-suministro-page.html',
  styleUrl: './proveedores-cadena-suministro-page.scss',
})
export default class ProveedoresCadenaSuministroPageComponent implements OnInit {
  readonly modulo: string = 'TK';

  // Lista de proveedores asociados al módulo (tabla)
  proveedores: ProveedorPlaneacion[] = [];

  // Proveedores seleccionados en la tabla
  selectedProveedores: ProveedorPlaneacion[] = [];

  // Lista completa de proveedores para el desplegable
  allProveedores: ProveedorPlaneacion[] = [];

  // Proveedor seleccionado en el desplegable
  selectedProveedorParaAgregar: ProveedorPlaneacion | null = null;

  // Filtro de búsqueda sobre la tabla de proveedores asociados
  filtroTexto: string = '';

  loading: boolean = false;
  loadingCatalogo: boolean = false;

  constructor(
    private service: PlaneacionCatService,
    private messageService: MessageService,
    private confirmationService: ConfirmationService,
    public cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.recargarDatos();
  }

  recargarDatos(): void {
    this.cargarTodosProveedores();
    this.cargarProveedoresDelModulo();
  }

  // Carga los proveedores asociados al módulo TK
  cargarProveedoresDelModulo(): void {
    this.loading = true;
    this.service.getProveedoresPorModulo(this.modulo).subscribe({
      next: (data) => {
        this.proveedores = Array.isArray(data) ? data : [];
        this.loading = false;
        this.limpiarSeleccion();
        this.actualizarListaDisponible();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron cargar los proveedores asociados.',
        });
        console.error(err);
        this.cdr.detectChanges();
      },
    });
  }

  // Carga todos los proveedores activos (para el dropdown)
  cargarTodosProveedores(): void {
    this.loadingCatalogo = true;
    this.service.getAllProveedores().subscribe({
      next: (data) => {
        this.allProveedores = Array.isArray(data) ? data : [];
        this.loadingCatalogo = false;
        this.actualizarListaDisponible();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loadingCatalogo = false;
        console.error('Error cargando todos los proveedores', err);
        this.cdr.detectChanges();
      },
    });
  }

  // Filtra la lista de todos los proveedores para mostrar solo los que NO están ya en la tabla
  get proveedoresDisponibles(): ProveedorPlaneacion[] {
    const idsEnModulo = new Set(this.proveedores.map((p) => p.codproveedor));
    return this.allProveedores.filter((p) => !idsEnModulo.has(p.codproveedor));
  }

  // Filtra los proveedores asociados en la tabla según el texto de búsqueda
  get proveedoresFiltrados(): ProveedorPlaneacion[] {
    const query = (this.filtroTexto || '').trim().toLowerCase();
    if (!query) {
      return this.proveedores;
    }

    return this.proveedores.filter(
      (p) =>
        String(p.codproveedor ?? '')
          .toLowerCase()
          .includes(query) ||
        (p.nombre || '').toLowerCase().includes(query) ||
        (p.rfc || '').toLowerCase().includes(query)
    );
  }

  // Actualiza la selección del dropdown después de cambios
  actualizarListaDisponible(): void {
    if (this.selectedProveedorParaAgregar) {
      const disponible = this.proveedoresDisponibles.some(
        (p) => p.codproveedor === this.selectedProveedorParaAgregar?.codproveedor
      );
      if (!disponible) {
        this.selectedProveedorParaAgregar = null;
      }
    }
  }

  // Agregar proveedor seleccionado del dropdown
  agregarProveedor(): void {
    if (!this.selectedProveedorParaAgregar) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Selecciona un proveedor para agregar.',
      });
      return;
    }

    const id = this.selectedProveedorParaAgregar.codproveedor;
    this.loading = true;
    this.service.agregarProveedores([id], this.modulo).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Proveedor agregado correctamente.',
        });
        this.selectedProveedorParaAgregar = null;
        this.cargarProveedoresDelModulo();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo agregar el proveedor.',
        });
        console.error(err);
        this.cdr.detectChanges();
      },
    });
  }

  // Confirmar eliminación de proveedores seleccionados
  confirmarEliminarSeleccionados(): void {
    if (!this.selectedProveedores || this.selectedProveedores.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Selecciona al menos un proveedor.',
      });
      return;
    }

    const cantidad = this.selectedProveedores.length;
    this.confirmationService.confirm({
      header: cantidad === 1 ? '¿Eliminar proveedor?' : '¿Eliminar proveedores seleccionados?',
      message:
        cantidad === 1
          ? `¿Está seguro que desea eliminar a "${this.selectedProveedores[0].nombre}" del catálogo de Cadena de Suministro?`
          : `¿Está seguro que desea eliminar los ${cantidad} proveedores seleccionados del catálogo de Cadena de Suministro?`,
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        const ids = this.selectedProveedores.map((p) => p.codproveedor);
        this.ejecutarEliminacion(
          ids,
          cantidad === 1 ? 'Proveedor eliminado correctamente.' : 'Proveedores eliminados correctamente.'
        );
      },
    });
  }

  // Confirmar eliminación de un solo proveedor desde la fila
  confirmarEliminarProveedor(proveedor: ProveedorPlaneacion): void {
    this.confirmationService.confirm({
      header: '¿Eliminar proveedor?',
      message: `¿Está seguro que desea eliminar a "${proveedor.nombre}" del catálogo de Cadena de Suministro?`,
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        this.ejecutarEliminacion([proveedor.codproveedor], 'Proveedor eliminado correctamente.');
      },
    });
  }

  private ejecutarEliminacion(ids: number[], mensajeExito: string): void {
    this.loading = true;
    this.service.borrarProveedores(ids, this.modulo).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: mensajeExito,
        });
        this.cargarProveedoresDelModulo();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron eliminar los proveedores.',
        });
        console.error(err);
        this.cdr.detectChanges();
      },
    });
  }

  limpiarFiltro(): void {
    this.filtroTexto = '';
  }

  limpiarSeleccion(): void {
    this.selectedProveedores = [];
  }
}
