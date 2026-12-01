import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, Optional, Output, type OnInit } from '@angular/core';
import { MessageService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { TooltipModule } from 'primeng/tooltip';

import { DiccionariodeliveryService } from '../../services/diccionariodelivery.service';
import { CatMarcasDelivery } from '../../models/cat-marcas-delivery.model';
import { ModificadorArt } from '../../models/modificador-art.model';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';

@Component({
  selector: 'app-agregar-articulo-diccionario-dialog',
  standalone: true,
  imports: [DialogModule, CommonModule, TableModule, FormsModule, DropdownModule, TooltipModule],
  templateUrl: './agregar-articulo-diccionario-dialog.component.html',
  styleUrl: './agregar-articulo-diccionario-dialog.component.scss',
})
export class AgregarArticuloDiccionarioDialogComponent implements OnInit {
  @Input() visible: boolean = false;
  @Output() closeEvent = new EventEmitter<boolean>();
  @Output() UpdateEvent = new EventEmitter<void>();

  articulos: any[] = [];
  articulosel: any = undefined;
  catmarcas: CatMarcasDelivery[] = [];
  marcasel: CatMarcasDelivery | undefined = undefined;
  modificadoresart: ModificadorArt[] = [];
  formnombreapp: string = '';
  guardando: boolean = false;

  constructor(
    public cdr: ChangeDetectorRef,
    public diccionarioService: DiccionariodeliveryService,
    @Optional() private messageService?: MessageService,
  ) {}

  ngOnInit(): void {
    this.cargarMarcas();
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
    if (this.guardando) return;
    this.closeEvent.emit(false);
  }

  cargarMarcas(): void {
    SwalRw.loading({
      badge: 'Cargando',
      title: 'Cargando marcas',
      text: 'Obteniendo catálogo de marcas...',
    });

    this.diccionarioService.getMarcasDelivery().subscribe({
      next: (data) => {
        this.catmarcas = data;
        SwalRw.close();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar datos', err);
        SwalRw.close();
      },
    });
  }

  cargarArticulos(): void {
    this.articulos = [];
    this.articulosel = undefined;
    this.modificadoresart = [];

    if (!this.marcasel?.secciones) return;

    SwalRw.loading({
      badge: 'Consultando',
      title: 'Cargando artículos ICG',
      text: 'Obteniendo artículos de la marca seleccionada...',
    });

    this.diccionarioService.getArticulosICG(this.marcasel.secciones).subscribe({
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

  consultarModificadores(): void {
    if (!this.articulosel) return;

    SwalRw.loading({
      badge: 'Consultando',
      title: 'Consultando modificadores',
      text: 'Obteniendo modificadores del artículo...',
    });

    this.diccionarioService.getModificadoresArt(this.articulosel.codarticulo).subscribe({
      next: (data) => {
        SwalRw.close();
        this.modificadoresart = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar datos', err);
        SwalRw.close();
      },
    });
  }

  eliminarArticuloPorIndice(indice: number): void {
    this.modificadoresart.splice(indice, 1);
    this.modificadoresart = [...this.modificadoresart];
  }

  guardar(): void {
    if (this.guardando) return;

    for (const itemm of this.modificadoresart) {
      if ((itemm.nombreapp ?? '').trim() === '') {
        this.showMessage(
          'warn',
          'Atención',
          'Todos los modificadores deben contener el nombre como aparece en las apps.'
        );
        return;
      }
    }

    this.guardando = true;
    const data: any[] = [];

    data.push({
      Id: 0,
      Tienda: this.marcasel!.id,
      Nombre: this.formnombreapp,
      Codicg: this.articulosel.codarticulo,
      Esmodificador: false,
      Codmodificador: null,
      Idmenu: this.articulosel.codarticulo,
    });

    for (const itemm of this.modificadoresart) {
      data.push({
        Id: 0,
        Tienda: this.marcasel!.id,
        Nombre: itemm.nombreapp,
        Codicg: itemm.codarticulo,
        Esmodificador: true,
        Codmodificador: itemm.codmodificador,
        Idmenu: this.articulosel.codarticulo,
      });
    }

    SwalRw.loading({
      badge: 'Guardando',
      title: 'Guardando artículo',
      text: 'Registrando artículo y modificadores en el diccionario...',
    });

    this.diccionarioService.createItem(data).subscribe({
      next: () => {
        SwalRw.close();
        this.guardando = false;
        this.showMessage('success', 'Correcto', 'Agregado correctamente');
        this.UpdateEvent.emit();
        this.closeEvent.emit(false);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al guardar artículo', err);
        SwalRw.close();
        this.guardando = false;
        this.showMessage('error', 'Error', 'No se pudo guardar el artículo.');
        this.cdr.detectChanges();
      },
    });
  }
}
