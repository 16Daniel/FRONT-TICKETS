import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Timestamp } from '@angular/fire/firestore';
import { firstValueFrom, Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import pdfMake from 'pdfmake/build/pdfmake';
import * as pdfFonts from 'pdfmake/build/vfs_fonts';

import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ImageModule } from 'primeng/image';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmationService, MessageService } from 'primeng/api';

import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { DevolucionesService } from '../../services/devoluciones.service';
import { PlaneacionCatService } from '../../services/planeacion.service';
import { DevolucionAla } from '../../models/no-conformidad.model';
import { ProveedorPlaneacion } from '../../models/proveedor-planeacion.model';
import { CrearReporteNoConformidadDialogComponent } from '../../dialogs/crear-reporte-no-conformidad-dialog/crear-reporte-no-conformidad-dialog.component';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { environment } from '../../../../environments/environments';

// Extraer el VFS de las fuentes importadas
const vfsData = (pdfFonts as any).pdfMake ? (pdfFonts as any).pdfMake.vfs : (pdfFonts as any).vfs;

// Asignar vfs de forma segura sin romper la inmutabilidad de ES Modules
if (vfsData) {
  Object.assign(pdfMake, { vfs: vfsData });
}

interface EstatusVisualConfig {
  label: string;
  color: string;
  bg: string;
  border: string;
  icon: string;
}

const ESTATUS_CONFIG: Record<string, EstatusVisualConfig> = {
  'TO DO': {
    label: 'TO DO',
    color: '#EF4444',
    bg: '#FFF1F2',
    border: '#FECACA',
    icon: 'bx-time-five',
  },
  WORKING: {
    label: 'WORKING',
    color: '#F59E0B',
    bg: '#FFFBEB',
    border: '#FDE68A',
    icon: 'bx-loader-circle',
  },
  PAUSE: {
    label: 'PAUSE',
    color: '#0F62FE',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    icon: 'bx-pause-circle',
  },
  DONE: {
    label: 'DONE',
    color: '#10B981',
    bg: '#F0FDF4',
    border: '#A7F3D0',
    icon: 'bx-check-circle',
  },
};

@Component({
  selector: 'app-no-conformidad-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    ConfirmDialogModule,
    ToastModule,
    ImageModule,
    DropdownModule,
    CalendarModule,
    TooltipModule,
    PageHeaderComponent,
    CrearReporteNoConformidadDialogComponent,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './no-conformidad-page.component.html',
  styleUrl: './no-conformidad-page.component.scss',
})
export default class NoConformidadPageComponent implements OnInit, OnDestroy {
  private devolucionesService = inject(DevolucionesService);
  private confirmationService = inject(ConfirmationService);
  private planeacionService = inject(PlaneacionCatService);
  private messageService = inject(MessageService);

  public catproveedores: ProveedorPlaneacion[] = [];
  devoluciones: DevolucionAla[] = [];
  displayModal = false;
  selectedDevolucion: DevolucionAla | null = null;
  catStatus: string[] = ['TO DO', 'WORKING', 'PAUSE', 'DONE'];
  public sucursales: Sucursal[] = [];
  public sucursal: string = '';
  public sucursalfiltro: Sucursal | undefined;
  usuario: Usuario;
  fechaini: Date | undefined;
  fechafin: Date | undefined;
  public estatusfiltro: string = '';
  public filtroTexto: string = '';
  public loading: boolean = false;
  public modalCatalogoProvs: boolean = false;
  public urlApiPlaneacion: string = environment.planeacionApiConfig.url;

  private devolucionesSub?: Subscription;
  private proveedoresSub?: Subscription;
  private sucursalesSub?: Subscription;

