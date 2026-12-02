import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { DropdownModule } from 'primeng/dropdown';
import { ConfirmationService, MessageService } from 'primeng/api';

import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';
import { PreciosaycService } from '../../services/preciosayc.service';
import { PreciosAyc } from '../../models/precios-ayc.model';
import { colorPrecioayc } from '../../models/color-precio-ayc.model';
import { AgregarPrecioAycDialogComponent } from '../../dialogs/agregar-precio-ayc-dialog/agregar-precio-ayc-dialog.component';
import { PreciosAycDialogComponent } from '../../dialogs/precios-ayc-dialog/precios-ayc-dialog.component';

@Component({
  selector: 'app-precios-ayc-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ToastModule,
    ConfirmDialogModule,
    TooltipModule,
    DropdownModule,
    PageHeaderComponent,
    AgregarPrecioAycDialogComponent,
    PreciosAycDialogComponent,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './precios-ayc-page.component.html',
  styleUrl: './precios-ayc-page.component.scss',
})
export default class PreciosAycPageComponent implements OnInit {
  modalAgregar: boolean = false;
  modalcolores: boolean = false;

  public preciosdata: PreciosAyc[] = [];
  public itemReg: PreciosAyc | undefined;
  public itemAEliminar: PreciosAyc | undefined;
  public dataColores: colorPrecioayc[] = [];

  public textoBusqueda: string = '';
  public regionFiltro: string | undefined;

  constructor(
    public preciosaycService: PreciosaycService,
    public cdr: ChangeDetectorRef,
    private confirmationService: ConfirmationService,
    private messageService: MessageService,
  ) {}

  ngOnInit(): void {
    this.obtenerColores();
    this.obtenerPrecios();
  }

  get regionesDisponibles(): { label: string; value: string }[] {
    const regiones = [...new Set(this.preciosdata.map((x) => x.grupo).filter(Boolean))];
    return regiones.map((r) => ({ label: r, value: r }));
  }

  get preciosFiltrados(): PreciosAyc[] {
    const texto = this.textoBusqueda.trim().toLowerCase();
    return this.preciosdata.filter((item) => {
      if (this.regionFiltro && item.grupo !== this.regionFiltro) {
        return false;
      }
      if (texto) {
        const suc = (item.nombreSuc ?? '').toLowerCase();
        const reg = (item.grupo ?? '').toLowerCase();
        return suc.includes(texto) || reg.includes(texto);
      }
      return true;
    });
  }

  obtenerColores(): void {
    this.preciosaycService.getColoresPreciosAYC().subscribe({
      next: (data) => {
        this.dataColores = data;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error(error);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al obtener catálogo de colores y precios.',
        });
      },
    });
  }

  abrirModalAgregar(): void {
    this.itemReg = undefined;
    this.modalAgregar = true;
  }

  abrirModalEditar(item: PreciosAyc): void {
    this.itemReg = { ...item };
    this.modalAgregar = true;
  }

  cerrarModalAgregar(): void {
    this.modalAgregar = false;
    this.itemReg = undefined;
  }

  abrirModalColores(): void {
    this.modalcolores = true;
  }

  obtenerPrecios(): void {
    SwalRw.loading({
      badge: 'Consultando',
      title: 'Cargando precios AYC',
      text: 'Obteniendo matriz de tarifas por sucursal...',
    });

    this.preciosaycService.getPreciosAYC().subscribe({
      next: (data) => {
        this.preciosdata = data;
        SwalRw.close();
        this.cdr.detectChanges();
      },
      error: (error) => {
        SwalRw.close();
        console.error(error);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al procesar la solicitud.',
        });
      },
    });
  }

  confirmarEliminar(item: PreciosAyc): void {
    this.itemAEliminar = item;
    this.confirmationService.confirm({
      key: 'confirmPrecioSucursalAyc',
      header: '¿Eliminar precios AYC?',
      message: '¿Está seguro que desea eliminar la configuración de precios AYC de esta sucursal?',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        this.eliminar(item.id!);
      },
      reject: () => {
        this.itemAEliminar = undefined;
      },
    });
  }

  eliminar(id: number): void {
    this.preciosaycService.eliminarPreciosAYC(id).subscribe({
      next: () => {
        this.itemAEliminar = undefined;
        this.messageService.add({
          severity: 'success',
          summary: 'Correcto',
          detail: 'Eliminado correctamente.',
        });
        this.obtenerPrecios();
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.itemAEliminar = undefined;
        console.error(error);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al procesar la solicitud.',
        });
      },
    });
  }

  obtenerColor(id: number): string {
    const found = this.dataColores.find((x) => x.id == id);
    return found ? found.color : '';
  }

  obtenerPrecio(id: number): string {
    const found = this.dataColores.find((x) => x.id == id);
    return found ? found.precio.toString() : '';
  }

  getTextColor(hexColor: string): string {
    if (!hexColor || !hexColor.startsWith('#')) {
      return '#000000';
    }
    const hex = hexColor.substring(1);
    let r = 0;
    let g = 0;
    let b = 0;

    if (hex.length === 3) {
      r = parseInt(hex[0] + hex[0], 16);
      g = parseInt(hex[1] + hex[1], 16);
      b = parseInt(hex[2] + hex[2], 16);
    } else if (hex.length === 6) {
      r = parseInt(hex.substring(0, 2), 16);
      g = parseInt(hex.substring(2, 4), 16);
      b = parseInt(hex.substring(4, 6), 16);
    } else {
      return '#000000';
    }

    const brightness = 0.299 * r + 0.587 * g + 0.114 * b;
    return brightness > 128 ? '#000000' : '#ffffff';
  }
}
