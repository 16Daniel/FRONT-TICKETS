import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, Optional, Output, type OnInit } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { MessageService } from 'primeng/api';
import { forkJoin } from 'rxjs';

import { PreciosaycService } from '../../services/preciosayc.service';
import { PreciosAyc } from '../../models/precios-ayc.model';
import { colorPrecioayc } from '../../models/color-precio-ayc.model';
import { SucursalRegion } from '../../models/sucursal-region.model';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';

@Component({
  selector: 'app-modal-agregar-precio-ayc',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, DropdownModule],
  templateUrl: './agregar-precio-ayc-dialog.component.html',
  styleUrl: './agregar-precio-ayc-dialog.component.scss',
})
export class AgregarPrecioAycDialogComponent implements OnInit {
  @Input() visible: boolean = false;
  @Output() closeEvent = new EventEmitter<boolean>();
  @Output() actualizarData = new EventEmitter<void>();
  @Input() itemReg: PreciosAyc | undefined;

  public dataColores: colorPrecioayc[] = [];
  public sucursales: SucursalRegion[] = [];
  public sucursalesFiltro: SucursalRegion[] = [];
  public regiones: any[] = [];
  public forRegion: any;
  public formSucursal: SucursalRegion | undefined;
  public guardando: boolean = false;

  public formColorLunes: colorPrecioayc | undefined;
  public formColorMartes: colorPrecioayc | undefined;
  public formColorMiercoles: colorPrecioayc | undefined;
  public formColorJueves: colorPrecioayc | undefined;
  public formColorViernes: colorPrecioayc | undefined;
  public formColorSabado: colorPrecioayc | undefined;
  public formColorDomingo: colorPrecioayc | undefined;

  constructor(
    public preciosaycService: PreciosaycService,
    public cdr: ChangeDetectorRef,
    @Optional() private messageService?: MessageService,
  ) {}

  ngOnInit(): void {
    this.cargarCatalogos();
  }

  onHide = (): void => {
    if (this.guardando) return;
    this.closeEvent.emit(false);
  };

  cargarCatalogos(): void {
    SwalRw.loading({
      badge: 'Cargando',
      title: 'Cargando catálogos',
      text: 'Obteniendo regiones, sucursales y tarifas...',
    });

    forkJoin({
      sucursales: this.preciosaycService.getSucursalesRegion(),
      colores: this.preciosaycService.getColoresPreciosAYC(),
    }).subscribe({
      next: ({ sucursales, colores }) => {
        this.sucursales = sucursales;
        this.dataColores = colores;
        this.obtenerRegiones();
        SwalRw.close();
        this.cdr.detectChanges();
      },
      error: (error) => {
        SwalRw.close();
        console.error(error);
        this.notify('error', 'Error', 'Error al cargar catálogos de sucursales y precios.');
      },
    });
  }

  obtenerRegiones(): void {
    this.regiones = [];
    const nombresUnicos = [...new Set(this.sucursales.map((s) => s.region))];
    for (const item of nombresUnicos) {
      this.regiones.push({ name: item });
    }

    if (this.itemReg != undefined) {
      this.forRegion = this.regiones.find((x) => x.name == this.itemReg!.grupo);

      if (this.forRegion == undefined) {
        this.sucursalesFiltro = [];
      } else {
        const nombreRegion = this.forRegion.name;
        this.sucursalesFiltro = this.sucursales.filter((x) => x.region == nombreRegion);
      }

      this.formSucursal = this.sucursalesFiltro.find((x) => x.id == this.itemReg!.ids);
      this.formColorLunes = this.dataColores.find((x) => x.id == this.itemReg!.cLunes);
      this.formColorMartes = this.dataColores.find((x) => x.id == this.itemReg!.cMartes);
      this.formColorMiercoles = this.dataColores.find((x) => x.id == this.itemReg!.cMiercoles);
      this.formColorJueves = this.dataColores.find((x) => x.id == this.itemReg!.cJueves);
      this.formColorViernes = this.dataColores.find((x) => x.id == this.itemReg!.cViernes);
      this.formColorSabado = this.dataColores.find((x) => x.id == this.itemReg!.cSabado);
      this.formColorDomingo = this.dataColores.find((x) => x.id == this.itemReg!.cDomingo);
    }

    this.cdr.detectChanges();
  }

  cambiarRegion(): void {
    this.formSucursal = undefined;
    if (this.forRegion == undefined) {
      this.sucursalesFiltro = [];
    } else {
      const nombreRegion = this.forRegion.name;
      this.sucursalesFiltro = this.sucursales.filter((x) => x.region == nombreRegion);
    }
  }

  enviar(form: NgForm): void {
    if (form.invalid) {
      Object.values(form.controls).forEach((control) => {
        control.markAsTouched();
      });
      this.notify('error', 'Campos incompletos', 'Selecciona región, sucursal y el precio de cada día.');
      return;
    }

    if (this.guardando) return;
    this.itemReg == undefined ? this.guardar() : this.actualizar();
  }

  guardar(): void {
    this.guardando = true;
    const data: PreciosAyc = {
      ids: this.formSucursal!.id,
      cLunes: this.formColorLunes!.id!,
      cMartes: this.formColorMartes!.id!,
      cMiercoles: this.formColorMiercoles!.id!,
      cJueves: this.formColorJueves!.id!,
      cViernes: this.formColorViernes!.id!,
      cSabado: this.formColorSabado!.id!,
      cDomingo: this.formColorDomingo!.id!,
      grupo: this.forRegion.name,
    };

    this.preciosaycService.agregarPreciosAYC(data).subscribe({
      next: () => {
        this.guardando = false;
        this.notify('success', 'Correcto', 'Agregado correctamente');
        this.actualizarData.emit();
        this.closeEvent.emit(false);
      },
      error: (error) => {
        this.guardando = false;
        console.error(error);
        this.notify('error', 'Error', 'Error al procesar la solicitud');
        this.cdr.detectChanges();
      },
    });
  }

  actualizar(): void {
    this.guardando = true;
    const data: PreciosAyc = {
      id: this.itemReg!.id,
      ids: this.formSucursal!.id,
      cLunes: this.formColorLunes!.id!,
      cMartes: this.formColorMartes!.id!,
      cMiercoles: this.formColorMiercoles!.id!,
      cJueves: this.formColorJueves!.id!,
      cViernes: this.formColorViernes!.id!,
      cSabado: this.formColorSabado!.id!,
      cDomingo: this.formColorDomingo!.id!,
      grupo: this.forRegion.name,
    };

    this.preciosaycService.actualizarPreciosAYC(data).subscribe({
      next: () => {
        this.guardando = false;
        this.notify('success', 'Correcto', 'Actualizado correctamente');
        this.actualizarData.emit();
        this.closeEvent.emit(false);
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
