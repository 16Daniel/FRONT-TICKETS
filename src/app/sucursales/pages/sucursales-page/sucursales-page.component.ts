import { ChangeDetectorRef, Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Subscription } from 'rxjs';

import { SucursalesService } from '../../services/sucursales.service';
import { Sucursal } from '../../models/sucursal.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { CrearSucursalDialogComponent } from '../../dialogs/crear-sucursal-dialog/crear-sucursal-dialog.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-sucursales-page',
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
    CrearSucursalDialogComponent,
    PageHeaderComponent
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './sucursales-page.component.html',
  styleUrl: './sucursales-page.component.scss'
})

export default class SucursalesPageComponent implements OnInit, OnDestroy {
  usuario: Usuario | null = null;
  esNuevaSucursal: boolean = false;
  mostrarModalSucursal: boolean = false;
  sucursales: Sucursal[] = [];
  sucursalSeleccionada: Sucursal = new Sucursal;
  subscripcion: Subscription | undefined;

  constructor(
    private confirmationService: ConfirmationService,
    private branchesServicce: SucursalesService,
    public cdr: ChangeDetectorRef,
    private messageService: MessageService
  ) { }

  get esRolAdministradorGlobal(): boolean {
    return String(this.usuario?.idRol ?? '').trim() === '1';
  }

  ngOnInit(): void {
    const rawUser = localStorage.getItem('rwuserdatatk');
    if (rawUser) {
      try {
        this.usuario = JSON.parse(rawUser);
      } catch {
        this.usuario = null;
      }
    }
    this.obtenerSucursales();
  }

  ngOnDestroy() {
    if (this.subscripcion != undefined) {
      this.subscripcion.unsubscribe();
    }
  }

  obtenerSucursales = () =>
    this.subscripcion = this.branchesServicce.get().subscribe(result => {
      this.sucursales = result;
      this.cdr.detectChanges();
    }, (error) => {
      console.log(error);
      this.showMessage('error', 'Error', 'Error al procesar la solicitud');
    });

  showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  abrirModalCrearSucursal() {
    this.esNuevaSucursal = true;
    this.mostrarModalSucursal = true;
  }

  abrirModalEditarSucursal(sucursal: Sucursal) {
    this.esNuevaSucursal = false;
    this.mostrarModalSucursal = true;
    this.sucursalSeleccionada = sucursal;
  }

  confirmaEliminacion(sucursal: Sucursal) {
    if (!this.esRolAdministradorGlobal) {
      this.showMessage('warn', 'Acceso restringido', 'Solo el administrador global puede eliminar sucursales.');
      return;
    }

    const nombreSucursal = sucursal?.nombre ? `"${sucursal.nombre}"` : 'esta sucursal';
    this.confirmationService.confirm({
      header: '¿Eliminar sucursal?',
      message: `¿Estás seguro de eliminar ${nombreSucursal}?`,
      icon: 'pi pi-trash',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        if (sucursal?.id != null) {
          this.eliminarSucursal(String(sucursal.id));
        }
      },
      reject: () => { },
    });
  }

  async eliminarSucursal(idSucursal: string) {
    if (!this.esRolAdministradorGlobal) {
      return;
    }
    try {
      await this.branchesServicce.delete(idSucursal);
      this.showMessage('success', 'Eliminado', 'Sucursal eliminada correctamente.');
    } catch (error) {
      console.error('Error al eliminar sucursal:', error);
      this.showMessage('error', 'Error', 'No se pudo eliminar la sucursal.');
    }
  }

  cerrarModalSucursal() {
    this.mostrarModalSucursal = false;
    this.sucursalSeleccionada = new Sucursal;
  }
}
