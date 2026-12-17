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

  confirmaEliminacion(area: Area) {
    const nombreArea = area?.nombre ? `"${area.nombre}"` : 'esta área';
    this.confirmationService.confirm({
      header: '¿Eliminar área?',
      message: `¿Está seguro que desea eliminar ${nombreArea}?`,
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        if (area?.id != null) {
          this.eliminarArea(String(area.id));
        }
      },
      reject: () => { },
    });
  }

  async eliminarArea(idArea: string) {
    try {
      await this.areasService.delete(idArea);
      this.showMessage('success', 'Eliminado', 'Área eliminada correctamente.');
    } catch (error) {
      console.error('Error al eliminar área:', error);
      this.showMessage('error', 'Error', 'No se pudo eliminar el área.');
    }
  }

  cerrarModalArea() {
    this.mostrarModalArea = false;
    this.areaSeleccionada = new Area;;
  }

  showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }
}
