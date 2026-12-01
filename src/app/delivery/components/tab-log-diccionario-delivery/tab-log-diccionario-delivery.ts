import { ChangeDetectorRef, Component, type OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';

import { DiccionariodeliveryService } from '../../services/diccionariodelivery.service';
import { LogDiccionarioDelivery } from '../../models/log-diccionario-delivery.model';

@Component({
  selector: 'app-tab-log-diccionario-delivery',
  standalone: true,
  imports: [CommonModule, ToastModule, TableModule, DialogModule, TooltipModule],
  providers: [MessageService],
  templateUrl: './tab-log-diccionario-delivery.html',
  styleUrl: './tab-log-diccionario-delivery.scss',
})
export class TabLogDiccionarioDelivery implements OnInit {
  logs: LogDiccionarioDelivery[] = [];
  loading: boolean = true;

  displayJsonDialog: boolean = false;
  selectedJsonFormatted: string = '';
  selectedPedidoId: string = '';

  constructor(
    private diccionarioService: DiccionariodeliveryService,
    public cdr: ChangeDetectorRef,
    private messageService: MessageService,
  ) {}

  ngOnInit(): void {
    this.cargarLogs();
  }

  showMessage(sev: string, summ: string, det: string): void {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  cargarLogs(): void {
    this.loading = true;
    this.diccionarioService.getLogs().subscribe({
      next: (data) => {
        this.logs = data;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al obtener los logs', err);
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  updateLog(idl: number): void {
    this.loading = true;
    this.diccionarioService.updateLog(idl).subscribe({
      next: () => {
        this.showMessage('success', 'Correcto', 'Procesado correctamente');
        this.loading = false;
        this.cargarLogs();
      },
      error: (err) => {
        console.error('Error al actualizar el log', err);
        this.loading = false;
        this.showMessage('error', 'Error', 'No se pudo procesar el log');
      },
    });
  }

  verJson(log: LogDiccionarioDelivery): void {
    this.selectedPedidoId = log.idpedido || `ID Log: ${log.id}`;

    if (log.jsonpedido) {
      try {
        const parsed = JSON.parse(log.jsonpedido);
        this.selectedJsonFormatted = JSON.stringify(parsed, null, 2);
      } catch {
        this.selectedJsonFormatted = log.jsonpedido;
      }
    } else {
      this.selectedJsonFormatted = 'Sin información de JSON';
    }

    this.displayJsonDialog = true;
  }
}
