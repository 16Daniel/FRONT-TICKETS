import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  Input,
  NgZone,
  OnChanges,
  SimpleChanges,
  type OnInit,
} from '@angular/core';
import { NgxChartsModule } from '@swimlane/ngx-charts';
import { PagoAdicional } from '../../interfaces/AdministracionCompra';

@Component({
  selector: 'app-grafica-pagos-adicionales',
  standalone: true,
  imports: [CommonModule, NgxChartsModule],
  templateUrl: './grafica-pagos-adicionales.component.html',
  styleUrl: './grafica-pagos-adicionales.component.scss',
})
export class GraficaPagosAdicionalesComponent implements OnInit, OnChanges, AfterViewInit {
  @Input() registros: PagoAdicional[] = [];
  public single: any[] = [];
  public single2: any[] = [];
  gradient: boolean = false;
  public colorScheme: any = {
    domain: [
      '#E91E63', '#9C27B0', '#673AB7', '#3F51B5', '#2196F3',
      '#03A9F4', '#00BCD4', '#009688', '#4CAF50', '#8BC34A',
      '#CDDC39', '#FFEB3B', '#FFC107', '#FF9800', '#FF5722',
      '#795548', '#9E9E9E', '#607D8B', '#F44336', '#E57373',
      '#BA68C8', '#9575CD', '#7986CB', '#64B5F6', '#4FC3F7',
      '#4DD0E1', '#4DB6AC', '#81C784', '#AED581', '#DCE775',
      '#FFF176', '#FFD54F', '#FFB74D', '#FF8A65', '#A1887F',
      '#90A4AE', '#FF5252', '#FF4081', '#E040FB', '#7C4DFF',
      '#536DFE', '#448AFF', '#40C4FF', '#18FFFF', '#64FFDA',
      '#69F0AE', '#B2FF59', '#EEFF41', '#FFFF00', '#FFD740'
    ]
  };

  private ultimaFirmaDatos: string = '';

  constructor(
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
  ) {}

  ngOnInit(): void {
    this.construirDatosGrafica();
  }

  ngOnChanges(_changes: SimpleChanges): void {
    this.construirDatosGrafica();
  }

  ngAfterViewInit(): void {
    this.ngZone.run(() => {
      this.cdr.detectChanges();
      setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
        this.cdr.detectChanges();
      }, 0);
    });
  }

  private construirDatosGrafica(): void {
    const lista = this.registros || [];
    const firma = `${lista.length}|${lista.map(r => `${r.id ?? ''}:${r.monto}:${r.status}`).join(',')}`;
    if (firma === this.ultimaFirmaDatos) {
      return;
    }
    this.ultimaFirmaDatos = firma;

    const nuevoSingle: { name: string; value: number }[] = [];
    const nuevoSingle2: { name: string; value: number }[] = [];

    const solicitantes = new Set(lista.map(x => x.solicitante));
    for (const item of solicitantes) {
      const total = lista
        .filter(x => x.solicitante == item && x.status != '0')
        .reduce((acc: number, reg: PagoAdicional) => acc + (Number(reg.monto) || 0), 0);
      if (total > 0) {
        nuevoSingle.push({ name: item, value: total });
      }
    }

    const beneficiarios = new Set(lista.map(x => x.beneficiario));
    for (const item of beneficiarios) {
      const total = lista
        .filter(x => x.beneficiario == item && x.status != '0')
        .reduce((acc: number, reg: PagoAdicional) => acc + (Number(reg.monto) || 0), 0);
      if (total > 0) {
        nuevoSingle2.push({ name: item, value: total });
      }
    }

    this.ngZone.run(() => {
      this.single = nuevoSingle;
      this.single2 = nuevoSingle2;
      this.cdr.detectChanges();
    });
  }
}
