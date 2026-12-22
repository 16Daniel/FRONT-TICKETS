import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CalendarModule } from 'primeng/calendar';
import { MultiSelectModule } from 'primeng/multiselect';
import { TableModule } from 'primeng/table';
import { InputSwitchModule } from 'primeng/inputswitch';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import * as XLSX from 'xlsx';

import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { Merma } from '../../models/merma.model';
import { PlaneacionService } from '../../services/planeacion.service';

@Component({
  selector: 'app-mermas-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    CalendarModule,
    MultiSelectModule,
    TableModule,
    InputSwitchModule,
    ToastModule,
    PageHeaderComponent,
  ],
  providers: [MessageService],
  templateUrl: './mermas-page.component.html',
  styleUrl: './mermas-page.component.scss',
})
export default class MermasPageComponent implements OnInit {
  public fechaini: Date = new Date();
  public fechafin: Date = new Date();
  public sucursales: Sucursal[] = [];
  public sucursalesSel: Sucursal[] = [];
  public mermas: Merma[] = [];

  public dataTabR: any[] = [];
  public dataTabD: any[] = [];
  public resumido: boolean = true;
  public usuario: Usuario;
  public readonly idRolRegional: string = '8';

  constructor(
    private branchesService: SucursalesService,
    private cdr: ChangeDetectorRef,
    private apiserv: PlaneacionService,
    private messageService: MessageService,
  ) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
  }

  get esRolRegional(): boolean {
    return String(this.usuario?.idRol ?? '').trim() === this.idRolRegional;
  }

  ngOnInit(): void {
    this.obtenerSucursales();
  }

  get totalMermaOperativa(): number {
    return this.dataTabR.reduce((acc, item) => acc + (Number(item.mermaoperativa) || 0), 0);
  }

  get totalMermaProveedor(): number {
    return this.dataTabR.reduce((acc, item) => acc + (Number(item.mermaproveedor) || 0), 0);
  }

  get totalMermaGeneral(): number {
    return this.totalMermaOperativa + this.totalMermaProveedor;
  }

  get porcentajeOperativa(): number {
    return this.totalMermaGeneral > 0
      ? (this.totalMermaOperativa / this.totalMermaGeneral) * 100
      : 0;
  }

  get porcentajeProveedor(): number {
    return this.totalMermaGeneral > 0
      ? (this.totalMermaProveedor / this.totalMermaGeneral) * 100
      : 0;
  }

  obtenerSucursales(): void {
    this.branchesService.get().subscribe({
      next: (data) => {
        this.sucursales = data.filter((x) => x.idFront);

        if (this.usuario.idRol == '2' && !this.esRolRegional) {
          const suc = this.sucursales.filter(
            (x) => String(x.id) == String(this.usuario.idSucursal)
          );
          if (suc.length > 0) {
            this.sucursalesSel.push(suc[0]);
          }
        }
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error(error);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron cargar las sucursales.',
        });
      },
    });
  }

  obtenerMermas(): void {
    if (this.sucursalesSel.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Atención',
        detail: 'Selecciona al menos una sucursal para consultar.',
      });
      return;
    }

    SwalRw.loading({
      badge: 'Consultando',
      title: 'Consultando mermas',
      text: 'Calculando mermas operativas y de proveedor...',
    });

    this.mermas = [];
    this.dataTabR = [];
    this.dataTabD = [];

    const sucursales: number[] = [];
    for (const suc of this.sucursalesSel) {
      sucursales.push(suc.idFront!);
    }

    const data = new FormData();
    data.append('fechaini', this.fechaini.toDateString());
    data.append('fechafin', this.fechafin.toDateString());
    data.append('jdataSuc', JSON.stringify(sucursales));

    this.apiserv.getMermas(data).subscribe({
      next: (res) => {
        this.mermas = res;

        for (const suc of this.sucursalesSel) {
          const datasuc = this.mermas.filter((x) => x.codSucursal == suc.idFront);

          // Resumido
          const totalDineroMO = datasuc
            .filter((x) => x.justificacion == 'MERMA OPERATIVA')
            .reduce((acum, item) => acum + item.unidades * item.precio, 0);
          const totalDineroMP = datasuc
            .filter((x) => x.justificacion == 'MERMA PROVEEDOR')
            .reduce((acum, item) => acum + item.unidades * item.precio, 0);

          const totalr = totalDineroMO + totalDineroMP;
          const pmor = totalr > 0 ? (totalDineroMO / totalr) * 100 : 0;
          const pmpr = totalr > 0 ? (totalDineroMP / totalr) * 100 : 0;

          this.dataTabR.push({
            sucursal: suc.nombre,
            mermaoperativa: totalDineroMO,
            pmo: pmor,
            mermaproveedor: totalDineroMP,
            pmp: pmpr,
          });

          // Detalles
          const articulos = this.getDistinctCodArticulo(datasuc);

          for (const codart of articulos) {
            const itemBase = datasuc.find((x) => x.codArticulo == codart);
            const precio = itemBase?.precio ?? 0;
            const nombreart = itemBase?.articulo ?? '';

            const tempMO = datasuc.filter(
              (x) => x.codArticulo == codart && x.justificacion == 'MERMA OPERATIVA'
            );
            const mermaoperativa =
              tempMO.length == 0
                ? 0
                : tempMO.reduce((acum, item) => acum + item.unidades, 0);

            const tempMP = datasuc.filter(
              (x) => x.codArticulo == codart && x.justificacion == 'MERMA PROVEEDOR'
            );
            const mermaproveedor =
              tempMP.length == 0
                ? 0
                : tempMP.reduce((acum, item) => acum + item.unidades, 0);

            const total = mermaoperativa + mermaproveedor;
            const pmo = total > 0 ? (mermaoperativa / total) * 100 : 0;
            const pmp = total > 0 ? (mermaproveedor / total) * 100 : 0;

            this.dataTabD.push({
              sucursal: suc.nombre,
              articulo: nombreart,
              mermaoperativa: mermaoperativa * precio,
              mermaproveedor: mermaproveedor * precio,
              pmo: pmo,
              pmp: pmp,
              precio: precio,
              umo: mermaoperativa,
              ump: mermaproveedor,
            });
          }
        }

        SwalRw.close();
        this.cdr.detectChanges();
      },
      error: (error) => {
        SwalRw.close();
        console.error(error);

        SwalRw.alert({
          variant: 'critical',
          badge: 'Error',
          title: 'Error al consultar',
          htmlMessage: 'Error al procesar la solicitud de mermas.',
          confirmButtonText: 'ENTENDIDO',
        });
      },
    });
  }

  getDistinctCodArticulo(mermas: Merma[]): number[] {
    return [...new Set(mermas.map((merma) => merma.codArticulo))];
  }

  exportToExcel(): void {
    let tabla = document.getElementById('tablaD');

    if (this.resumido) {
      tabla = document.getElementById('tablaR');
    }

    const ws = XLSX.utils.table_to_sheet(tabla);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Tabla HTML');
    XLSX.writeFile(wb, 'Mermas.xlsx');
  }
}
