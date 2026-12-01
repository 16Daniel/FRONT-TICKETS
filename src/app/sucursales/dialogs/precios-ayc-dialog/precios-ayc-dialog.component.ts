import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, Optional, Output, type OnInit } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

import { PreciosaycService } from '../../services/preciosayc.service';
import { colorPrecioayc } from '../../models/color-precio-ayc.model';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';

@Component({
  selector: 'app-precios-ayc-dialog',
  standalone: true,
  imports: [CommonModule, DialogModule, FormsModule, ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './precios-ayc-dialog.component.html',
  styleUrl: './precios-ayc-dialog.component.scss',
})
export class PreciosAycDialogComponent implements OnInit {
  @Input() visible: boolean = false;
  @Output() closeEvent = new EventEmitter<boolean>();
  @Output() actualizarData = new EventEmitter<void>();

  public dataColores: colorPrecioayc[] = [];
  public formcolor: string = '#d3152a';
  public formprecio: number = 0;
  public idItem: number | undefined;
  public guardando: boolean = false;
  public itemAEliminar: colorPrecioayc | undefined;

  constructor(
    public preciosaycService: PreciosaycService,
    public cdr: ChangeDetectorRef,
    private confirmationService: ConfirmationService,
    @Optional() private messageService?: MessageService,
  ) {}

  ngOnInit(): void {
    this.obtenerColores();
  }

  onHide = (): void => {
    if (this.guardando) return;
    this.closeEvent.emit(false);
  };

  obtenerColores(): void {
    this.preciosaycService.getColoresPreciosAYC().subscribe({
      next: (data) => {
        this.dataColores = data;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error(error);
        this.notify('error', 'Error', 'Error al procesar la solicitud');
      },
    });
  }

  agregar(): void {
    if (this.guardando) return;
    if (this.formprecio == null || this.formprecio < 0) {
      this.notify('warn', 'Atención', 'Ingresa un precio válido.');
      return;
    }

    this.guardando = true;
    const color = this.formcolor || '#000000';

    this.preciosaycService.agregarcolorPrecioAYC(color, this.formprecio).subscribe({
      next: () => {
        this.guardando = false;
        this.notify('success', 'Correcto', 'Agregado correctamente');
        this.formcolor = '#d3152a';
        this.formprecio = 0;
        this.obtenerColores();
        this.actualizarData.emit();
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.guardando = false;
        console.error(error);
        this.notify('error', 'Error', 'Error al procesar la solicitud');
        this.cdr.detectChanges();
      },
    });
  }

  confirmarEliminar(item: colorPrecioayc): void {
    this.itemAEliminar = item;
    this.confirmationService.confirm({
      key: 'confirmColorAyc',
      header: '¿Eliminar tarifa?',
      message: '¿Está seguro que desea eliminar esta tarifa de color y precio?',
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
    this.preciosaycService.eliminarColorePrecioAYC(id).subscribe({
      next: () => {
        this.itemAEliminar = undefined;
        this.notify('success', 'Correcto', 'Eliminado correctamente');
        this.formcolor = '#d3152a';
        this.formprecio = 0;
        this.idItem = undefined;
        this.obtenerColores();
        this.actualizarData.emit();
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.itemAEliminar = undefined;
        console.error(error);
        this.notify('error', 'Error', 'Error al procesar la solicitud');
      },
    });
  }

  editar(item: colorPrecioayc): void {
    this.idItem = item.id!;
    this.formcolor = item.color;
    this.formprecio = item.precio;
  }

  cancelarEditar(): void {
    this.formcolor = '#d3152a';
    this.formprecio = 0;
    this.idItem = undefined;
  }

  actualizar(): void {
    if (this.guardando || this.idItem == undefined) return;
    if (this.formprecio == null || this.formprecio < 0) {
      this.notify('warn', 'Atención', 'Ingresa un precio válido.');
      return;
    }

    this.guardando = true;
    const color = this.formcolor || '#000000';

    this.preciosaycService.actualizarcolorPrecioAYC(this.idItem, color, this.formprecio).subscribe({
      next: () => {
        this.guardando = false;
        this.notify('success', 'Correcto', 'Actualizado correctamente');
        this.formcolor = '#d3152a';
        this.formprecio = 0;
        this.idItem = undefined;
        this.obtenerColores();
        this.actualizarData.emit();
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.guardando = false;
        console.error(error);
        this.notify('error', 'Error', 'Error al procesar la solicitud');
        this.cdr.detectChanges();
      },
    });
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

  private notify(severity: 'success' | 'error' | 'warn', summary: string, detail: string): void {
    if (this.messageService) {
      this.messageService.add({ severity, summary, detail });
    } else {
      SwalRw.alert({
        variant: severity === 'error' ? 'critical' : 'info',
        badge: summary,
        title: summary,
        htmlMessage: detail,
      });
    }
  }
}
