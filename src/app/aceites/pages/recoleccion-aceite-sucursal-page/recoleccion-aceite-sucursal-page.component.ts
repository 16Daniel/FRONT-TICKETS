import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Timestamp } from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CalendarModule } from 'primeng/calendar';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';

import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { EntregaAceite } from '../../models/aceite.model';
import { AceiteService } from '../../services/aceite.service';

export type TabRecoleccionSucursalId = 'ACEITE' | 'TRAMPA';
export type VistaRecoleccionSucursal = 'PENDIENTES' | 'HISTORIAL';
export type FiltroEstatusHistorial = 'TODO' | 'FINALIZADO' | 'POR_VALIDAR';

@Component({
  selector: 'app-recoleccion-aceite-sucursal-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ToastModule,
    DialogModule,
    CalendarModule,
    ConfirmDialogModule,
    InputNumberModule,
    TooltipModule,
    PageHeaderComponent,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './recoleccion-aceite-sucursal-page.component.html',
  styleUrl: './recoleccion-aceite-sucursal-page.component.scss',
})
export default class RecoleccionAceiteSucursalPageComponent implements OnInit, OnDestroy {
  public entregas: EntregaAceite[] = [];
  public entregasTA: EntregaAceite[] = [];

  public entregasH: EntregaAceite[] = [];
  public entregasHTodas: EntregaAceite[] = [];
  public entregasTAH: EntregaAceite[] = [];
  public entregasTAHTodas: EntregaAceite[] = [];

  public itemEntrega: EntregaAceite | undefined;
  public mostrarModalDevolucion: boolean = false;
  public sucursales: Sucursal[] = [];
  public sucursal: Sucursal | undefined;

  public fechaini: Date = new Date();
  public fechafin: Date = new Date();
  public usuario: Usuario;
  public formCantidad: number = 0;
  public formcomentarios: string = '';
  public loading: boolean = true;
  public loadingHistorial: boolean = false;
  public estatusfiltro: FiltroEstatusHistorial = 'TODO';

  public tabActivo: TabRecoleccionSucursalId = 'ACEITE';
  public vistaActiva: VistaRecoleccionSucursal = 'PENDIENTES';
  public esTrampaModal: boolean = false;

  public readonly tabs: { id: TabRecoleccionSucursalId; label: string; icono: string }[] = [
    { id: 'ACEITE', label: 'RECOLECCIÓN DE ACEITE', icono: 'bx bx-droplet' },
    { id: 'TRAMPA', label: 'RECOLECCIÓN TRAMPA DE GRASA', icono: 'bx bx-filter-alt' },
  ];

  private sucursalesSub?: Subscription;
  private entregasSub?: Subscription;
  private entregasTASub?: Subscription;
  private historialSub?: Subscription;
  private historialTASub?: Subscription;
  private intervaloRef?: ReturnType<typeof setInterval>;

