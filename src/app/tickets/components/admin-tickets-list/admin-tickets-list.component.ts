import { ChangeDetectorRef, Component, Input, OnInit, OnDestroy, OnChanges, SimpleChanges } from '@angular/core';
import { Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { TableModule } from 'primeng/table';
import { BadgeModule } from 'primeng/badge';
import { AccordionModule } from 'primeng/accordion';
import { MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { CalendarModule } from 'primeng/calendar';
import { DialogModule } from 'primeng/dialog';

import { DetalleTicketDialogComponent } from '../../dialogs/detalle-ticket-dialog/detalle-ticket-dialog.component';
import { EstatusTicket } from '../../models/estatus-ticket.model';
import { TipoSoporte } from '../../models/tipo-soporte.model';
import { Categoria } from '../../models/categoria.model';
import { Ticket } from '../../models/ticket.model';
import { Area } from '../../../areas/models/area.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { TicketsService } from '../../services/tickets.service';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { AreasService } from '../../../areas/services/areas.service';
import { CategoriasService } from '../../services/categorias.service';
import { TiposSoporteService } from '../../services/tipos-soporte.service';
import { EstatusTicketService } from '../../services/estatus-ticket.service';
import { DatesHelperService } from '../../../shared/helpers/dates-helper.service';
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { TicketSlaGaugeComponent } from '../ticket-sla-gauge/ticket-sla-gauge.component';
import { TicketMitigacionGaugeComponent } from '../ticket-mitigacion-gauge/ticket-mitigacion-gauge.component';
import { MiniMatrizUrgenciaComponent } from '../mini-matriz-urgencia/mini-matriz-urgencia.component';

@Component({
  selector: 'app-admin-tickets-list',
  standalone: true,
  imports: [
    DropdownModule,
    CommonModule,
    FormsModule,
    TableModule,
    BadgeModule,
    AccordionModule,
    ConfirmDialogModule,
    DetalleTicketDialogComponent,
    TooltipModule,
    CalendarModule,
    DialogModule,
    TicketSlaGaugeComponent,
    TicketMitigacionGaugeComponent,
    MiniMatrizUrgenciaComponent
  ],
  templateUrl: './admin-tickets-list.component.html',
  styleUrl: './admin-tickets-list.component.scss',
})

export class AdminTicketsListComponent implements OnInit, OnDestroy, OnChanges {
  @Input() tickets: Ticket[] = [];
  @Input() mostrarAccionValidar: boolean = true;
  @Input() mostrarSucursal: boolean = false;

  sucursales: Sucursal[] = [];
  tiposSoporte: TipoSoporte[] = [];
  estatusTicket: EstatusTicket[] = [];
  categorias: Categoria[] = [];

  mostrarModalTicketDetail: boolean = false;
  mostrarModalValidarTicket: boolean = false;
  showModalChatTicket: boolean = false;
  private rutaCache = new WeakMap<Ticket, { key: string; info: { ruta: string; categoriaRaiz: string; rutaPadres: string; hoja: string } }>();

  areas: Area[] = [];
  ticket: Ticket | undefined;
  ticketAccion: Ticket | any;
  usuariosHelp: Usuario[] = [];
  usuario: any;
  ticketSeleccionado: Ticket | undefined;

  @Input() idArea: string = '';

  private usersSub?: Subscription;
  private areasSub?: Subscription;
  private categoriesSub?: Subscription;
  private branchesSub?: Subscription;
  private supportTypesSub?: Subscription;
  private statusTicketSub?: Subscription;

  constructor(
    private ticketsService: TicketsService,
    private UsuariosService: UsuariosService,
    private branchesService: SucursalesService,
    public areasService: AreasService,
    private cdr: ChangeDetectorRef,
    private messageService: MessageService,
    private categoriasService: CategoriasService,
    private tiposSoporteService: TiposSoporteService,
    private estatusTicketService: EstatusTicketService,
    public datesHelper: DatesHelperService,
  ) {}

  ngOnInit(): void {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
    this.initAreas();
    this.obtenerUsuariosHelp();
    this.obtenerSucursales();
    this.obtenerTiposSoporte();
    this.obtenerEstatusTicket();
    this.obtenerCategorias();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['idArea'] && !changes['idArea'].firstChange) {
      this.obtenerCategorias();
    }
  }

  ngOnDestroy(): void {
    this.usersSub?.unsubscribe();
    this.areasSub?.unsubscribe();
    this.categoriesSub?.unsubscribe();
    this.branchesSub?.unsubscribe();
    this.supportTypesSub?.unsubscribe();
    this.statusTicketSub?.unsubscribe();
  }

  initAreas() {
    this.areasService.initListener();
    this.areas = this.areasService.areas;
    this.areasSub = this.areasService.areas$.subscribe((areas) => {
      this.areas = areas;
      this.cdr.markForCheck();
    });
  }

  obtenerSucursales() {
    this.branchesSub = this.branchesService.get().subscribe({
      next: (data) => {
        this.sucursales = data;
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.log(error);
        this.showMessage('error', 'Error', 'Error al procesar la solicitud');
      },
    });
  }

  obtenerTiposSoporte() {
    this.supportTypesSub = this.tiposSoporteService.get().subscribe({
      next: (data) => {
        this.tiposSoporte = data;
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.log(error);
        this.showMessage('error', 'Error', 'Error al procesar la solicitud');
      },
    });
  }

  obtenerEstatusTicket() {
    this.statusTicketSub = this.estatusTicketService.get().subscribe({
      next: (data) => {
        this.estatusTicket = data;
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.log(error);
        this.showMessage('error', 'Error', 'Error al procesar la solicitud');
      },
    });
  }

  obtenerEstatusInfo(idStatus?: string): any {
    if (!idStatus) return undefined;
    return this.estatusTicket.find(s => String(s.id) === String(idStatus));
  }

  esMitigacion(ticket?: Ticket | null): boolean {
    return String(ticket?.idEstatusTicket ?? '') === '8';
  }

  obtenerCategorias() {
    this.categoriesSub?.unsubscribe();
    this.categoriesSub = this.categoriasService.get().subscribe({
      next: (data) => {
        this.categorias = data.map((item: any) => ({
          ...item,
          id: item.id.toString()
        }));
        if (this.idArea && this.idArea.trim() !== '' && String(this.idArea) !== '0') {
          this.categorias = this.categorias.filter(x => String(x.idArea) === String(this.idArea));
        }
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.log(error);
        this.showMessage('error', 'Error', 'Error al procesar la solicitud');
      },
    });
  }

  obtenerNombreArea(idArea?: string): string {
    if (!idArea) return 'SIN ÁREA';
    const area = this.areas.find(a => String(a.id) === String(idArea));
    return area ? area.nombre : idArea;
  }

  obtenerNombreSucursal(idSucursal?: string | number | { id?: string | number; nombre?: string } | null): string {
    if (idSucursal == null || idSucursal === '') return 'SIN SUCURSAL';
    if (typeof idSucursal === 'object' && idSucursal.nombre) return idSucursal.nombre;

    const id = typeof idSucursal === 'object' ? idSucursal.id : idSucursal;
    if (id == null || id === '') return 'SIN SUCURSAL';

    const sucursal = this.sucursales.find(item => String(item.id) === String(id));
    return sucursal?.nombre || `Sucursal ${id}`;
  }

  obtenerNombreResponsable(id: string): string {
    let name = '';
    let temp = this.usuariosHelp.filter((x) => x.id == id);
    if (temp.length > 0) {
      name = temp[0].nombre + ' ' + temp[0].apellidoP;
    }
    return name;
  }

  obtenerNombreTipoSoporte(idTipoSoporte?: string | null): string {
    if (!idTipoSoporte) return 'NO DEFINIDO';
    let temp = this.tiposSoporte.find((x) => String(x.id) === String(idTipoSoporte));
    return temp ? temp.name : 'NO DEFINIDO';
  }

  obtenerUsuariosHelp() {
    this.UsuariosService.initListener();
    this.usuariosHelp = this.UsuariosService.usuarios;
    this.usersSub = this.UsuariosService.usuarios$.subscribe((users) => {
      this.usuariosHelp = users;
      this.cdr.markForCheck();
    });
  }

  showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  actualizaTicket(ticket: Ticket) {
    const cat = this.categorias.find(x => String(x.id) === String(ticket.idCategoria));
    const nombreCategoria = cat?.nombre || ticket.nombreCategoria || '';

    let nombreSubcategoria = ticket.nombreSubcategoria || '';
    if (cat?.subcategorias && ticket.idSubcategoria) {
      const sub = this.buscarSubcategoriaRecursiva(cat.subcategorias, String(ticket.idSubcategoria));
      if (sub?.nombre) {
        nombreSubcategoria = sub.nombre;
      }
    }

    ticket = {
      ...ticket,
      nombreCategoria: nombreCategoria || '',
      nombreSubcategoria: nombreSubcategoria || '',
      idSubcategoria: ticket.idSubcategoria ?? null
    };

    this.ticketsService
      .update({ ...ticket })
      .then(() => { })
      .catch((error) => console.error(error));
  }

  abrirModalDetalleTicket(itemticket: Ticket | any) {
    this.mostrarModalTicketDetail = true;
    this.ticket = itemticket;
  }

  onClick() {
    if (this.ticketSeleccionado) {
      this.abrirModalDetalleTicket(this.ticketSeleccionado);
    }
  }

  obtenerSubcategorias = (idCategoria: string) => this.categorias.find(x => x.id == idCategoria)?.subcategorias;

  clasificarPrioridad(score: number): string {
    if (score >= 7) return 'Crítico';
    if (score >= 5) return 'Alto';
    if (score >= 3) return 'Medio';
    return 'Bajo';
  }

  buscarSubcategoriaRecursiva(subcategorias: any[], idBuscado: string): any | null {
    if (!subcategorias || !subcategorias.length) return null;
    for (const sub of subcategorias) {
      if (String(sub.id) === idBuscado) return sub;
      if (sub.subcategorias && sub.subcategorias.length > 0) {
        const found = this.buscarSubcategoriaRecursiva(sub.subcategorias, idBuscado);
        if (found) return found;
      }
    }
    return null;
  }

  obtenerInfoRutaTicket(tk: Ticket): { ruta: string; categoriaRaiz: string; rutaPadres: string; hoja: string } {
    if (!tk) {
      return { ruta: 'Sin Categoría', categoriaRaiz: '', rutaPadres: '', hoja: 'Sin Categoría' };
    }

    const cacheKey = `${tk.idCategoria}_${tk.idSubcategoria}_${tk.nombreCategoria}_${tk.nombreSubcategoria}_${this.categorias.length}`;
    const cached = this.rutaCache.get(tk);
    if (cached && cached.key === cacheKey) {
      return cached.info;
    }

    let resultado = { ruta: 'Sin Categoría', categoriaRaiz: '', rutaPadres: '', hoja: 'Sin Categoría' };

    if (this.categorias && this.categorias.length > 0) {
      const idSubBuscado = tk.idSubcategoria ? String(tk.idSubcategoria) : null;
      const idCatBuscado = tk.idCategoria ? String(tk.idCategoria) : null;

      if (idSubBuscado) {
        for (const cat of this.categorias) {
          const buscarTrail = (lista: any[], trail: string[]): string[] | null => {
            for (const sub of lista) {
              if (sub.eliminado) continue;
              const nuevoTrail = [...trail, sub.nombre];
              if (String(sub.id) === idSubBuscado) {
                return nuevoTrail;
              }
              if (sub.subcategorias && sub.subcategorias.length > 0) {
                const res = buscarTrail(sub.subcategorias, nuevoTrail);
                if (res) return res;
              }
            }
            return null;
          };

          if (cat.subcategorias && cat.subcategorias.length > 0) {
            const trail = buscarTrail(cat.subcategorias, [cat.nombre]);
            if (trail) {
              const ruta = trail.join(' › ');
              const categoriaRaiz = cat.nombre;
              const hoja = trail[trail.length - 1];
              const rutaPadres = trail.length > 1 ? trail.slice(0, -1).join(' › ') : '';
              resultado = { ruta, categoriaRaiz, rutaPadres, hoja };
              this.rutaCache.set(tk, { key: cacheKey, info: resultado });
              return resultado;
            }
          }
        }
      }

      if (idCatBuscado) {
        const cat = this.categorias.find(c => String(c.id) === idCatBuscado);
        if (cat) {
          if (tk.nombreSubcategoria) {
            resultado = {
              ruta: `${cat.nombre} › ${tk.nombreSubcategoria}`,
              categoriaRaiz: cat.nombre,
              rutaPadres: cat.nombre,
              hoja: tk.nombreSubcategoria
            };
          } else {
            resultado = {
              ruta: cat.nombre,
              categoriaRaiz: cat.nombre,
              rutaPadres: '',
              hoja: cat.nombre
            };
          }
          this.rutaCache.set(tk, { key: cacheKey, info: resultado });
          return resultado;
        }
      }
    }

    if (tk.nombreCategoria && tk.nombreSubcategoria) {
      resultado = {
        ruta: `${tk.nombreCategoria} › ${tk.nombreSubcategoria}`,
        categoriaRaiz: tk.nombreCategoria,
        rutaPadres: tk.nombreCategoria,
        hoja: tk.nombreSubcategoria
      };
    } else if (tk.nombreCategoria) {
      resultado = {
        ruta: tk.nombreCategoria,
        categoriaRaiz: tk.nombreCategoria,
        rutaPadres: '',
        hoja: tk.nombreCategoria
      };
    }

    this.rutaCache.set(tk, { key: cacheKey, info: resultado });
    return resultado;
  }
}
