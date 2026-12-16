import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmationService, MessageService, SortEvent } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { map, Observable, Subscription } from 'rxjs';

import { Area } from '../../models/area.model';
import { AreasService } from '../../services/areas.service';
import { CrearAreaDialogComponent } from '../../dialogs/crear-area-dialog/crear-area-dialog.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-areas-page',
  standalone: true,
  imports: [
    FormsModule,
    CommonModule,
    ButtonModule,
    TableModule,
    ToastModule,
    TooltipModule,
    InputTextModule,
    ConfirmDialogModule,
    CrearAreaDialogComponent,
    PageHeaderComponent
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './areas-page.component.html',
  styleUrl: './areas-page.component.scss'
})

export default class AreasPageComponent implements OnDestroy {

  esNuevaArea: boolean = false;
  mostrarModalArea: boolean = false;
  areas: Area[] = [];
  areas$: Observable<Area[]>;
  areaSeleccionada: Area = new Area;
  subscripcion: Subscription | undefined;

  constructor(
    private confirmationService: ConfirmationService,
    public areasService: AreasService,
    public cdr: ChangeDetectorRef,
    private messageService: MessageService,
  ) {
    this.areas$ = this.areasService.areas$.pipe(
      map((areas) => [...areas].sort((a, b) => this.compararIds(a.id, b.id)))
    );
  }

  ordenarAreas(event: SortEvent) {
    if (!event.data) {
      return;
    }

    const order = event.order ?? 1;
    event.data.sort((a: Area, b: Area) => {
      if (event.field === 'id') {
        return this.compararIds(a.id, b.id) * order;
      }

      const valorA = (a as unknown as Record<string, unknown>)[event.field ?? ''];
      const valorB = (b as unknown as Record<string, unknown>)[event.field ?? ''];

      if (valorA == null && valorB != null) return -1 * order;
      if (valorA != null && valorB == null) return 1 * order;
      if (valorA == null && valorB == null) return 0;

      return String(valorA).localeCompare(String(valorB), 'es', { numeric: true }) * order;
    });
  }

  private compararIds(idA: unknown, idB: unknown): number {
    const strA = String(idA ?? '').trim();
    const strB = String(idB ?? '').trim();
    const numA = strA !== '' ? Number(strA) : Number.NaN;
    const numB = strB !== '' ? Number(strB) : Number.NaN;

    if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
      return numA - numB;
    }

    return strA.localeCompare(strB, undefined, { numeric: true });
  }

  ngOnDestroy() {
    if (this.subscripcion != undefined) {
      this.subscripcion.unsubscribe();
    }
  }

  abrirModalCrearArea() {
    this.esNuevaArea = true;
    this.mostrarModalArea = true;
  }

  abrirModalEditarArea(area: Area) {
    this.esNuevaArea = false;
    this.mostrarModalArea = true;
    this.areaSeleccionada = area;
  }

  confirmaEliminacion(id: string) {
    this.confirmationService.confirm({
      header: 'Confirmación',
      message: '¿Está seguro que desea eliminar?',
      acceptIcon: 'pi pi-check mr-2',
      rejectIcon: 'pi pi-times mr-2',
      acceptButtonStyleClass: 'btn bg-p-b p-3',
      rejectButtonStyleClass: 'btn btn-light me-3 p-3',
      accept: () => {
        this.eliminarArea(id);
      },
      reject: () => { },
    });
  }

  async eliminarArea(idSucursal: string) {
    await this.areasService.delete(idSucursal);
    this.showMessage('success', 'Success', 'Eliminada correctamente');
  }

  cerrarModalArea() {
    this.mostrarModalArea = false;
    this.areaSeleccionada = new Area;;
  }

  showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }
}
