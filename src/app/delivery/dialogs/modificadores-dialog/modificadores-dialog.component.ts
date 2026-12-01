import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, Optional, Output, type OnInit } from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { TooltipModule } from 'primeng/tooltip';
import { FormsModule } from '@angular/forms';

import { DiccionariodeliveryService } from '../../services/diccionariodelivery.service';
import { Articulo } from '../../models/articulo.model';
import { DiccionarioItem } from '../../models/diccionario-item.model';
import { Modificador } from '../../models/modificador.model';
import { ModificadorArt } from '../../models/modificador-art.model';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';

@Component({
  selector: 'app-modificadores-dialog',
  standalone: true,
  imports: [DialogModule, CommonModule, TableModule, ConfirmDialogModule, DropdownModule, TooltipModule, FormsModule],
  providers: [ConfirmationService],
  templateUrl: './modificadores-dialog.component.html',
  styleUrl: './modificadores-dialog.component.scss',
})
export class ModificadoresDialogComponent implements OnInit {
  @Input() visible: boolean = false;
  @Input() data: Modificador[] = [];
  @Output() closeEvent = new EventEmitter<boolean>();
  @Input() itemDetalles: Articulo | undefined = undefined;
  @Output() UpdateEvent = new EventEmitter<void>();

  catmarcas: any[] = [];
  marcasel: any = undefined;
  formnombreapp: string = '';
  modificadoresart: ModificadorArt[] = [];
  modificadorSel: ModificadorArt | undefined = undefined;

  constructor(
    public cdr: ChangeDetectorRef,
    public apiserv: DiccionariodeliveryService,
    private confirmationService: ConfirmationService,
    @Optional() private messageService?: MessageService,
  ) {}

  ngOnInit(): void {
    if (this.itemDetalles != undefined) {
      this.cargarMarcas();
      this.formnombreapp = this.itemDetalles.nombre;
      this.consultarModificadores();
    }
  }

  showMessage(sev: string, summ: string, det: string): void {
    if (this.messageService) {
      this.messageService.add({ severity: sev, summary: summ, detail: det });
    } else {
      SwalRw.alert({
        variant: sev === 'error' ? 'critical' : 'info',
        badge: summ,
        title: summ,
        htmlMessage: det,
      });
    }
  }

  onHide(): void {
    this.closeEvent.emit(false);
  }

  borrarmodifcador(id: number): void {
    this.confirmationService.confirm({
      key: 'confirmModalModificadores',
      header: '¿Eliminar modificador?',
      message: '¿Está seguro que desea eliminar este modificador?',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        this.apiserv.deleteItem(id).subscribe({
          next: () => {
            this.data = this.data.filter((x) => x.id != id);
            this.showMessage('success', 'Correcto', 'Eliminado correctamente');
            this.cdr.detectChanges();
          },
          error: (error) => {
            console.error(error);
            this.showMessage('error', 'Error', 'No se pudo eliminar el modificador');
          },
        });
      },
      reject: () => {},
    });
  }

  cargarMarcas(): void {
    SwalRw.loading({
      badge: 'Cargando',
      title: 'Cargando marcas',
      text: 'Obteniendo información del artículo...',
    });

    this.apiserv.getMarcasDelivery().subscribe({
      next: (data) => {
        this.catmarcas = data;
        this.marcasel = this.catmarcas.find((x) => x.id == this.itemDetalles!.tienda);
        SwalRw.close();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar datos', err);
        SwalRw.close();
      },
    });
  }

  actualizarM(item: Modificador): void {
    if ((item.nombre ?? '').trim() === '') {
      this.showMessage('warn', 'Atención', 'El nombre no puede ir vacío');
      return;
    }

    const data: DiccionarioItem = {
      id: item.id,
      tienda: item.tienda,
      nombre: item.nombre,
      codIcg: item.codIcg,
      esModificador: true,
      codModificador: item.codModificador,
      idMenu: item.idMenu,
    };

    this.apiserv.updateItem(data).subscribe({
      next: () => {
        this.showMessage('success', 'Correcto', 'Actualizado correctamente');
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error(error);
        this.showMessage('error', 'Error', 'No se pudo actualizar el modificador');
      },
    });
  }

  actualizarA(): void {
    if (this.formnombreapp.trim() === '') {
      this.showMessage('warn', 'Atención', 'El nombre no puede ir vacío');
      return;
    }

    const data: DiccionarioItem = {
      id: this.itemDetalles!.id,
      tienda: this.marcasel.id,
      nombre: this.formnombreapp,
      codIcg: this.itemDetalles!.codIcg,
      esModificador: false,
      codModificador: this.itemDetalles!.codModificador,
      idMenu: this.itemDetalles!.idMenu,
    };

    this.apiserv.updateItem(data).subscribe({
      next: () => {
        this.showMessage('success', 'Correcto', 'Artículo actualizado correctamente');
        this.UpdateEvent.emit();
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error(error);
        this.showMessage('error', 'Error', 'No se pudo actualizar el artículo');
      },
    });
  }

  getNombreMarca(id: number): string {
    return this.catmarcas.find((x) => x.id == id)?.nombre || '-';
  }

  consultarModificadores(): void {
    this.apiserv.getModificadoresArt(this.itemDetalles!.codIcg).subscribe({
      next: (data) => {
        this.modificadoresart = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar datos', err);
      },
    });
  }

  agregarModificador(): void {
    if (!this.modificadorSel || !this.marcasel) return;

    const data = [
      {
        Id: 0,
        Tienda: this.marcasel.id,
        Nombre: this.modificadorSel.nombreapp,
        Codicg: this.modificadorSel.codarticulo,
        Esmodificador: true,
        Codmodificador: this.modificadorSel.codmodificador,
        Idmenu: this.itemDetalles!.codIcg,
      },
    ];

    SwalRw.loading({
      badge: 'Guardando',
      title: 'Agregando modificador',
      text: 'Registrando modificador...',
    });

    this.apiserv.createItem(data).subscribe({
      next: () => {
        SwalRw.close();
        this.showMessage('success', 'Correcto', 'Modificador agregado correctamente');
        this.UpdateEvent.emit();
        this.closeEvent.emit(false);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al guardar modificador', err);
        SwalRw.close();
        this.showMessage('error', 'Error', 'No se pudo agregar el modificador');
      },
    });
  }
}
