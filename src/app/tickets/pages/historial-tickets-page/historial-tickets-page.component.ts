import {
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { MessageService } from 'primeng/api';
import { CalendarModule } from 'primeng/calendar';
import { MultiSelectModule } from 'primeng/multiselect';
import { DropdownModule } from 'primeng/dropdown';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import * as XLSX from 'xlsx';

import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { DetalleTicketDialogComponent } from '../../dialogs/detalle-ticket-dialog/detalle-ticket-dialog.component';
import { RequesterTicketsListComponent } from '../../components/requester-tickets-list/requester-tickets-list.component';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { Categoria } from '../../models/categoria.model';
import { Subcategoria } from '../../interfaces/subcategoria.interface';
import { Area } from '../../../areas/models/area.model';
import { Ticket } from '../../models/ticket.model';
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { EstatusTicket } from '../../models/estatus-ticket.model';
import { TicketsService } from '../../services/tickets.service';
import { CategoriasService } from '../../services/categorias.service';
import { AreasService } from '../../../areas/services/areas.service';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { EstatusTicketService } from '../../services/estatus-ticket.service';
import { PlaneacionCatService } from '../../../devoluciones/services/planeacion.service';
import { ProveedorPlaneacion } from '../../../devoluciones/models/proveedor-planeacion.model';
import { esNodoRama, obtenerHijosOrdenadosRama } from '../../helpers/arbol-categorias.helper';
import { htmlATextoPlano } from '../../../shared/helpers/html-text.helper';

export interface OpcionCategoriaFiltro {
  key: string;
  label: string;
  ruta: string;
  idCategoria: string;
  subcategoriaIds: string[] | null;
  nivel: number;
  esRama: boolean;
  areaNombre: string;
}

@Component({
  selector: 'app-historial-tickets-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    CalendarModule,
    DropdownModule,
    MultiSelectModule,
    ToastModule,
    TooltipModule,
    PageHeaderComponent,
    RequesterTicketsListComponent,
    DetalleTicketDialogComponent,
  ],
  providers: [MessageService],
  templateUrl: './historial-tickets-page.component.html',
  styleUrl: './historial-tickets-page.component.scss',
})
export default class HistorialTicketsPageComponent implements OnDestroy, OnInit {
  usuario: Usuario;

  fechaInicio: Date = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  fechaFin: Date = new Date();
  todasCategorias: Categoria[] = [];
  opcionesCategoria: OpcionCategoriaFiltro[] = [];
  areas: Area[] = [];
  sucursales: Sucursal[] = [];
  usuariosHelp: Usuario[] = [];
  estatusTickets: EstatusTicket[] = [];
  allProveedores: ProveedorPlaneacion[] = [];

  idArea: string = '';
  categoriaSeleccionadaKey: string | null = null;
  idsucursales: string[] = [];

  textoBusqueda: string = '';
  ticketsFiltrados: Ticket[] = [];
  tickets: Ticket[] = [];
  todosLosTickets: Ticket[] = [];
  itemtk: Ticket | undefined;
  showModalTicketDetail: boolean = false;
  loading: boolean = false;
  haBuscado: boolean = false;

  private subscriptions = new Subscription();

