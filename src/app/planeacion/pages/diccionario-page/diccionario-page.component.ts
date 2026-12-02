import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, type OnInit } from '@angular/core';
import { TableModule } from 'primeng/table';
import { FormsModule } from '@angular/forms';
import { InputSwitchModule } from 'primeng/inputswitch';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { ToastModule } from 'primeng/toast';

import { AgregarMedidaDialogComponent } from '../../dialog/agregar-medida-dialog/agregar-medida-dialog.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ITproducto } from '../../models/producto.model';
import { PlaneacionService } from '../../services/planeacion.service';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';

@Component({
  selector: 'app-diccionario-page',
  standalone: true,
  imports: [
    CommonModule,
    TableModule,
    AgregarMedidaDialogComponent,
    PageHeaderComponent,
    FormsModule,
    InputSwitchModule,
    ConfirmDialogModule,
    TooltipModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './diccionario-page.component.html',
  styleUrl: './diccionario-page.component.scss',
})
export default class DiccionarioPageComponent implements OnInit {
  public loading: boolean = false;
  public diccionario: ITproducto[] = [];
  public diccionarioFiltro: ITproducto[] = [];
  public modalEditar: boolean = false;
  public itemSel: ITproducto | undefined;
  public itemAEliminar: ITproducto | undefined;

  // filtros
  public filtroCodart: string = '';
  public filtroDescripcion: string = '';
  public filtroReferencia: string = '';
  public filtroNumIdentificacion: string = '';
  public filtroRfc: string = '';
  public filtroProveedor: string = '';
  public filtroPlanecionFalse: boolean = true;
  public filtroPlanecionTrue: boolean = true;

  constructor(
    public apiserv: PlaneacionService,
    public cdr: ChangeDetectorRef,
    private confirmationService: ConfirmationService,
    private messageService: MessageService,
  ) {}

  ngOnInit(): void {
    this.getDiccionario();
  }

  get totalPlaneacionActiva(): number {
    return this.diccionarioFiltro.filter((x) => x.planeacion === true).length;
  }

  get totalSinPlaneacion(): number {
    return this.diccionarioFiltro.filter((x) => x.planeacion === false).length;
  }

  get hayFiltrosActivos(): boolean {
    return Boolean(
      this.filtroCodart.trim() ||
      this.filtroDescripcion.trim() ||
      this.filtroReferencia.trim() ||
      this.filtroNumIdentificacion.trim() ||
      this.filtroRfc.trim() ||
      this.filtroProveedor.trim() ||
      !this.filtroPlanecionFalse ||
      !this.filtroPlanecionTrue
    );
  }

  getDiccionario(): void {
    this.loading = true;
    SwalRw.loading({
      badge: 'Consultando',
      title: 'Cargando diccionario',
      text: 'Obteniendo equivalencias de artículos...',
    });

    this.apiserv.getDiccionario().subscribe({
      next: (data) => {
        this.diccionario = data;
        this.aplicarFiltros();
        this.loading = false;
        SwalRw.close();
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.loading = false;
        SwalRw.close();
        console.error(error);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo cargar el diccionario.',
        });
        this.cdr.detectChanges();
      },
    });
  }

  getDiccionario2(): void {
    this.loading = true;
    SwalRw.loading({
      badge: 'Actualizando',
      title: 'Actualizando tabla',
      text: 'Sincronizando cambios del diccionario...',
    });

    this.apiserv.getDiccionario().subscribe({
      next: (data) => {
        this.diccionario = data;
        this.aplicarFiltros();
        this.loading = false;
        SwalRw.close();
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.loading = false;
        SwalRw.close();
        console.error(error);
        this.cdr.detectChanges();
      },
    });
  }

  abrirModalEditar(item: ITproducto): void {
    this.itemSel = { ...item };
    this.modalEditar = true;
  }

  cerrarModalEditar(): void {
    this.modalEditar = false;
    this.itemSel = undefined;
  }

  aplicarFiltros(): void {
    const cod = this.filtroCodart.trim().toLowerCase();
    const desc = this.filtroDescripcion.trim().toLowerCase();
    const ref = this.filtroReferencia.trim().toLowerCase();
    const numId = this.filtroNumIdentificacion.trim().toLowerCase();
    const rfc = this.filtroRfc.trim().toLowerCase();
    const prov = this.filtroProveedor.trim().toLowerCase();

    this.diccionarioFiltro = this.diccionario.filter((x) => {
      if (cod && !(x.codarticulo ?? '').toLowerCase().includes(cod)) return false;
      if (desc && !(x.descripcion ?? '').toLowerCase().includes(desc)) return false;
      if (ref && !(x.refproveedor ?? '').toLowerCase().includes(ref)) return false;
      if (numId && !(x.noIdentificacion ?? '').toLowerCase().includes(numId)) return false;
      if (rfc && !(x.rfc ?? '').toLowerCase().includes(rfc)) return false;
      if (prov && !(x.nomProveedor ?? '').toLowerCase().includes(prov)) return false;

      if (x.planeacion === true && !this.filtroPlanecionTrue) return false;
      if (x.planeacion === false && !this.filtroPlanecionFalse) return false;

      return true;
    });
  }

  limpiarFiltros(): void {
    this.filtroCodart = '';
    this.filtroDescripcion = '';
    this.filtroReferencia = '';
    this.filtroNumIdentificacion = '';
    this.filtroRfc = '';
    this.filtroProveedor = '';
    this.filtroPlanecionFalse = true;
    this.filtroPlanecionTrue = true;
    this.aplicarFiltros();
  }

  filtrarCodigointerno(): void {
    this.aplicarFiltros();
  }

  filtrarDescripcion(): void {
    this.aplicarFiltros();
  }

  filtrarReferencia(): void {
    this.aplicarFiltros();
  }

  filtrarNumIdentificacion(): void {
    this.aplicarFiltros();
  }

  filtrarRfc(): void {
    this.aplicarFiltros();
  }

  filtrarProveedor(): void {
    this.aplicarFiltros();
  }

  filtroPlaneacion(): void {
    this.aplicarFiltros();
  }

  confirmarEliminacion(item: ITproducto): void {
    this.itemAEliminar = item;
    this.confirmationService.confirm({
      header: '¿Eliminar registro?',
      message: '¿Está seguro que desea eliminar este registro del diccionario?',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        this.eliminar(item.rfc, item.noIdentificacion);
      },
      reject: () => {
        this.itemAEliminar = undefined;
      },
    });
  }

  eliminar(rfc: string, id: string): void {
    this.loading = true;
    SwalRw.loading({
      badge: 'Eliminando',
      title: 'Eliminando registro',
      text: 'Procesando solicitud...',
    });

    this.apiserv.eliminarRegistro(rfc, id).subscribe({
      next: () => {
        this.itemAEliminar = undefined;
        SwalRw.close();
        this.messageService.add({
          severity: 'success',
          summary: 'Correcto',
          detail: '¡Eliminado correctamente!',
        });
        this.getDiccionario();
      },
      error: (error) => {
        this.loading = false;
        this.itemAEliminar = undefined;
        SwalRw.close();
        console.error(error);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo eliminar el registro.',
        });
        this.cdr.detectChanges();
      },
    });
  }
}
