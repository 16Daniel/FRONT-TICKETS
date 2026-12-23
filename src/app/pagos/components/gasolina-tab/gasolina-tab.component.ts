import { ChangeDetectorRef, Component, NgZone, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';

import { AdminPagosAdicionalesTableComponent } from '../admin-pagos-adicionales-table/admin-pagos-adicionales-table.component';
import { AgregarPagoDialogComponent } from '../../dialogs/agregar-pago-dialog/agregar-pago-dialog.component';
import { FiltroPagosAdicionalesComponent } from '../filtro-pagos-adicionales/filtro-pagos-adicionales.component';
import { GraficaPagosAdicionalesComponent } from '../grafica-pagos-adicionales/grafica-pagos-adicionales.component';
import { PagoAdicional } from '../../interfaces/AdministracionCompra';

@Component({
  selector: 'app-gasolina-tab',
  standalone: true,
  imports: [
    CommonModule,
    AgregarPagoDialogComponent,
    AdminPagosAdicionalesTableComponent,
    FiltroPagosAdicionalesComponent,
    GraficaPagosAdicionalesComponent
  ],
  templateUrl: './gasolina-tab.component.html',
  styleUrl: './gasolina-tab.component.scss',
})
export class GasolinaTabComponent implements OnDestroy {
  public modalAgregar: boolean = false;
  public data: PagoAdicional[] = [];
  public vergrafica: boolean = false;
  private graficaTimeout?: ReturnType<typeof setTimeout>;

  constructor(
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
  ) {}

  ngOnDestroy(): void {
    if (this.graficaTimeout) {
      clearTimeout(this.graficaTimeout);
    }
  }

  abrirModalAgregar() {
    this.modalAgregar = true;
  }

  onResultReceived(datos: PagoAdicional[]) {
    if (this.graficaTimeout) {
      clearTimeout(this.graficaTimeout);
    }

    this.ngZone.run(() => {
      this.vergrafica = false;
      this.data = datos;
      this.cdr.detectChanges();

      if (this.data.length > 0) {
        this.graficaTimeout = setTimeout(() => {
          this.ngZone.run(() => {
            this.vergrafica = true;
            this.cdr.detectChanges();
          });
        }, 100);
      }
    });
  }
}
