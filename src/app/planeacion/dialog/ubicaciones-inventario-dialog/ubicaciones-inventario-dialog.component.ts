import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Optional, Output, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import Swal from 'sweetalert2';

import { InventarioService } from '../../services/inventario.service';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';

@Component({
  selector: 'app-ubicaciones-inventario-dialog',
  standalone: true,
  imports: [CommonModule, DialogModule, FormsModule],
  templateUrl: './ubicaciones-inventario-dialog.component.html',
  styleUrl: './ubicaciones-inventario-dialog.component.scss',
})
export class UbicacionesInventarioDialogComponent implements OnInit {
  @Input() visible: boolean = false;
  @Output() closeEvent = new EventEmitter<boolean>();
  @Output() eventoDeGuardado = new EventEmitter<void>();
  @Input() descripcion: string = '';
  @Input() codarticulo: number | undefined;
  @Input() idfront: number | undefined;
  @Input() umedida: string = '';

  public total: number = 0;
  public ubicaciones: any[] = [];
  public userdata: any;
  public isGreen: boolean = false;
  public vista: number = 1;
  public vistaPorcentajes: boolean = false;
  public loading: boolean = false;
  public presentaciones: number[] = [];

  constructor(
    private invServ: InventarioService,
    @Optional() private messageService?: MessageService,
  ) {}

  ngOnInit(): void {
    this.obtenerPresentaciones();
    const nombreItem = 'rwtkInventarioUbicaciones' + this.idfront;
    const nombreItemV = 'rwtkInventarioUbicacionesV' + this.idfront + this.codarticulo;
    const jdata = localStorage.getItem(nombreItem);
    const vista = localStorage.getItem(nombreItemV);
    if (vista != null) {
      this.vistaPorcentajes = vista != '0';
    }
    if (jdata != null) {
      this.ubicaciones = JSON.parse(jdata).filter((x: any) => x.codArticulo == this.codarticulo);
      if (this.ubicaciones.length === 0) {
        this.addubicacion();
      }
      this.gettotal();
    } else {
      this.addubicacion();
    }
  }

  obtenerPresentaciones(): void {
    this.loading = true;
    this.invServ.obtenerPresentaciones(this.codarticulo!).subscribe({
      next: (data) => {
        this.presentaciones = data;
        this.loading = false;
      },
      error: (error) => {
        console.error(error);
        this.loading = false;
        SwalRw.alert({
          variant: 'critical',
          badge: 'Error',
          title: 'Error al cargar presentaciones',
          htmlMessage: 'No se pudieron obtener las presentaciones del artículo.',
        });
      },
    });
  }

  onHide(): void {
    this.closeEvent.emit(false);
  }

  addubicacion(): void {
    const index = this.ubicaciones.length + 1;
    this.ubicaciones.push({
      codArticulo: this.codarticulo,
      ubicacion: 'Ubicación ' + index,
      uds: 0,
      p1: 0,
      p2: 0,
      p3: 0,
      p4: 0,
      presentacion: '-1',
    });
  }

  borrar(index: number): void {
    if (index > -1) {
      this.ubicaciones.splice(index, 1);
    }
    this.gettotal();
  }

  gettotal(): void {
    this.total = 0;
    if (this.ubicaciones.length > 0) {
      for (const item of this.ubicaciones) {
        this.total += Number(item.uds) || 0;
      }
    }
  }

  calcularUbicacion(item: any): void {
    const presentacion: number = Number(item.presentacion) || 0;
    let uds = 0;
    uds += item.p1 * presentacion;
    uds += item.p2 * presentacion * 0.75;
    uds += item.p3 * presentacion * 0.5;
    uds += item.p4 * presentacion * 0.25;
    item.uds = uds;
    this.gettotal();
  }

  guardarcalculoinv(): void {
    this.isGreen = true;
    const nombreItem = 'rwtkInventarioUbicaciones' + this.idfront;
    let jdata = localStorage.getItem(nombreItem);
    if (jdata != null) {
      let ubicacionesActuales: any[] = JSON.parse(jdata);
      ubicacionesActuales = ubicacionesActuales.filter((x) => x.codArticulo != this.codarticulo);
      for (const itemUb of this.ubicaciones) {
        ubicacionesActuales.push(itemUb);
      }
      jdata = JSON.stringify(ubicacionesActuales);
    } else {
      jdata = JSON.stringify(this.ubicaciones);
    }
    localStorage.setItem(nombreItem, jdata);
    this.eventoDeGuardado.emit();

    if (this.messageService) {
      this.messageService.add({
        severity: 'success',
        summary: 'Conteo actualizado',
        detail: `${this.descripcion}: ${this.total} ${this.umedida}`,
      });
    } else {
      SwalRw.alert({
        variant: 'info',
        badge: 'Guardado',
        badgeIcon: 'bx-check-circle',
        icon: 'bx-check-circle',
        title: 'Guardado correctamente',
        htmlMessage: `El conteo del artículo <strong>${this.descripcion}</strong> se actualizó a <strong>${this.total} ${this.umedida}</strong>.`,
        confirmButtonText: 'ENTENDIDO',
      });
    }
    this.closeEvent.emit(false);
  }

  incrementarInv(item: any, pos: number): void {
    if (pos === 1) item.p1 += 1;
    if (pos === 2) item.p2 += 1;
    if (pos === 3) item.p3 += 1;
    if (pos === 4) item.p4 += 1;
    this.calcularUbicacion(item);
  }

  restarInv(item: any, pos: number): void {
    if (pos === 1 && item.p1 > 0) item.p1 -= 1;
    if (pos === 2 && item.p2 > 0) item.p2 -= 1;
    if (pos === 3 && item.p3 > 0) item.p3 -= 1;
    if (pos === 4 && item.p4 > 0) item.p4 -= 1;
    this.calcularUbicacion(item);
  }

  cambiarEstado(nuevoValor: boolean): void {
    Swal.fire({
      target: document.body,
      title: '¿Cambiar modo de captura?',
      text: 'Al cambiar de vista la información ingresada se reiniciará. ¿Deseas continuar?',
      icon: 'warning',
      showCancelButton: true,
      cancelButtonText: 'CANCELAR',
      confirmButtonText: 'SÍ, CONTINUAR',
      customClass: {
        container: 'swal-topmost',
      },
    }).then((result) => {
      const nombreItemV = 'rwtkInventarioUbicacionesV' + this.idfront + this.codarticulo;
      if (result.isConfirmed) {
        for (const item of this.ubicaciones) {
          item.uds = 0;
          item.p1 = 0;
          item.p2 = 0;
          item.p3 = 0;
          item.p4 = 0;
        }
        this.gettotal();
        localStorage.setItem(nombreItemV, this.vistaPorcentajes ? '1' : '0');
      } else {
        this.vistaPorcentajes = !nuevoValor;
        localStorage.setItem(nombreItemV, this.vistaPorcentajes ? '1' : '0');
      }
    });
  }
}
