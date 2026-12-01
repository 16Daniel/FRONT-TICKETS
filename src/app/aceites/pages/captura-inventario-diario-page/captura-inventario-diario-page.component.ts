import { ChangeDetectorRef, Component, type OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';

import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { SwalRw } from '../../../shared/helpers/swal-rw.helper';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { UbicacionesInventarioDialogComponent } from '../../../planeacion/dialog/ubicaciones-inventario-dialog/ubicaciones-inventario-dialog.component';
import { Inventario, InvModel } from '../../../planeacion/models/inventario.model';
import { InventarioService } from '../../../planeacion/services/inventario.service';

@Component({
  selector: 'app-captura-inventario-diario',
  standalone: true,
  imports: [
    CommonModule,
    TableModule,
    FormsModule,
    UbicacionesInventarioDialogComponent,
    ConfirmDialogModule,
    ToastModule,
    TooltipModule,
    PageHeaderComponent,
  ],
  providers: [ConfirmationService, MessageService, DatePipe],
  templateUrl: './captura-inventario-diario-page.component.html',
  styleUrl: './captura-inventario-diario-page.component.scss',
})
export default class CapturaInventarioDiarioPageComponent implements OnInit {
  public catArticulos: Inventario[] = [];
  public catArticulosTodo: Inventario[] = [];
  public filtroArticulo: string = '';
  public usuario: Usuario;
  public modalubicaciones: boolean = false;
  public idSucursal: number | undefined;
  public codArticulo: number = 0;
  public descripcion: string = '';
  public jdata: string | null;
  public capturarInv: boolean = false;
  public itemumedida: string = '';
  public today = new Date();
  public createDate = '';
  public turnoMatutino: boolean = false;
  public itemAGuardar: Inventario | undefined;

  constructor(
    private invServ: InventarioService,
    private cdr: ChangeDetectorRef,
    private confirmationService: ConfirmationService,
    private messageService: MessageService,
    public datepipe: DatePipe,
  ) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
    this.idSucursal = 2; // pruebas
    const nombreItem = 'rwtkInventarioUbicaciones' + this.idSucursal;
    this.jdata = localStorage.getItem(nombreItem);
  }

  ngOnInit(): void {
    this.validarCaptura();
  }

  get totalCapturados(): number {
    return this.catArticulos.filter((x) => this.getCaptura(x.codarticulo) > 0).length;
  }

  get totalSinCaptura(): number {
    return this.catArticulos.length - this.totalCapturados;
  }

  validarCaptura(): void {
    SwalRw.loading({
      badge: 'Verificando',
      title: 'Validando horario',
      text: 'Consultando disponibilidad de captura...',
    });

    this.invServ.validarCaptura(this.idSucursal!).subscribe({
      next: (data) => {
        const invTeorico: boolean = data.capturarInv;
        if (
          (invTeorico && this.validarHorario(7, 0, 11, 0)) ||
          (invTeorico == false && this.validarHorario(22, 0, 1, 0))
        ) {
          this.obtenerArticulos();
          this.capturarInv = true;
        } else {
          this.capturarInv = false;
          SwalRw.close();
          this.cdr.detectChanges();
        }

        this.capturarInv = true;
        this.obtenerArticulos();
      },
      error: (error) => {
        console.error(error);
        SwalRw.close();
        SwalRw.alert({
          variant: 'critical',
          badge: 'Error',
          title: 'Error al validar',
          htmlMessage: 'Error al procesar la solicitud.',
        });
      },
    });
  }

  obtenerArticulos(): void {
    SwalRw.loading({
      badge: 'Consultando',
      title: 'Cargando artículos',
      text: 'Obteniendo lista de artículos por inventariar...',
    });

    const request$ =
      this.turnoMatutino == true
        ? this.invServ.obtenerArticulos(this.idSucursal!)
        : this.invServ.obtenerArticulosV(this.idSucursal!);

    request$.subscribe({
      next: (data) => {
        for (const item of data) {
          item.validado = false;
          item.intentos = 0;
        }
        this.catArticulosTodo = data;
        this.filtrararticulo();
        SwalRw.close();
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error(error);
        SwalRw.close();
        SwalRw.alert({
          variant: 'critical',
          badge: 'Error',
          title: 'Error de carga',
          htmlMessage: 'Error al obtener los artículos.',
        });
      },
    });
  }

  filtrararticulo(): void {
    if (this.filtroArticulo.trim() !== '') {
      const term = this.filtroArticulo.toLocaleLowerCase().trim();
      this.catArticulos = this.catArticulosTodo.filter((x) =>
        x.descripcion.toLocaleLowerCase().includes(term)
      );
    } else {
      this.catArticulos = [...this.catArticulosTodo];
    }
    this.catArticulos.sort((a: any, b: any) => a.orden - b.orden);
  }

  abrirModalUbicaciones(codart: number, nombre: string, umedida: string): void {
    this.codArticulo = codart;
    this.descripcion = nombre;
    this.itemumedida = umedida;
    this.modalubicaciones = true;
  }

  getCaptura(codArt: number): number {
    let total = 0;
    if (this.jdata != null) {
      const ubicaciones: any[] = JSON.parse(this.jdata);
      for (const item of ubicaciones.filter((x) => x.codArticulo == codArt)) {
        total += Number(item.uds) || 0;
      }
    }
    return total;
  }

  actualizarUbicaciones(): void {
    const nombreItem = 'rwtkInventarioUbicaciones' + this.idSucursal;
    this.jdata = localStorage.getItem(nombreItem);
    this.cdr.detectChanges();
  }

  ConfirmarGuardar(item: Inventario): void {
    this.itemAGuardar = item;
    this.confirmationService.confirm({
      key: 'confirmCapturaInventario',
      header: '¿Guardar inventario?',
      message: 'Antes de guardar favor de validar que el inventario capturado sea el correcto, ¿desea continuar?',
      acceptLabel: 'Sí, guardar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-check',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        this.obtenerDiferencia(item);
      },
      reject: () => {
        this.itemAGuardar = undefined;
      },
    });
  }

  obtenerDiferencia(itemReg: Inventario): void {
    SwalRw.loading({
      badge: 'Guardando',
      title: 'Validando y guardando',
      text: 'Registrando captura de inventario...',
    });

    const captura = this.getCaptura(itemReg.codarticulo);
    const validar$ = this.turnoMatutino
      ? this.invServ.validarStock(this.idSucursal!, itemReg.codarticulo, captura.toString())
      : this.invServ.validarStockV(this.idSucursal!, itemReg.codarticulo, captura.toString());

    validar$.subscribe({
      next: (data) => {
        itemReg.diferencia = data.message;
        itemReg.invInicial = (Number(data.message) - captura) * -1;
        this.Guardar(itemReg);
      },
      error: (error) => {
        console.error(error);
        this.itemAGuardar = undefined;
        SwalRw.close();
        SwalRw.alert({
          variant: 'critical',
          badge: 'Error',
          title: 'Error al validar',
          htmlMessage: 'Error al validar el inventario del artículo.',
        });
      },
    });
  }

  Guardar(item: Inventario): void {
    const captura = this.getCaptura(item.codarticulo);
    const regularizar$ = this.turnoMatutino
      ? this.invServ.regularizar(item.codarticulo, item.codalmacen, captura)
      : this.invServ.regularizarV(item.codarticulo, item.codalmacen, captura);

    regularizar$.subscribe({
      next: () => {
        this.guardarInv(item);
      },
      error: (error) => {
        console.error(error);
        this.itemAGuardar = undefined;
        SwalRw.close();
        SwalRw.alert({
          variant: 'critical',
          badge: 'Error',
          title: 'Error al regularizar',
          htmlMessage: 'Error al regularizar el inventario.',
        });
      },
    });
  }

  guardarInv(item: Inventario): void {
    this.formartDate();
    const captura = this.getCaptura(item.codarticulo);
    const data: InvModel = {
      branch: this.idSucursal!,
      invInicial: captura - item.diferencia!,
      invReg: captura,
      diferencia: item.diferencia!,
      intentos: 1,
      articulo: item.descripcion,
      createdBy: 21,
      createdDate: this.createDate,
      updatedBy: 21,
      updatedDate: this.createDate,
    };

    this.invServ.addInventario(data).subscribe({
      next: () => {
        SwalRw.close();
        this.itemAGuardar = undefined;
        this.eliminarUbicaciones(item.codarticulo);
        this.actualizarUbicaciones();
        this.messageService.add({
          severity: 'success',
          summary: 'Correcto',
          detail: 'Guardado correctamente',
        });
        this.obtenerArticulos();
      },
      error: (error) => {
        console.error(error);
        this.itemAGuardar = undefined;
        SwalRw.close();
        SwalRw.alert({
          variant: 'critical',
          badge: 'Error',
          title: 'Error al guardar',
          htmlMessage: 'Error al registrar el inventario.',
        });
      },
    });
  }

  eliminarUbicaciones(codArt: number): void {
    const nombreItem = 'rwtkInventarioUbicaciones' + this.idSucursal;
    const jdata = localStorage.getItem(nombreItem);
    if (jdata != null) {
      let ubicacionesActuales: any[] = JSON.parse(jdata);
      ubicacionesActuales = ubicacionesActuales.filter((x) => x.codArticulo != codArt);
      localStorage.setItem(nombreItem, JSON.stringify(ubicacionesActuales));
    }
  }

  formartDate(): void {
    const timeHour = this.today.getHours().toString().padStart(2, '0');
    const timeMin = this.today.getMinutes().toString().padStart(2, '0');
    const date = this.datepipe.transform(this.today, 'yyyy-MM-dd');
    this.createDate = `${date}T${timeHour}:${timeMin}:00`;
  }

  validarHorario(
    horaInicio: number,
    minutoInicio: number,
    horaFin: number,
    minutoFin: number,
    horaEspecifica?: Date,
  ): boolean {
    const ahora = horaEspecifica || new Date();
    const minutosActuales = ahora.getHours() * 60 + ahora.getMinutes();

    const inicioMinutos = horaInicio * 60 + minutoInicio;
    const finMinutos = horaFin * 60 + minutoFin;

    if (inicioMinutos < finMinutos) {
      return minutosActuales >= inicioMinutos && minutosActuales < finMinutos;
    }

    return minutosActuales >= inicioMinutos || minutosActuales < finMinutos;
  }
}