  constructor(
    private ticketsService: TicketsService,
    private cdr: ChangeDetectorRef,
    private messageService: MessageService,
    private categoriasService: CategoriasService,
    private areasService: AreasService,
    private branchesService: SucursalesService,
    private usuariosService: UsuariosService,
    private estatusTicketService: EstatusTicketService,
    private servicePlaneacion: PlaneacionCatService
  ) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk') || '{}');
  }

  get esAdministrador(): boolean {
    const rol = String(this.usuario?.idRol || '').trim();
    return rol === '1' || rol === '5' || rol === '9';
  }

  ngOnInit(): void {
    this.obtenerAreas();
    this.obtenerCategorias();
    this.obtenerSucursales();
    this.obtenerUsuariosHelp();
    this.obtenerCatalogoEstatusTickets();
    this.cargarTodosProveedores();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  obtenerAreas(): void {
    this.subscriptions.add(
      this.areasService.areas$.subscribe((areas) => {
        this.areas = (areas || []).filter((a) => !a.eliminado);
        this.reconstruirOpcionesCategoria();
        this.cdr.detectChanges();
      })
    );
  }

  obtenerSucursales(): void {
    this.subscriptions.add(
      this.branchesService.get().subscribe((sucursales) => {
        this.sucursales = sucursales || [];
        if (this.idsucursales.length === 0) {
          if (this.usuario?.idSucursal) {
            this.idsucursales = [String(this.usuario.idSucursal)];
          } else if (!this.esAdministrador) {
            this.idsucursales = this.sucursales.map((s) => String(s.id));
          }
        }
        this.cdr.detectChanges();
      })
    );
  }

  onAreaChange(): void {
    this.reconstruirOpcionesCategoria();
    if (
      this.categoriaSeleccionadaKey &&
      !this.opcionesCategoria.some((o) => o.key === this.categoriaSeleccionadaKey)
    ) {
      this.categoriaSeleccionadaKey = null;
    }
  }

  private recolectarIdsDescendientes(nodo: Categoria | Subcategoria): string[] {
    const ids: string[] = [String(nodo.id)];
    for (const sub of nodo.subcategorias || []) {
      if (sub.eliminado) continue;
      ids.push(...this.recolectarIdsDescendientes(sub));
    }
    return ids;
  }

  private reconstruirOpcionesCategoria(): void {
    const areaFiltro = String(this.idArea || '').trim();
    if (!areaFiltro) {
      this.opcionesCategoria = [];
      return;
    }

    const catsFiltradas = this.todasCategorias.filter(
      (c) => !c.eliminado && String(c.idArea) === areaFiltro
    );

    const opciones: OpcionCategoriaFiltro[] = [];

    const agregarSubnodos = (
      nodos: Subcategoria[],
      raiz: Categoria,
      areaNombre: string,
      trailNombres: string[],
      nivel: number
    ) => {
      for (const sub of nodos) {
        if (sub.eliminado) continue;
        const rutaNombres = [...trailNombres, sub.nombre];
        const hijosActivos = obtenerHijosOrdenadosRama(sub);
        const rama = esNodoRama(sub) && hijosActivos.length > 0;

        opciones.push({
          key: `${raiz.id}::${sub.id}`,
          label: sub.nombre,
          ruta: rutaNombres.join(' › '),
          idCategoria: String(raiz.id),
          subcategoriaIds: rama
            ? this.recolectarIdsDescendientes(sub)
            : [String(sub.id)],
          nivel,
          esRama: rama,
          areaNombre,
        });

        if (hijosActivos.length > 0) {
          agregarSubnodos(hijosActivos, raiz, areaNombre, rutaNombres, nivel + 1);
        }
      }
    };

    const catsOrdenadas = [...catsFiltradas].sort((a, b) =>
      (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' })
    );

    for (const cat of catsOrdenadas) {
      const areaNombre = this.obtenerNombreArea(String(cat.idArea));
      const hijosRaiz = obtenerHijosOrdenadosRama(cat);
      const rama = esNodoRama(cat) && hijosRaiz.length > 0;

      opciones.push({
        key: String(cat.id),
        label: cat.nombre,
        ruta: cat.nombre,
        idCategoria: String(cat.id),
        subcategoriaIds: null,
        nivel: 0,
        esRama: rama,
        areaNombre,
      });

      if (hijosRaiz.length > 0) {
        agregarSubnodos(hijosRaiz, cat, areaNombre, [cat.nombre], 1);
      }
    }

    this.opcionesCategoria = opciones;
  }

  abrirModalDetalleTicket(ticket: Ticket | any): void {
    this.itemtk = ticket;
    this.showModalTicketDetail = true;
  }

  async buscar(): Promise<void> {
    if (!this.idsucursales || this.idsucursales.length === 0) {
      this.showMessage(
        'warn',
        'Atención',
        'Selecciona al menos una sucursal para consultar el historial.'
      );
      return;
    }

    this.loading = true;
    this.haBuscado = true;

    const opcionCat = this.categoriaSeleccionadaKey
      ? this.opcionesCategoria.find((o) => o.key === this.categoriaSeleccionadaKey)
      : undefined;

    try {
      const inicio = this.fechaInicio ? new Date(this.fechaInicio) : new Date();
      const fin = this.fechaFin ? new Date(this.fechaFin) : new Date();

      let tickets = await this.ticketsService.getHistorialTickets(
        inicio,
        fin,
        this.idsucursales,
        this.idArea || undefined,
        opcionCat ? opcionCat.idCategoria : undefined
      );

      if (opcionCat?.subcategoriaIds && opcionCat.subcategoriaIds.length > 0) {
        const permitidos = new Set(opcionCat.subcategoriaIds.map(String));
        tickets = tickets.filter(
          (t) => t.idSubcategoria != null && permitidos.has(String(t.idSubcategoria))
        );
      }

      this.tickets = tickets || [];
      this.todosLosTickets = [...this.tickets];
      this.applyFiltroTexto(this.textoBusqueda);

      if (this.tickets.length > 0) {
        this.showMessage('success', 'Éxito', 'Información localizada');
      } else {
        this.showMessage(
          'warn',
          'Atención',
          'No se encontró información con los filtros seleccionados'
        );
      }
    } catch (error) {
      console.error('Error al consultar historial de tickets:', error);
      this.showMessage('error', 'Error', 'No fue posible consultar el historial de tickets');
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  showMessage = (sev: string, summ: string, det: string) =>
    this.messageService.add({ severity: sev, summary: summ, detail: det });

  obtenerCategorias(): void {
    this.subscriptions.add(
      this.categoriasService.get().subscribe({
        next: (data) => {
          this.todasCategorias = data || [];
          this.reconstruirOpcionesCategoria();
          this.cdr.detectChanges();
        },
        error: () => {
          this.showMessage('error', 'Error', 'Error al cargar las categorías');
        },
      })
    );
  }

  applyFiltroTexto(valor: string): void {
    const txt = (valor || '').toLowerCase().trim();

    if (txt === '') {
      this.ticketsFiltrados = [...this.tickets];
      return;
    }

    this.ticketsFiltrados = this.tickets.filter((t) => {
      const folio = String(t.folio || '').toLowerCase();
      const desc = htmlATextoPlano(t.descripcion).toLowerCase();
      const cat = String(t.nombreCategoria || '').toLowerCase();
      const sub = String(t.nombreSubcategoria || '').toLowerCase();
      const sucursal = this.obtenerNombreSucursal(t.idSucursal).toLowerCase();
      return (
        folio.includes(txt) ||
        desc.includes(txt) ||
        cat.includes(txt) ||
        sub.includes(txt) ||
        sucursal.includes(txt)
      );
    });
  }

  limpiarBusqueda(): void {
    this.textoBusqueda = '';
    this.applyFiltroTexto('');
  }

  obtenerUsuariosHelp(): void {
    this.subscriptions.add(
      this.usuariosService.usuarios$.subscribe((usuarios) => {
        this.usuariosHelp = usuarios || [];
      })
    );
  }

  obtenerCatalogoEstatusTickets(): void {
    this.subscriptions.add(
      this.estatusTicketService.get().subscribe((result) => {
        this.estatusTickets = result || [];
      })
    );
  }

  getDate(tsmp: any): Date | null {
    if (!tsmp) return null;
    try {
      return typeof tsmp.toDate === 'function' ? tsmp.toDate() : new Date(tsmp);
    } catch {
      return tsmp;
    }
  }

  obtenerNombreArea(idArea: string): string {
    return this.areas.find((x) => String(x.id) == String(idArea))?.nombre || '';
  }

  obtenerNombreSucursal(idSucursal: string): string {
    return this.sucursales.find((x) => String(x.id) == String(idSucursal))?.nombre || '';
  }

  obtenerNombreResponsable(id: string): string {
    const user = this.usuariosHelp.find((x) => String(x.id) == String(id));
    return user ? `${user.nombre} ${user.apellidoP}` : '';
  }

  obtenerNombreEstatusTicket(idEstatusTicket: string): string {
    return (
      this.estatusTickets.find((x) => String(x.id) == String(idEstatusTicket))?.nombre || ''
    );
  }

  formatDate(date: any): string {
    const d = this.getDate(date);
    if (!d || isNaN(d.getTime())) return '';
    try {
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      let hours = d.getHours();
      const minutes = String(d.getMinutes()).padStart(2, '0');
      const ampm = hours >= 12 ? 'p. m.' : 'a. m.';
      hours = hours % 12;
      hours = hours ? hours : 12;
      return `${day}/${month}/${year} ${hours}:${minutes} ${ampm}`;
    } catch {
      return '';
    }
  }

  truncateExcelText(val: any): string {
    if (val === null || val === undefined) return '';
    const str = String(val);
    return str.length > 32700 ? str.substring(0, 32700) + '... [TRUNCADO]' : str;
  }

  exportToExcel(filename: string = 'historial_tickets.xlsx'): void {
    if (this.ticketsFiltrados.length === 0) {
      this.showMessage('warn', 'Atención', 'No hay datos para exportar');
      return;
    }

    const datosExportar = this.ticketsFiltrados.map((t) => ({
      FOLIO: t.folio,
      'FECHA DE SOLICITUD': this.formatDate(t.fecha),
      'FECHA FIN SOPORTE': t.fechaFinSoporte ? this.formatDate(t.fechaFinSoporte) : 'N/A',
      'FECHA DE TERMINO': t.fechaFin ? this.formatDate(t.fechaFin) : 'N/A',
      SUCURSAL: this.obtenerNombreSucursal(t.idSucursal),
      AREA: this.obtenerNombreArea(t.idArea),
      SOLICITANTE: t.solicitante ? t.solicitante.toUpperCase() : '',
      RESPONSABLE: this.obtenerNombreResponsable(t.idResponsable),
      CATEGORÍA: t.nombreCategoria || '',
      PROVEEDOR: this.getNombreProveedor(t.codProveedor) || 'N/A',
      ESTATUS: this.obtenerNombreEstatusTicket(t.idEstatusTicket),
      'CALIFICACIÓN SUCURSAL': t.calificacionSucursal || 0,
      'CALIFICACIÓN RESPONSABLE': t.calificacionAnalista || 0,
      DESCRIPCIÓN: this.truncateExcelText(htmlATextoPlano(t.descripcion)),
    }));

    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(datosExportar);
    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Historial');

    XLSX.writeFile(wb, filename);
  }

  cargarTodosProveedores(): void {
    this.subscriptions.add(
      this.servicePlaneacion.getAllProveedores().subscribe({
        next: (data) => {
          this.allProveedores = data || [];
        },
        error: (err) => {
          console.error('Error cargando todos los proveedores', err);
        },
      })
    );
  }

  getNombreProveedor(cod: number | null | undefined): string {
    if (cod == null || cod == undefined) return '';
    const found = this.allProveedores.find((x) => x.codproveedor == cod);
    return found ? found.nombre : '';
  }
}