  constructor(
    public aceiteService: AceiteService,
    private confirmationService: ConfirmationService,
    public cdr: ChangeDetectorRef,
    private branchesService: SucursalesService,
    private messageService: MessageService
  ) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
  }

  ngOnInit(): void {
    this.obtenerSucursales();

    this.intervaloRef = setInterval(() => {
      this.consultarPendientesActivos();
    }, 60000);
  }

  ngOnDestroy(): void {
    this.sucursalesSub?.unsubscribe();
    this.entregasSub?.unsubscribe();
    this.entregasTASub?.unsubscribe();
    this.historialSub?.unsubscribe();
    this.historialTASub?.unsubscribe();
    if (this.intervaloRef) {
      clearInterval(this.intervaloRef);
    }
  }

  get entregasActivas(): EntregaAceite[] {
    return this.tabActivo === 'ACEITE' ? this.entregas : this.entregasTA;
  }

  get historialActivo(): EntregaAceite[] {
    return this.tabActivo === 'ACEITE' ? this.entregasH : this.entregasTAH;
  }

  get totalPorValidarPendientes(): number {
    return this.entregasActivas.filter((e) => e.comentariosCedis == null).length;
  }

  get totalRechazadosPendientes(): number {
    return this.entregasActivas.filter((e) => e.comentariosCedis != null).length;
  }

  get totalBajoMetaHistorial(): number {
    return this.historialActivo.filter((e) => e.intercambio == 1).length;
  }

  get totalOptimoHistorial(): number {
    return this.historialActivo.filter((e) => e.intercambio == 2).length;
  }

  get totalFinalizadosHistorial(): number {
    return this.historialActivo.filter((e) => e.status == 3).length;
  }

  cambiarTab(tab: TabRecoleccionSucursalId): void {
    this.tabActivo = tab;
    this.aplicarFiltroHistorial();
    this.cdr.detectChanges();
  }

  cambiarVista(vista: VistaRecoleccionSucursal): void {
    this.vistaActiva = vista;
    this.cdr.detectChanges();
  }

  seleccionarFiltroEstatus(filtro: FiltroEstatusHistorial): void {
    this.estatusfiltro = filtro;
    this.aplicarFiltroHistorial();
    this.cdr.detectChanges();
  }

  showMessage(sev: string, summ: string, det: string): void {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  recargarTodo(): void {
    if (!this.sucursal?.idFront && this.sucursal?.idFront !== 0) {
      this.obtenerSucursales();
      return;
    }
    this.consultarPendientesActivos();
    if (this.vistaActiva === 'HISTORIAL') {
      this.consultarHistorialActivo();
    }
  }

  consultarPendientesActivos(): void {
    this.consultarEntregas();
    this.consultarEntregasTA();
  }

  consultarHistorialActivo(): void {
    if (this.tabActivo === 'ACEITE') {
      this.consultarEntregasH();
    } else {
      this.consultarEntregasTAH();
    }
  }

  consultarEntregas(): void {
    const idFront = this.sucursal?.idFront;
    if (idFront === undefined || idFront === null) return;

    this.entregasSub?.unsubscribe();
    this.entregasSub = this.aceiteService.getEntregas(idFront).subscribe({
      next: (data) => {
        this.entregas = data || [];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error al consultar entregas pendientes:', error);
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  consultarEntregasTA(): void {
    const idFront = this.sucursal?.idFront;
    if (idFront === undefined || idFront === null) return;

    this.entregasTASub?.unsubscribe();
    this.entregasTASub = this.aceiteService.getEntregasTrampaAceite(idFront).subscribe({
      next: (data) => {
        this.entregasTA = data || [];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error al consultar entregas trampa de aceite:', error);
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  consultarEntregasH(): void {
    const idFront = this.sucursal?.idFront;
    if (idFront === undefined || idFront === null) return;

    this.loadingHistorial = true;
    this.historialSub?.unsubscribe();
    this.historialSub = this.aceiteService
      .getEntregasH(idFront, this.fechaini, this.fechafin)
      .subscribe({
        next: (data) => {
          this.entregasHTodas = data || [];
          this.aplicarFiltroHistorial();
          this.loading = false;
          this.loadingHistorial = false;
          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('Error al consultar historial de aceite:', error);
          this.loading = false;
          this.loadingHistorial = false;
          this.showMessage('error', 'Error', 'No se pudo consultar el historial de aceite');
          this.cdr.detectChanges();
        },
      });
  }

  consultarEntregasTAH(): void {
    const idFront = this.sucursal?.idFront;
    if (idFront === undefined || idFront === null) return;

    this.loadingHistorial = true;
    this.historialTASub?.unsubscribe();
    this.historialTASub = this.aceiteService
      .getEntregasTAH(idFront, this.fechaini, this.fechafin)
      .subscribe({
        next: (data) => {
          this.entregasTAHTodas = data || [];
          this.aplicarFiltroHistorial();
          this.loading = false;
          this.loadingHistorial = false;
          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('Error al consultar historial de trampa de grasa:', error);
          this.loading = false;
          this.loadingHistorial = false;
          this.showMessage(
            'error',
            'Error',
            'No se pudo consultar el historial de trampa de grasa'
          );
          this.cdr.detectChanges();
        },
      });
  }

  abrirModalDevolucion(item: EntregaAceite, esTrampa: boolean): void {
    this.itemEntrega = item;
    this.esTrampaModal = esTrampa;
    this.formCantidad = 0;
    this.formcomentarios = '';
    this.mostrarModalDevolucion = true;
  }

  getDate(tsmp: Timestamp | any): Date {
    try {
      const firestoreTimestamp = tsmp;
      return firestoreTimestamp.toDate();
    } catch {
      return tsmp;
    }
  }

  obtenerNombreSucursal(idSucursal: number): string {
    const match = this.sucursales.find((x) => x.idFront == idSucursal);
    return match ? match.nombre : '';
  }

  obtenerSucursales(): void {
    this.loading = true;
    this.sucursalesSub?.unsubscribe();
    this.sucursalesSub = this.branchesService.get().subscribe({
      next: (data) => {
        this.sucursales = data || [];
        this.sucursal = this.obtenerSucursalporId(this.usuario?.idSucursal);
        if (this.sucursal?.idFront !== undefined && this.sucursal?.idFront !== null) {
          this.consultarEntregas();
          this.consultarEntregasTA();
          this.consultarEntregasH();
          this.consultarEntregasTAH();
        } else {
          this.loading = false;
        }
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error al obtener sucursales:', error);
        this.loading = false;
        this.showMessage('error', 'Error', 'No se pudieron cargar los datos de la sucursal');
        this.cdr.detectChanges();
      },
    });
  }

  obtenerSucursalporId(idSucursal: string): Sucursal | undefined {
    return this.sucursales.find((x) => x.id == idSucursal);
  }

  confirmacion(): void {
    if (this.formcomentarios.trim() === '') {
      this.showMessage('warn', 'Atención', 'Favor de agregar un comentario');
      return;
    }

    this.confirmationService.confirm({
      key: 'confirmRecoleccionSucursal',
      header: 'Confirmar registro de recolección',
      message: '¿Está seguro que desea guardar la cantidad ingresada?',
      acceptLabel: 'Aceptar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-check',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        this.actualizarEntrega();
      },
      reject: () => {},
    });
  }

  actualizarEntrega(): void {
    if (!this.itemEntrega) return;

    this.loading = true;
    const peticion$ = this.esTrampaModal
      ? this.aceiteService.ActualizarEntregaTrampaAceite(
          this.itemEntrega.id,
          this.formCantidad,
          this.formcomentarios
        )
      : this.aceiteService.ActualizarEntrega(
          this.itemEntrega.id,
          this.formCantidad,
          this.formcomentarios
        );

    peticion$.subscribe({
      next: () => {
        this.mostrarModalDevolucion = false;
        this.showMessage('success', 'Éxito', 'Guardado correctamente');
        this.formCantidad = 0;
        this.formcomentarios = '';
        this.sucursal = this.obtenerSucursalporId(this.usuario?.idSucursal);
        if (this.esTrampaModal) {
          this.consultarEntregasTA();
          this.consultarEntregasTAH();
        } else {
          this.consultarEntregas();
          this.consultarEntregasH();
        }
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error al actualizar entrega:', error);
        this.loading = false;
        this.showMessage('error', 'Error', 'No se pudo guardar la recolección');
        this.cdr.detectChanges();
      },
    });
  }

  aplicarFiltroHistorial(): void {
    const fuente = this.tabActivo === 'ACEITE' ? this.entregasHTodas : this.entregasTAHTodas;
    let resultado = [...fuente];

    if (this.estatusfiltro === 'FINALIZADO') {
      resultado = fuente.filter((x) => x.status == 3);
    } else if (this.estatusfiltro === 'POR_VALIDAR') {
      resultado = fuente.filter((x) => x.status == 2);
    }

    if (this.tabActivo === 'ACEITE') {
      this.entregasH = resultado;
    } else {
      this.entregasTAH = resultado;
    }
  }
}
