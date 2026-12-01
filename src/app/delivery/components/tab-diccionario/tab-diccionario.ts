import { ChangeDetectorRef, Component, type OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';

import { DiccionariodeliveryService } from '../../services/diccionariodelivery.service';
import { Articulo } from '../../models/articulo.model';
import { CatMarcasDelivery } from '../../models/cat-marcas-delivery.model';
import { Modificador } from '../../models/modificador.model';
import { ModificadoresDialogComponent } from '../../dialogs/modificadores-dialog/modificadores-dialog.component';
import { AgregarArticuloDiccionarioDialogComponent } from '../../dialogs/agregar-articulo-diccionario-dialog/agregar-articulo-diccionario-dialog.component';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';

@Component({
  selector: 'app-tab-diccionario',
  standalone: true,
  imports: [
    CommonModule,
    TableModule,
    ModificadoresDialogComponent,
    AgregarArticuloDiccionarioDialogComponent,
    ToastModule,
    ConfirmDialogModule,
    TooltipModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './tab-diccionario.html',
  styleUrl: './tab-diccionario.scss',
})
export class TabDiccionario implements OnInit {
  articulos: Articulo[] = [];
  modalModificadores: boolean = false;
  modalAgregarDiccionario: boolean = false;
  itemModificadores: Modificador[] = [];
  itemdetalles: Articulo | undefined;
  itemAEliminar: Articulo | undefined;
  catmarcas: CatMarcasDelivery[] = [];

  constructor(
    private diccionarioService: DiccionariodeliveryService,
    public cdr: ChangeDetectorRef,
    private messageService: MessageService,
    private confirmationService: ConfirmationService,
  ) {}

  ngOnInit(): void {
    this.cargarMarcas();
    this.cargarDatos();
  }

  cargarDatos(): void {
    SwalRw.loading({
      badge: 'Consultando',
      title: 'Cargando diccionario',
      text: 'Obteniendo artículos de delivery...',
    });

    this.diccionarioService.getEstructura().subscribe({
      next: (data) => {
        SwalRw.close();
        this.articulos = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar datos', err);
        SwalRw.close();
      },
    });
  }

  mostrarModificadores(item: Articulo): void {
    this.itemModificadores = [...(item.modificadores || [])];
    this.itemdetalles = { ...item };
    this.modalModificadores = true;
  }

  mostrarmodalAgregar(): void {
    this.modalAgregarDiccionario = true;
  }

  showMessage(sev: string, summ: string, det: string): void {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  borrarArticulo(item: Articulo): void {
    this.itemAEliminar = item;
    this.confirmationService.confirm({
      key: 'confirmTabDiccionario',
      header: '¿Eliminar artículo?',
      message: '¿Está seguro que desea eliminar este artículo del diccionario?',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        this.diccionarioService.deleteItem(item.id).subscribe({
          next: () => {
            this.articulos = this.articulos.filter((x) => x.id != item.id);
            this.itemAEliminar = undefined;
            this.showMessage('success', 'Correcto', 'Eliminado correctamente');
            this.cdr.detectChanges();
          },
          error: (error) => {
            console.error(error);
            this.itemAEliminar = undefined;
            this.showMessage('error', 'Error', 'No se pudo eliminar el artículo');
          },
        });
      },
      reject: () => {
        this.itemAEliminar = undefined;
      },
    });
  }

  cargarMarcas(): void {
    this.diccionarioService.getMarcasDelivery().subscribe({
      next: (data) => {
        this.catmarcas = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar datos', err);
      },
    });
  }

  getNombreMarca(id: number): string {
    return this.catmarcas.find((x) => x.id == id)?.nombre || '-';
  }
}