  constructor(
    public cdr: ChangeDetectorRef,
    private branchesService: SucursalesService,
    private http: HttpClient
  ) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk') || '{}');
  }

  ngOnInit(): void {
    this.getProveedores();
    this.obtenerSucursales();
    this.cargarDevoluciones();
  }

  ngOnDestroy(): void {
    this.devolucionesSub?.unsubscribe();
    this.proveedoresSub?.unsubscribe();
    this.sucursalesSub?.unsubscribe();
  }

  cargarDevoluciones(): void {
    this.loading = true;
    this.devolucionesSub?.unsubscribe();
    this.devolucionesSub = this.devolucionesService.getDevoluciones().subscribe({
      next: (data) => {
        this.devoluciones = data || [];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error al cargar reportes de no conformidad:', error);
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No fue posible cargar los reportes de no conformidad',
        });
        this.cdr.detectChanges();
      },
    });
  }

  getProveedores(): void {
    this.proveedoresSub?.unsubscribe();
    this.proveedoresSub = this.planeacionService.getProveedoresPorModulo('TK').subscribe({
      next: (data) => {
        this.catproveedores = data || [];
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error al cargar proveedores de no conformidad:', error);
      },
    });
  }

  obtenerSucursales(): void {
    this.sucursalesSub?.unsubscribe();
    this.sucursalesSub = this.branchesService.get().subscribe({
      next: (data) => {
        this.sucursales = data || [];
        this.sucursal = this.usuario?.idSucursal || '';
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error al cargar sucursales:', error);
      },
    });
  }

  get devolucionesFiltradas(): DevolucionAla[] {
    const termino = this.filtroTexto.trim().toLowerCase();
    if (!termino) return this.devoluciones;

    return this.devoluciones.filter((dev) => {
      const sucursalNombre = this.getNombreSucursal(dev.sucursal).toLowerCase();
      const proveedorNombre = this.getNombreProveedor(dev.proveedor).toLowerCase();
      const lote = String(dev.lote || '').toLowerCase();
      const factura = String(dev.noFacturaRemision || '').toLowerCase();
      const estatus = String(dev.estatus || '').toLowerCase();
      return (
        sucursalNombre.includes(termino) ||
        proveedorNombre.includes(termino) ||
        lote.includes(termino) ||
        factura.includes(termino) ||
        estatus.includes(termino)
      );
    });
  }

  get totalPendientes(): number {
    return this.devolucionesFiltradas.filter((d) => d.estatus === 'TO DO').length;
  }

  get totalEnProceso(): number {
    return this.devolucionesFiltradas.filter(
      (d) => d.estatus === 'WORKING' || d.estatus === 'PAUSE'
    ).length;
  }

  get totalCompletados(): number {
    return this.devolucionesFiltradas.filter((d) => d.estatus === 'DONE').length;
  }

  get totalKgRechazados(): number {
    return this.devolucionesFiltradas.reduce(
      (acc, d) => acc + (Number(d.cantidadRechazadaKg) || 0),
      0
    );
  }

  get tieneFiltrosActivos(): boolean {
    return Boolean(
      this.fechaini ||
        this.fechafin ||
        this.sucursalfiltro ||
        this.estatusfiltro ||
        this.filtroTexto.trim()
    );
  }

  getEstatusConfig(estatus?: string): EstatusVisualConfig {
    return (
      ESTATUS_CONFIG[String(estatus || '').toUpperCase()] || {
        label: estatus || 'SIN ESTATUS',
        color: '#64748B',
        bg: '#F1F5F9',
        border: '#CBD5E1',
        icon: 'bx-help-circle',
      }
    );
  }

  openNew(): void {
    this.selectedDevolucion = null;
    this.displayModal = true;
  }

  editDevolucion(dev: DevolucionAla): void {
    this.selectedDevolucion = { ...dev };
    this.displayModal = true;
  }

  deleteDevolucion(dev: DevolucionAla): void {
    const proveedor = this.getNombreProveedor(dev.proveedor) || dev.proveedor || 'este proveedor';
    this.confirmationService.confirm({
      message: `¿Está seguro de eliminar el reporte de ${proveedor}${dev.lote ? ` (Lote ${dev.lote})` : ''}?`,
      header: 'Confirmar eliminación',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: async () => {
        try {
          await this.devolucionesService.deleteDevolucion(dev);
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: 'Registro eliminado correctamente',
          });
        } catch (error) {
          console.error('Error al eliminar reporte:', error);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'No se pudo eliminar el registro',
          });
        }
      },
    });
  }

  onSaveCompleted(): void {
    this.displayModal = false;
    this.filtrar();
    this.messageService.add({
      severity: 'success',
      summary: 'Éxito',
      detail: 'Guardado correctamente',
    });
  }

  getDate(fecha: Timestamp | Date | any): Date | null {
    if (!fecha) return null;
    if (typeof fecha.toDate === 'function') {
      return fecha.toDate();
    }
    const parsed = new Date(fecha);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  getNombreProveedor(cod: string | number): string {
    const codNum = Number(cod);
    const found = this.catproveedores.find((x) => Number(x.codproveedor) === codNum);
    return found ? found.nombre : '';
  }

  getNombreSucursal(id: string | number): string {
    const found = this.sucursales.find((x) => String(x.id) === String(id));
    return found ? found.nombre : '';
  }

  abrirModalCatProvs(): void {
    this.modalCatalogoProvs = true;
  }

  limpiarBusqueda(): void {
    this.filtroTexto = '';
  }

  limpiarFiltros(): void {
    this.fechaini = undefined;
    this.fechafin = undefined;
    this.sucursalfiltro = undefined;
    this.estatusfiltro = '';
    this.filtroTexto = '';
    this.cargarDevoluciones();
  }

  filtrar(): void {
    this.loading = true;
    this.devolucionesSub?.unsubscribe();
    this.devolucionesSub = this.devolucionesService
      .filtrarDevoluciones(
        this.fechaini,
        this.fechafin,
        this.sucursalfiltro?.id,
        this.estatusfiltro
      )
      .subscribe({
        next: (data) => {
          this.devoluciones = data || [];
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('Error al filtrar reportes de no conformidad:', error);
          this.loading = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'No fue posible aplicar los filtros',
          });
          this.cdr.detectChanges();
        },
      });
  }

  // =======================================================
  // MÉTODO PRINCIPAL PARA EXPORTAR EL MODELO A PDF
  // =======================================================
  async exportarPDF(dataDevolucion: DevolucionAla): Promise<void> {
    Swal.fire({
      target: document.body,
      allowOutsideClick: false,
      icon: 'info',
      text: 'Generando PDF, espere por favor...',
      didOpen: () => Swal.showLoading(),
      customClass: {
        container: 'swal-topmost',
      },
    });

    try {
      const fotosBase64 = await this.cargarFotosBase64(dataDevolucion.fotosUrl || []);

      const docDefinition: any = {
        pageSize: 'A4',
        pageMargins: [35, 30, 35, 35],
        content: [
          // BANNER DE INSTRUCCIONES
          {
            table: {
              widths: ['*'],
              body: [[
                {
                  fillColor: '#f3f8f3',
                  margin: [8, 8, 8, 8],
                  stack: [
                    {
                      text: `FORMATO DEVOLUCIÓN DE ALA DE POLLO A PROVEEDOR (${dataDevolucion.codigoFormato || 'FSUPR-0501'})`,
                      style: 'bannerTitle',
                    },
                    {
                      text: '1.- Este formato ha de ser llenado en su totalidad por el receptor de producto y/o quien hace el reclamo.',
                      style: 'bannerSub',
                    },
                    {
                      text: '2.- Se deberá enviar al correo del área de compras con el formato adjunto.',
                      style: 'bannerSub',
                    },
                  ],
                },
              ]],
            },
            layout: 'noBorders',
            margin: [0, 0, 0, 10],
          },

          // SUCURSAL
          {
            table: {
              widths: ['*'],
              body: [
                [{ text: 'SUCURSAL', style: 'fieldLabel' }],
                [{ text: this.getNombreSucursal(dataDevolucion.sucursal) || 'N/A', style: 'fieldValue' }],
              ],
            },
            layout: 'noBorders',
            margin: [0, 0, 0, 8],
          },

          // 1. INFORMACIÓN DEL PROVEEDOR
          { text: '1.- INFORMACIÓN DEL PROVEEDOR', style: 'sectionHeader' },
          {
            table: {
              widths: ['65%', '35%'],
              body: [
                [
                  { text: 'PROVEEDOR:', style: 'fieldLabel' },
                  { text: 'FECHA DEL REPORTE:', style: 'fieldLabel' },
                ],
                [
                  { text: this.getNombreProveedor(dataDevolucion.proveedor) || 'N/A', style: 'fieldValue' },
                  { text: this.formatTimestamp(dataDevolucion.fechaReporte), style: 'fieldValue' },
                ],
              ],
            },
            layout: 'noBorders',
            margin: [0, 0, 0, 8],
          },

          // 2. DESCRIPCIÓN
          { text: '2.- DESCRIPCIÓN', style: 'sectionHeader' },
          {
            table: {
              widths: ['33%', '33%', '34%'],
              body: [
                [
                  { text: 'LOTE:', style: 'fieldLabel' },
                  { text: 'FECHA DE ENTREGA:', style: 'fieldLabel' },
                  { text: 'No. DE FACTURA O REMISIÓN:', style: 'fieldLabel' },
                ],
                [
                  { text: dataDevolucion.lote || 'N/A', style: 'fieldValue' },
                  { text: this.formatTimestamp(dataDevolucion.fechaEntrega), style: 'fieldValue' },
                  { text: dataDevolucion.noFacturaRemision || 'N/A', style: 'fieldValue' },
                ],
              ],
            },
            layout: 'noBorders',
            margin: [0, 0, 0, 6],
          },
          {
            table: {
              widths: ['50%', '50%'],
              body: [
                [
                  { text: 'CANTIDAD ENTREGADA (KG):', style: 'fieldLabel' },
                  { text: 'CANTIDAD RECHAZADA (KG):', style: 'fieldLabel' },
                ],
                [
                  { text: `${dataDevolucion.cantidadEntregadaKg ?? 0} kg`, style: 'fieldValue' },
                  { text: `${dataDevolucion.cantidadRechazadaKg ?? 0} kg`, style: 'fieldValue' },
                ],
              ],
            },
            layout: 'noBorders',
            margin: [0, 0, 0, 10],
          },

          // MOTIVOS DE RECHAZO (ORGANOLÉPTICOS)
          {
            text: 'MOTIVO DE RECHAZO DE ACUERDO A LA TABLA DE CARACTERÍSTICAS ORGANOLÉPTICAS',
            style: 'sectionHeader',
          },
          {
            table: {
              widths: ['50%', '50%'],
              body: [
                [
                  { text: 'COLOR:', style: 'fieldLabel' },
                  { text: 'TEXTURA:', style: 'fieldLabel' },
                ],
                [
                  { text: dataDevolucion.motivosRechazo?.color || 'Sin observaciones', style: 'fieldBox' },
                  { text: dataDevolucion.motivosRechazo?.textura || 'Sin observaciones', style: 'fieldBox' },
                ],
                [
                  { text: 'CORTE:', style: 'fieldLabel' },
                  { text: 'OLOR:', style: 'fieldLabel' },
                ],
                [
                  { text: dataDevolucion.motivosRechazo?.corte || 'Sin observaciones', style: 'fieldBox' },
                  { text: dataDevolucion.motivosRechazo?.olor || 'Sin observaciones', style: 'fieldBox' },
                ],
              ],
            },
            layout: 'noBorders',
            margin: [0, 0, 0, 10],
          },

          // FOTOS
          { text: 'FOTOS (3 MÁXIMO)', style: 'sectionHeader' },
          this.renderFotos(fotosBase64),

          // SECCIÓN DE FIRMAS
          {
            margin: [0, 35, 0, 0],
            table: {
              widths: ['45%', '10%', '45%'],
              body: [
                [
                  { text: '', border: [false, false, false, true] },
                  { text: '' },
                  { text: '', border: [false, false, false, true] },
                ],
                [
                  {
                    text: 'Firma Receptor / Inspector',
                    alignment: 'center',
                    style: 'fieldLabel',
                    margin: [0, 4, 0, 0],
                  },
                  { text: '' },
                  {
                    text: 'Firma / Sello Proveedor',
                    alignment: 'center',
                    style: 'fieldLabel',
                    margin: [0, 4, 0, 0],
                  },
                ],
              ],
            },
            layout: 'noBorders',
          },
        ],

        // DEFINICIÓN DE ESTILOS
        styles: {
          bannerTitle: { fontSize: 10.5, bold: true, color: '#1b5e20', margin: [0, 0, 0, 2] },
          bannerSub: { fontSize: 8, color: '#424242' },
          sectionHeader: {
            fontSize: 8.5,
            bold: true,
            fillColor: '#cccccc',
            color: '#000000',
            padding: 4,
            margin: [0, 4, 0, 4],
          },
          fieldLabel: { fontSize: 8, bold: true, color: '#37474f', margin: [0, 2, 0, 1] },
          fieldValue: { fontSize: 9, color: '#1a237e', margin: [0, 0, 0, 4] },
          fieldBox: { fontSize: 8.5, color: '#212121', margin: [0, 1, 0, 6] },
        },
      };

      pdfMake.createPdf(docDefinition).download(`Devolucion_${dataDevolucion.lote || 'Reporte'}.pdf`);
    } catch (error) {
      console.error('Error al generar el PDF:', error);
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'No fue posible generar el documento PDF',
      });
    } finally {
      Swal.close();
    }
  }

  // =======================================================
  // FUNCIONES AUXILIARES
  // =======================================================

  private formatTimestamp(timestamp: any): string {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    if (isNaN(date.getTime())) return 'N/A';

    return date.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  private renderFotos(fotosBase64: string[]): any {
    if (!fotosBase64 || fotosBase64.length === 0) {
      return {
        text: 'No se incluyeron fotografías en este reporte.',
        style: 'fieldBox',
        margin: [0, 4, 0, 10],
      };
    }

    const columns = fotosBase64.slice(0, 3).map((base64) => ({
      image: base64,
      width: 140,
      alignment: 'center',
    }));

    return { columns, margin: [0, 6, 0, 10] };
  }

  private async cargarFotosBase64(urls: string[]): Promise<string[]> {
    if (!urls || urls.length === 0) return [];

    const apiUrl = this.urlApiPlaneacion + 'Media/image-to-base64';
    const headers = new HttpHeaders({
      Accept: 'application/json',
      'X-API-Key': environment.planeacionApiConfig.apiKey,
    });

    const promesas = urls.slice(0, 3).map(async (url) => {
      try {
        const res = await firstValueFrom(
          this.http.post<{ base64: string }>(apiUrl, { imageUrl: url }, { headers })
        );
        return res.base64;
      } catch (error) {
        console.warn('Error al convertir la imagen mediante la API backend:', error);
        return '';
      }
    });

    const resultados = await Promise.all(promesas);
    return resultados.filter((base64) => base64 !== '');
  }
}
