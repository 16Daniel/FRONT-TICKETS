import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';
import { CuponesService } from '../../services/cupones.service';
import { BatchResponse } from '../../interfaces/batch-response.interface';
import { LoteInfo } from '../../models/lote-info.model';
import { AidaConfig } from '../../models/aida-config.model';
import { LoteReferenciaDialogComponent } from '../../dialogs/lote-referencia-dialog/lote-referencia-dialog.component';
import { AidaReferenciaDialogComponent } from '../../dialogs/aida-referencia-dialog/aida-referencia-dialog.component';

@Component({
  selector: 'app-cupones-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DropdownModule,
    TableModule,
    TooltipModule,
    ToastModule,
    PageHeaderComponent,
    LoteReferenciaDialogComponent,
    AidaReferenciaDialogComponent,
  ],
  providers: [MessageService],
  templateUrl: './cupones-page.component.html',
  styleUrls: ['./cupones-page.component.scss'],
})
export default class CuponesPageComponent implements OnInit {
  private cuponesService = inject(CuponesService);
  private cdr = inject(ChangeDetectorRef);
  private messageService = inject(MessageService);

  lotesHistorial: LoteInfo[] = [];
  lotesDropdown: any[] = [];

  loteSeleccionado: string = '';
  cantidad: number | null = null;

  isGenerating: boolean = false;
  resultado: BatchResponse | null = null;

  mostrarModalReferencia: boolean = false;
  loteAEditar: LoteInfo | null = null;

  aidaConfig: AidaConfig | null = null;
  mostrarModalAida: boolean = false;

  ngOnInit(): void {
    this.cargarHistorial();
    this.cargarAidaConfig();
  }

  get totalCuponesGenerados(): number {
    return this.lotesHistorial.reduce((acc, l) => acc + (l.cantidad_cupones_totales || 0), 0);
  }

  get totalCuponesUsados(): number {
    return this.lotesHistorial.reduce((acc, l) => acc + (l.cantidad_cupones_usados || 0), 0);
  }

  get totalCuponesDisponibles(): number {
    return Math.max(0, this.totalCuponesGenerados - this.totalCuponesUsados);
  }

  getPorcentajeUso(lote: LoteInfo): number {
    if (!lote.cantidad_cupones_totales) return 0;
    return (lote.cantidad_cupones_usados / lote.cantidad_cupones_totales) * 100;
  }

  abrirModalReferencia(lote: LoteInfo): void {
    this.loteAEditar = { ...lote };
    this.mostrarModalReferencia = true;
  }

  cerrarModalReferencia(event: boolean): void {
    this.mostrarModalReferencia = false;
    this.loteAEditar = null;
    if (event) {
      this.cargarHistorial();
    }
  }

  cargarAidaConfig(): void {
    this.cuponesService.getAidaConfig().subscribe({
      next: (data) => {
        this.aidaConfig = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al obtener configuración Aida', err);
      },
    });
  }

  accionAida(): void {
    this.mostrarModalAida = true;
  }

  cerrarModalAida(event: boolean): void {
    this.mostrarModalAida = false;
    if (event) {
      this.cargarAidaConfig();
    }
  }

  cargarHistorial(): void {
    this.cuponesService.getLotesInfo().subscribe({
      next: (data) => {
        this.lotesHistorial = data;
        this.lotesDropdown = data.map((l) => ({ label: l.lote, value: l.lote }));
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al obtener historial', err);
      },
    });
  }

  generar(): void {
    if (!this.loteSeleccionado || !this.cantidad || this.cantidad <= 0 || this.isGenerating) return;

    this.isGenerating = true;
    this.cuponesService.generateBatch({ lote: this.loteSeleccionado, cantidad: this.cantidad }).subscribe({
      next: (res) => {
        this.resultado = res;
        this.loteSeleccionado = '';
        this.cantidad = null;
        this.isGenerating = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Lote generado',
          detail: res.message || 'Lote de cupones generado exitosamente',
        });
        this.cargarHistorial();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error(err);
        this.isGenerating = false;
        this.cdr.detectChanges();

        SwalRw.alert({
          variant: 'critical',
          badge: 'Error',
          title: 'Error al generar',
          htmlMessage: err.error?.message || 'Ocurrió un error al intentar generar los cupones.',
          confirmButtonText: 'ENTENDIDO',
        });
      },
    });
  }
}
