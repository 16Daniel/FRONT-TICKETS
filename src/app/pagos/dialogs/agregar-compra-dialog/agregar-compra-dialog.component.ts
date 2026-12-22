import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, Output, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { Timestamp } from '@angular/fire/firestore';
import { TableModule } from 'primeng/table';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import Swal from 'sweetalert2';

import { AdministracionCompra, ArticuloCompra, Proveedor } from '../../interfaces/AdministracionCompra';
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { ShoppingService } from '../../services/shopping.service';
import { ParticipanteChat } from '../../../shared/interfaces/participante-chat.model';

@Component({
  selector: 'app-agregar-compra-dialog',
  standalone: true,
  imports: [CommonModule, DialogModule, FormsModule, DropdownModule, TableModule, ToastModule, TooltipModule],
  providers: [MessageService],
  templateUrl: './agregar-compra-dialog.component.html',
  styleUrl: './agregar-compra-dialog.component.scss',
})
export class AgregarCompraDialogComponent implements OnInit {
  @Output() closeEvent = new EventEmitter<boolean>();
  @Input() visible: boolean = false;
  @Input() catTipoCompra: any[] = [];
  @Input() catProveedores: Proveedor[] = [];
  @Input() sucursales: Sucursal[] = [];
  @Input() catMetodosPago: any[] = [];
  public readonly idAreaAdministracion: string = '13';
  public readonly idRolRegional: string = '8';
  public FormSucursal: Sucursal | undefined;
  public formarticulos: ArticuloCompra[] = [];
  public formArtArticulo: string = '';
  public formArtUds: number | undefined;
  public formArtPrecio: number | undefined;
  public formArtTipo: string = '';
  public formArtLink: string = '';
  public formArtProveedor: string = '';
  public formArtJustificacion: string = '';

  public formRegion: string = '';
  public formDireccion: string = '';
  public formRazonSocial: string = '';
  public formSolicitante: string = '';
  public formMetodoPago: string = '';
  public userdata: Usuario;

  constructor(
    private shopServ: ShoppingService,
    private cdr: ChangeDetectorRef,
    private messageService: MessageService,
    private usuariosService: UsuariosService,
  ) {
    this.userdata = JSON.parse(localStorage.getItem('rwuserdatatk')!);
    this.usuariosService.initListener();
  }

  get esRolRegional(): boolean {
    return String(this.userdata?.idRol ?? '').trim() === this.idRolRegional;
  }

  ngOnInit(): void {
    if (this.userdata.idRol == '2' && !this.esRolRegional) {
      const temp = this.sucursales.filter((x) => String(x.id) == String(this.userdata.idSucursal))[0];
      this.FormSucursal = temp;
    }

    if (this.userdata.idRol == '2' && !this.esRolRegional) {
      this.formArtTipo = '1';
    }

    if (this.userdata.idRol == '1' || this.userdata.idRol == '5') {
      this.catProveedores = this.catProveedores.filter(
        (x) => x.idUsuario == this.userdata.id || x.idArea == this.userdata.idArea,
      );
    } else {
      this.catProveedores = this.catProveedores.filter((x) => x.idUsuario == this.userdata.id);
    }
  }

  agregarArticulo() {
    const tipo = this.catTipoCompra.filter((x) => x.id == this.formArtTipo)[0];
    const proveedor =
      this.formArtProveedor != ''
        ? this.catProveedores.filter((x) => x.id == this.formArtProveedor)[0]
        : undefined;

    if (this.formarticulos.length > 0 && !this.tieneArticuloOnline() && tipo.id == '1') {
      this.showMessage('info', 'Info', 'Solo se pueden agregar artículos del mismo tipo de compra');
      return;
    }

    if (this.formarticulos.length > 0 && !this.tieneArticuloOnline() && proveedor != undefined) {
      if (this.formarticulos[0].idprov != this.formArtProveedor) {
        this.showMessage('info', 'Info', 'Solo se pueden agregar artículos de un mismo proveedor');
        return;
      }
    }

    let nomprov = null;
    let idprov = null;

    if (proveedor != undefined) {
      nomprov = proveedor.razonSocial;
      idprov = proveedor.id;
    }

    this.formarticulos.push({
      art: this.formArtArticulo,
      uds: this.formArtUds!,
      precio: this.formArtPrecio!,
      tipo: tipo.nombre,
      link: this.formArtLink,
      nomprov: nomprov,
      justificacion: this.formArtJustificacion,
      idprov: idprov!,
      idTipo: tipo.id,
      region: this.formRegion,
      idsucursal: this.FormSucursal?.id,
      direccionentrega: this.formDireccion,
    });
    this.formArtArticulo = '';
    this.formArtJustificacion = '';
    this.formArtUds = undefined;
    this.formArtPrecio = undefined;
    this.formArtTipo = '';
    this.formArtLink = '';
    this.formArtProveedor = '';
    this.formDireccion = '';
    this.formRegion = '';
    this.FormSucursal = undefined;

    if (this.userdata.idRol == '2' && !this.esRolRegional) {
      const temp = this.sucursales.filter((x) => String(x.id) == String(this.userdata.idSucursal))[0];
      this.FormSucursal = temp;
    }
  }

