import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, Input, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { MessageService } from 'primeng/api';
import { CalendarModule } from 'primeng/calendar';
import { MultiSelectModule } from 'primeng/multiselect';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import * as XLSX from 'xlsx';

import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { ReporteRA } from '../../models/aceite.model';
import { AceiteService } from '../../services/aceite.service';

@Component({
  selector: 'app-reporte-aceite-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    CalendarModule,
    MultiSelectModule,
    TableModule,
    ToastModule,
    TooltipModule,
    PageHeaderComponent,
  ],
  providers: [MessageService],
  templateUrl: './reporte-aceite-page.component.html',
  styleUrl: './reporte-aceite-page.component.scss',
})
export default class ReporteAceitePageComponent implements OnInit, OnDestroy {
  @Input() sucursales: Sucursal[] = [];
  @Input() embedded: boolean = false;

  public fechaini: Date = new Date();
  public fechafin: Date = new Date();
  public sucursalesSel: Sucursal[] = [];
  public loading: boolean = false;
  public reporteConsultado: boolean = false;
  public dataReporte: ReporteRA[] = [];

  private branchesSub?: Subscription;
  private reporteSub?: Subscription;

  constructor(
    public aceiteService: AceiteService,
    public cdr: ChangeDetectorRef,
    private branchesService: SucursalesService,
    private messageService: MessageService
  ) {}

  ngOnInit(): void {
    if (!this.sucursales || this.sucursales.length === 0) {
      this.obtenerSucursales();
    }
  }

  ngOnDestroy(): void {
    this.branchesSub?.unsubscribe();
    this.reporteSub?.unsubscribe();
  }

  get totalEntregaCedis(): number {
    return this.dataReporte.reduce((acc, item) => acc + (Number(item.entregaCedis) || 0), 0);
  }

  get totalRecoleccion(): number {
    return this.dataReporte.reduce((acc, item) => acc + (Number(item.recoleccion) || 0), 0);
  }

  get totalRecoleccionConfirmada(): number {
    return this.dataReporte.reduce(
      (acc, item) => acc + (Number(item.recoleccionConfirmada) || 0),
      0
    );
  }

  showMessage(sev: string, summ: string, det: string): void {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  obtenerSucursales(): void {
    this.loading = true;
    this.branchesSub?.unsubscribe();
    this.branchesSub = this.branchesService.get().subscribe({
      next: (data) => {
        this.sucursales = (data || []).filter((x) => x.idFront && x.idFront > -1);
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error al obtener sucursales:', error);
        this.loading = false;
        this.showMessage('error', 'Error', 'No se pudieron cargar las sucursales');
        this.cdr.detectChanges();
      },
    });
  }

  buscarRegistros(): void {
    if (this.sucursalesSel.length === 0) {
      this.showMessage('warn', 'Atención', 'Selecciona al menos una sucursal para consultar');
      return;
    }

    this.loading = true;
    this.reporteConsultado = true;
    const ids = this.sucursalesSel
      .map((item) => item.idFront)
      .filter((id): id is number => id !== undefined && id !== null);
    const idf = JSON.stringify(ids);

    this.reporteSub?.unsubscribe();
    this.reporteSub = this.aceiteService
      .getReporteRecoleccionAceite(idf, this.fechaini, this.fechafin)
      .subscribe({
        next: (data) => {
          this.dataReporte = data || [];
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('Error al consultar reporte de recolección de aceite:', error);
          this.loading = false;
          this.showMessage('error', 'Error', 'No se pudo consultar el reporte');
          this.cdr.detectChanges();
        },
      });
  }

  obtenerNombreSucursal(idSucursal: number): string {
    const found = this.sucursales.find((x) => x.idFront == idSucursal);
    return found ? found.nombre : '';
  }

  exportarExcel(
    registros: ReporteRA[],
    filename: string = 'REPORTE_RECOLECCION_ACEITE.xlsx'
  ): void {
    const datosExportar = this.transformarDatos(registros);
    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(datosExportar);
    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Reporte Aceite');
    XLSX.writeFile(wb, filename);
  }

  private transformarDatos(registros: ReporteRA[]): Record<string, string | number>[] {
    return registros.map((item) => ({
      SUCURSAL: this.obtenerNombreSucursal(item.idf),
      'ENTREGA CEDIS': item.entregaCedis,
      'RECOLECCIÓN TOTAL': item.recoleccion,
      'RECOLECCIÓN CONFIRMADA POR CEDIS': item.recoleccionConfirmada,
    }));
  }
}
