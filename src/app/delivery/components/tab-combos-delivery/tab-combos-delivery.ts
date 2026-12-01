import { ChangeDetectorRef, Component, type OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { DropdownModule } from 'primeng/dropdown';
import { MultiSelectModule } from 'primeng/multiselect';
import { TooltipModule } from 'primeng/tooltip';

import { ArticuloComboDelivery } from '../../models/articulo-combo-delivery.model';
import { CatMarcasDelivery } from '../../models/cat-marcas-delivery.model';
import { ComboDelivery } from '../../models/combo-delivery.model';
import { ComboDeliveryDTO } from '../../models/combo-delivery-dto.model';
import { DiccionariodeliveryService } from '../../services/diccionariodelivery.service';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';

@Component({
  selector: 'app-tab-combos-delivery',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    DialogModule,
    ConfirmDialogModule,
    ToastModule,
    DropdownModule,
    MultiSelectModule,
    TooltipModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './tab-combos-delivery.html',
  styleUrl: './tab-combos-delivery.scss',
})
export class TabCombosDelivery implements OnInit {
  combos: ComboDeliveryDTO[] = [];
  combo?: ComboDelivery;
  comboDialog: boolean = false;
  submitted: boolean = false;

  articulos: any[] = [];
  articulosel: any = undefined;
  articulosSel: any[] = [];
  catmarcas: CatMarcasDelivery[] = [];
  marcasel: CatMarcasDelivery | undefined = undefined;

  constructor(
    private combosService: DiccionariodeliveryService,
    private messageService: MessageService,
    private confirmationService: ConfirmationService,
    public cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.cargarCombos();
    this.cargarMarcas();
  }

  cargarCombos(): void {
    this.combosService.getCombos().subscribe({
      next: (data) => (this.combos = data),
      error: () =>
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron cargar los combos',
          life: 3000,
        }),
    });
  }

  openNew(): void {
    this.combo = { id: undefined, idcombo: 0, articulos: '', idmarca: 0 };
    this.submitted = false;
    this.articulos = [];
    this.articulosSel = [];
    this.articulosel = undefined;
    this.marcasel = undefined;
    this.comboDialog = true;
  }

  editCombo(combo: ComboDeliveryDTO): void {
    this.combo = { id: combo.id, idcombo: combo.idcombo, articulos: '', idmarca: combo.idmarca };
    this.marcasel = this.catmarcas.find((x) => x.id == combo.idmarca);
    this.articulosSel = (combo.articulos || []).map((art) => ({
      codarticulo: art.codarticulo,
      descripcion: art.nombre,
    }));
    this.comboDialog = true;
    this.cargarArticulos(false);
  }

  deleteCombo(combo: ComboDelivery): void {
    this.confirmationService.confirm({
      key: 'confirmTabCombos',
      message: `¿Estás seguro de que deseas eliminar el combo con ID Combo: ${combo.idcombo}?`,
      header: '¿Eliminar combo?',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        if (combo.id) {
          this.combosService.eliminarCombo(combo.id).subscribe({
            next: () => {
              this.combos = this.combos.filter((val) => val.id !== combo.id);
              this.messageService.add({
                severity: 'success',
                summary: 'Correcto',
                detail: 'Combo eliminado',
                life: 3000,
              });
            },
            error: () =>
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'No se pudo eliminar el combo',
                life: 3000,
              }),
          });
        }
      },
    });
  }

  hideDialog(): void {
    this.comboDialog = false;
    this.submitted = false;
  }

  saveCombo(): void {
    this.submitted = true;
    if (this.articulosel == undefined) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Atención',
        detail: 'Selecciona el artículo principal del combo',
        life: 3000,
      });
      return;
    }

    if (this.articulosSel.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Atención',
        detail: 'Selecciona al menos un artículo relacionado',
        life: 3000,
      });
      return;
    }

    if (!this.combo) return;
    this.combo.idmarca = this.marcasel!.id!;
    this.combo.idcombo = this.articulosel.codarticulo;
    const temp = this.articulosSel.map((art) => art.codarticulo).join(',');
    this.combo.articulos = temp;

    if (this.combo.id) {
      this.combosService.updateCombo(this.combo).subscribe({
        next: () => {
          this.cargarCombos();
          this.messageService.add({
            severity: 'success',
            summary: 'Correcto',
            detail: 'Combo actualizado',
            life: 3000,
          });
          this.comboDialog = false;
        },
        error: () =>
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Error al actualizar',
            life: 3000,
          }),
      });
    } else {
      this.combosService.agregarCombo(this.combo).subscribe({
        next: () => {
          this.cargarCombos();
          this.messageService.add({
            severity: 'success',
            summary: 'Correcto',
            detail: 'Combo creado',
            life: 3000,
          });
          this.comboDialog = false;
        },
        error: () =>
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Error al crear',
            life: 3000,
          }),
      });
    }
  }

  eliminarUltimoCaracter(texto: string): string {
    if (!texto || texto.length === 0) {
      return texto;
    }
    return texto.slice(0, -1);
  }

  cargarArticulos(limpiarSeleccion: boolean = true): void {
    this.articulos = [];
    this.articulosel = undefined;
    if (limpiarSeleccion) {
      this.articulosSel = [];
    }

    if (!this.marcasel?.secciones) return;

    SwalRw.loading({
      badge: 'Consultando',
      title: 'Cargando artículos ICG',
      text: 'Obteniendo catálogo de artículos de la marca...',
    });

    this.combosService.getArticulosICG(this.marcasel.secciones).subscribe({
      next: (data) => {
        SwalRw.close();
        this.articulos = data;
        if (this.combo?.id) {
          this.articulosel = this.articulos.find((x) => x.codarticulo == this.combo?.idcombo);
          if (this.articulosSel.length > 0) {
            const selectedCodes = new Set(this.articulosSel.map((s) => s.codarticulo));
            this.articulosSel = this.articulos.filter((a) => selectedCodes.has(a.codarticulo));
          }
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar datos', err);
        SwalRw.close();
      },
    });
  }

  cargarMarcas(): void {
    this.combosService.getMarcasDelivery().subscribe({
      next: (data) => {
        this.catmarcas = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar datos', err);
      },
    });
  }

  gtenombrearticulos(articulos: ArticuloComboDelivery[]): string {
    return (articulos || []).map((item) => item.nombre).join(', ');
  }
}
