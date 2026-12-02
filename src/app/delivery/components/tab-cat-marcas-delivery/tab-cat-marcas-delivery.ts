import { Component, type OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';

import { CatMarcasDelivery } from '../../models/cat-marcas-delivery.model';
import { DiccionariodeliveryService } from '../../services/diccionariodelivery.service';

@Component({
  selector: 'app-tab-cat-marcas-delivery',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    DialogModule,
    ConfirmDialogModule,
    ToastModule,
    TooltipModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './tab-cat-marcas-delivery.html',
  styleUrl: './tab-cat-marcas-delivery.scss',
})
export class TabCatMarcasDelivery implements OnInit {
  marcas: CatMarcasDelivery[] = [];
  marca?: CatMarcasDelivery;
  marcaDialog: boolean = false;
  submitted: boolean = false;

  constructor(
    private catMarcasService: DiccionariodeliveryService,
    private messageService: MessageService,
    private confirmationService: ConfirmationService,
  ) {}

  ngOnInit(): void {
    this.cargarMarcas();
  }

  cargarMarcas(): void {
    this.catMarcasService.getMarcasDelivery().subscribe({
      next: (data) => (this.marcas = data),
      error: () =>
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron cargar las marcas',
          life: 3000,
        }),
    });
  }

  openNew(): void {
    this.marca = { nombre: '' };
    this.submitted = false;
    this.marcaDialog = true;
  }

  editMarca(marca: CatMarcasDelivery): void {
    this.marca = { ...marca };
    this.submitted = false;
    this.marcaDialog = true;
  }

  deleteMarca(marca: CatMarcasDelivery): void {
    this.confirmationService.confirm({
      key: 'confirmTabMarcas',
      message: '¿Estás seguro de que quieres eliminar ' + marca.nombre + '?',
      header: '¿Eliminar marca?',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        if (marca.id) {
          this.catMarcasService.eliminarCatMarcas(marca.id).subscribe({
            next: () => {
              this.marcas = this.marcas.filter((val) => val.id !== marca.id);
              this.messageService.add({
                severity: 'success',
                summary: 'Correcto',
                detail: 'Marca eliminada',
                life: 3000,
              });
            },
            error: () =>
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'No se pudo eliminar la marca',
                life: 3000,
              }),
          });
        }
      },
    });
  }

  hideDialog(): void {
    this.marcaDialog = false;
    this.submitted = false;
  }

  saveMarca(): void {
    this.submitted = true;

    if (this.marca && this.marca.nombre?.trim()) {
      const marcaActual = this.marca;
      if (marcaActual.id) {
        this.catMarcasService.updateCatMarcas(marcaActual).subscribe({
          next: () => {
            const index = this.marcas.findIndex((m) => m.id === marcaActual.id);
            if (index >= 0) {
              this.marcas[index] = marcaActual;
              this.marcas = [...this.marcas];
            }
            this.messageService.add({
              severity: 'success',
              summary: 'Correcto',
              detail: 'Marca actualizada',
              life: 3000,
            });
            this.marcaDialog = false;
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
        this.catMarcasService.agregarCatMarcas(marcaActual).subscribe({
          next: () => {
            this.cargarMarcas();
            this.messageService.add({
              severity: 'success',
              summary: 'Correcto',
              detail: 'Marca creada',
              life: 3000,
            });
            this.marcaDialog = false;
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
  }
}
