import { ChangeDetectorRef, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { CalendarModule } from 'primeng/calendar';
import { TableModule } from 'primeng/table';
import { MessageService } from 'primeng/api';

import { Usuario } from '../../../usuarios/models/usuario.model';
import { MaintenanceMtooService } from '../../services/maintenance-mtto.service';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { MantenimientoMtto } from '../../models/mantenimiento-mtto.model';
import { TablaMantenimientosMantenimientoComponent } from '../../components/tabla-mantenimientos-mantenimiento/tabla-mantenimientos-mantenimiento.component';

@Component({
  selector: 'app-historial-visitas-mantenimiento-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    CalendarModule,
    TableModule,
    TablaMantenimientosMantenimientoComponent
  ],
  templateUrl: './historial-visitas-mantenimiento-dialog.component.html',
  styleUrl: './historial-visitas-mantenimiento-dialog.component.scss'
})
export class HistorialVisitasMantenimientoDialogComponent {
  @Input() showModalHistorialMantenimientos: boolean = false;
  @Output() closeEvent = new EventEmitter<boolean>();

  fechaInicio: Date = new Date();
  fechaFin: Date = new Date();
  mantenimientos: MantenimientoMtto[] = [];
  usuario: Usuario;
  idSucursal: string;
  usuariosHelp: Usuario[] = [];
  mostrarModalDetalleMantenimeinto: boolean = false;
  mantenimiento: MantenimientoMtto | any;
  paginaCargaPrimeraVez: boolean = true;

  constructor(private maintenanceService: MaintenanceMtooService,
    private messageService: MessageService,
    private UsuariosService: UsuariosService,
    private cdr: ChangeDetectorRef,
  ) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
    this.idSucursal = this.usuario.idSucursal;
    if (this.idSucursal) {
      this.obtenerUltimoMantenimiento();
    }
    this.obtenerUsuariosHelp();
  }

  onHide() {
    this.closeEvent.emit(); // Cerrar modal
  }

  showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  obtenerUsuariosHelp() {
    this.UsuariosService.usuarios$.subscribe(usuarios => this.usuariosHelp = usuarios);
  }

  obtenerUltimoMantenimiento() {
    this.maintenanceService.getLastMaintenanceByBranch(this.idSucursal).subscribe(result => {
      this.mantenimientos = result;
    })
  }

  buscar() {
    this.paginaCargaPrimeraVez = false;
    this.obtenerMantenimientosPorSucursal(this.idSucursal);
  }

  async obtenerMantenimientosPorSucursal(idSucursal: string): Promise<void> {
    this.maintenanceService.getHistorialMantenimeintos(
      this.fechaInicio,
      this.fechaFin,
      idSucursal,
      (mantenimientos: any) => {
        if (mantenimientos) {
          this.mantenimientos = mantenimientos; this.cdr.detectChanges();
        }
        else
          if (!this.paginaCargaPrimeraVez) this.showMessage('warn', 'Atención!', 'No se encontró información');
      }
    );
  }

  abrirModalDetalleMantenimiento(mantenimiento: MantenimientoMtto | any) {
    this.mantenimiento = mantenimiento;
    this.mostrarModalDetalleMantenimeinto = true;
  }
}