  borrarArt(index: number) {
    this.formarticulos.splice(index, 1);
    this.cdr.detectChanges();
  }

  async guardar() {
    const fecha = new Date();
    const nombremes = this.getNombreMes(fecha.getMonth());
    const articulosdata = this.eliminarReferenciasCirculares(this.formarticulos);

    const idsParticipantes = new Set<string>([String(this.userdata.id)]);
    for (const u of this.usuariosService.usuarios) {
      if (!u.eliminado && u.id && String(u.idArea ?? '').trim() === this.idAreaAdministracion) {
        idsParticipantes.add(String(u.id));
      }
      if (
        this.userdata.idRol == '2' &&
        !this.esRolRegional &&
        !u.eliminado &&
        u.id &&
        String(u.idRol ?? '').trim() === this.idRolRegional
      ) {
        idsParticipantes.add(String(u.id));
      }
    }
    const participantesChatData: ParticipanteChat[] = Array.from(idsParticipantes).map(
      (idUsuario) => ({ idUsuario, ultimoComentarioLeido: 0 }),
    );

    let validacionServico = false;
    if (this.esRolRegional || this.userdata.idRol == '2') {
      validacionServico = true;
    }

    const data: AdministracionCompra = {
      idUsuario: this.userdata.id,
      fecha: Timestamp.fromDate(fecha),
      mes: nombremes,
      razonsocial: this.formRazonSocial,
      statuscompra: '1',
      statuspago: '1',
      fechadepago: null,
      fechaEntrega: null,
      palabraclave: '',
      factura: '',
      comprobantePago: '',
      comentarios: [],
      articulos: articulosdata,
      solicitudCancelacion: false,
      participantesChat: participantesChatData,
      solicitante: this.formSolicitante,
      tipoCompra: this.formarticulos[0].idTipo,
      idArea: this.userdata.idArea == undefined ? null : this.userdata.idArea,
      metodoPago: this.formMetodoPago,
      sucursales: this.getDistinctSucursalIds(articulosdata),
      regiones: this.obtenerDistintasRegiones(articulosdata),
      validado: this.userdata.idRol == '2' ? (this.esRolRegional ? 1 : 0) : 1,
      idSucursalSolicitante: this.userdata.idRol == '2' ? this.userdata.idSucursal : null,
      validacionServico: validacionServico,
    };

    try {
      await this.shopServ.AgregarCompra(data);

      this.formRazonSocial = '';
      this.formarticulos = [];
      this.formSolicitante = '';
      this.formMetodoPago = '';

      this.visible = false;
      Swal.fire({
        title: 'Success!',
        text: 'Guardado correctamente!',
        icon: 'success',
      });
    } catch (error) {
      console.log(error);
    }
  }

  getDistinctSucursalIds(articulos: ArticuloCompra[]): string[] {
    const sucursalIds: string[] = [];
    articulos.forEach((articulo) => {
      if (articulo.idsucursal !== null) {
        sucursalIds.push(articulo.idsucursal);
      }
    });
    return Array.from(new Set(sucursalIds));
  }

  obtenerDistintasRegiones(articulos: ArticuloCompra[]): string[] {
    const sucursalIds: string[] = [];
    articulos.forEach((articulo) => {
      if (articulo.region !== null) {
        sucursalIds.push(articulo.region);
      }
    });
    return Array.from(new Set(sucursalIds));
  }

  private eliminarReferenciasCirculares(obj: any): any {
    const seen = new WeakSet();
    return JSON.parse(
      JSON.stringify(obj, (key, value) => {
        if (typeof value === 'object' && value !== null) {
          if (seen.has(value)) {
            return undefined;
          }
          seen.add(value);
        }
        return value;
      }),
    );
  }

  getNombreMes(numeroMes: number): string {
    const meses = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
    ];

    if (numeroMes >= 0 && numeroMes <= 11) {
      return meses[numeroMes];
    }

    return 'Mes inválido';
  }

  onHide() {
    this.closeEvent.emit(false);
  }

  showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  tieneArticuloOnline(): boolean {
    const tipoonline = this.formarticulos.filter((x) => x.idTipo == '1');
    return tipoonline.length > 0;
  }

  cambiartipo() {
    this.formArtLink = '';
    this.formArtProveedor = '';
  }

  obtenerNombreSucursal(idSucursal: string): string {
    let nombre = '';
    const sucursal = this.sucursales.filter((x) => x.id == idSucursal)[0];
    if (sucursal != undefined) {
      nombre = sucursal.nombre;
    }
    return nombre;
  }
}
