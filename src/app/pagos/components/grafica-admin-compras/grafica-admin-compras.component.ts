import { AfterViewInit, ChangeDetectorRef, Component, Input, NgZone, OnChanges, SimpleChanges, type OnInit } from '@angular/core';
import { NgxChartsModule } from '@swimlane/ngx-charts';

import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { AdministracionCompra } from '../../interfaces/AdministracionCompra';
import { Area } from '../../../areas/models/area.model';
import { Usuario } from '../../../usuarios/models/usuario.model';

@Component({
  selector: 'app-grafica-admin-compras',
  standalone: true,
  imports: [NgxChartsModule],
  templateUrl: './grafica-admin-compras.component.html',
  styleUrl: './grafica-admin-compras.component.scss',
})
export class GraficaAdminComprasComponent implements OnInit, OnChanges, AfterViewInit {
  @Input() sucursales: Sucursal[] = [];
  @Input() registros: AdministracionCompra[] = [];
  @Input() catAreas: Area[] = [];
  public readonly idAreaAdministracion: string = '13';
  public single: any[] = [];
  public gproveedor: any[] = [];
  // options
  gradient: boolean = false;
  showLegend: boolean = true;
  showLabels: boolean = true;
  isDoughnut: boolean = false;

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
  public usuario: Usuario;
  private ultimaFirmaDatos: string = '';

  constructor(
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
  ) { this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!); }

  get esAreaAdministracion(): boolean {
    return String(this.usuario?.idArea ?? '').trim() === this.idAreaAdministracion;
  }

  ngOnInit(): void {
    this.construirDatosGrafica();
  }

  ngOnChanges(_changes: SimpleChanges): void {
    this.construirDatosGrafica();
  }

  private construirDatosGrafica(): void {
    const registrosActivos = (this.registros || []).filter(x => x.statuscompra != '0');
    const firma = `${registrosActivos.length}|${registrosActivos.map(r => r.id ?? '').join(',')}|${(this.sucursales || []).length}|${(this.catAreas || []).length}`;
    if (firma === this.ultimaFirmaDatos) {
      return;
    }
    this.ultimaFirmaDatos = firma;

    const nuevoSingle: { name: string; value: number }[] = [];
    const nuevoProveedor: { name: string; value: number }[] = [];

    for (const idsuc of this.getDistinctSucursalIds(registrosActivos)) {
      let total = 0;
      for (const item of registrosActivos) {
        for (const art of item.articulos.filter(x => x.idsucursal == idsuc)) {
          total = total + (art.precio * art.uds);
        }
      }
      nuevoSingle.push({ name: this.obtenerNombreSucursal(idsuc), value: total });
    }

    for (const ida of this.getAreasDisitintas(registrosActivos)) {
      const data = registrosActivos.filter(x => x.idArea == ida);
      let total = 0;
      for (const item of data) {
        for (const art of item.articulos) {
          total = total + (art.precio * art.uds);
        }
      }

      const nombreArea = this.obtenerNombreArea(ida!);
      if (nombreArea !== '') {
        nuevoProveedor.push({ name: nombreArea, value: total });
      }
    }

    nuevoSingle.sort((a, b) => b.value - a.value);
    nuevoProveedor.sort((a, b) => b.value - a.value);

    this.ngZone.run(() => {
      this.single = nuevoSingle;
      this.gproveedor = nuevoProveedor;
      this.cdr.detectChanges();
    });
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

  getDistinctSucursalIds(registrosBase: AdministracionCompra[] = this.registros): string[] {
    const sucursalIds: string[] = [];

    registrosBase.forEach(registro => {
      registro.articulos.forEach(articulo => {
        if (articulo.idsucursal !== null) {
          sucursalIds.push(articulo.idsucursal);
        }
      });
    });
    return Array.from(new Set(sucursalIds));
  }

  getAreasDisitintas(registrosBase: AdministracionCompra[] = this.registros): (string | null)[] {
    const distinctIds = Array.from(
      new Set(
        registrosBase
          .filter(registro => registro.idArea !== null && registro.idArea !== undefined)
          .map(registro => registro.idArea)
      )
    );
    return distinctIds;
  }

  obtenerNombreSucursal(idSucursal: string): string {
    let nombre = "";
    let sucursal = this.sucursales.filter(x => x.id == idSucursal)[0];

    if (sucursal != undefined) { nombre = sucursal.nombre; }
    return nombre;
  }


  obtenerNombreArea(idArea: string): string {
    let nombre = "";
    let area = this.catAreas.filter(x => x.id == idArea)[0];

    if (area != undefined) { nombre = area.nombre; }
    return nombre;
  }

}
