import { CommonModule } from '@angular/common';
import { Component, ChangeDetectorRef, OnDestroy, OnInit } from '@angular/core';
import { MessageService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { InputTextModule } from 'primeng/inputtext';
import { Subscription } from 'rxjs';

import { Usuario } from '../../models/usuario.model';
import { DocumentsService } from '../../../shared/services/documents.service';
import { UsuariosService } from '../../services/usuarios.service';
import { RolesService } from '../../../roles/services/roles.service';
import { Rol } from '../../../roles/models/rol.model';
import { CrearUsuarioDialogComponent } from '../../dialogs/crear-usuario-dialog/crear-usuario-dialog.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

import { Area } from '../../../areas/models/area.model';
import { AreasService } from '../../../areas/services/areas.service';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { UsuarioSucursalService } from '../../../sucursales/services/usuario-sucursal.service';
import { Categoria } from '../../../tickets/models/categoria.model';
import { CategoriasService } from '../../../tickets/services/categorias.service';
import {
  CategoriaAsignadaUsuario,
  obtenerCategoriasAsignadasPorUsuario,
} from '../../../tickets/helpers/arbol-categorias.helper';

@Component({
  selector: 'app-usuarios-page',
  standalone: true,
  imports: [
    CommonModule,
    DialogModule,
    ToastModule,
    ConfirmDialogModule,
    TableModule,
    TooltipModule,
    InputTextModule,
    CrearUsuarioDialogComponent,
    PageHeaderComponent
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './usuarios-page.component.html',
  styleUrl: './usuarios-page.component.scss'
})

export default class UsuariosPageComponent implements OnDestroy, OnInit {
  readonly String = String;
  mostrarModalUsuario: boolean = false;
  mostrarModalSucursales: boolean = false;
  tabModalAsignaciones: 'sucursales' | 'categorias' = 'sucursales';
  usuarioSucursalesModal: Usuario | null = null;
  sucursalesModalLista: { idSucursal: string; nombre: string; esPrincipal: boolean }[] = [];
  categoriasModalLista: CategoriaAsignadaUsuario[] = [];
  actualizar: boolean = false;
  usuarios: Usuario[] = [];
  usuariosFiltrados: Usuario[] = [];
  usuariosel: Usuario | undefined;
  roles: Rol[] = [];
  categorias: Categoria[] = [];
  usuarioSeleccionado: Usuario | any = new Usuario;
  esNuevoUsuario: boolean = false;
  subscripcionUsuarios: Subscription | undefined;
  private subscripcionAreas?: Subscription;
  private subscripcionSucursales?: Subscription;
  private subscripcionSoporte?: Subscription;
  private subscripcionCategorias?: Subscription;
  private subscripcionRoles?: Subscription;
  private unsubscribe!: () => void;

  areas: Area[] = [];
  sucursalesMap: Record<string, string> = {};
  areaSeleccionadaId: string = 'sin-area';
  confirmDialogTipo: 'eliminar' | 'desbloquear' = 'eliminar';

  usuario: Usuario;

  constructor(
    public documentsService: DocumentsService,
    private messageService: MessageService,
    public cdr: ChangeDetectorRef,
    private confirmationService: ConfirmationService,
    private UsuariosService: UsuariosService,
    private rolesService: RolesService,
    private areasService: AreasService,
    private branchesService: SucursalesService,
    private usuarioSucursalService: UsuarioSucursalService,
    private categoriasService: CategoriasService
  ) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk')!);
  }

  ngOnInit(): void {
    if (!this.esRolAdministradorGlobal) {
      this.areaSeleccionadaId = this.idAreaUsuarioSesion;
    }

    this.subscripcionUsuarios = this.UsuariosService.usuarios$.subscribe(usuarios => {
      this.usuarios = usuarios.filter(u => !u.eliminado);
      if (!this.esRolAdministradorGlobal) {
        this.usuarios = this.usuarios.filter(
          (x) => String(x.idArea ?? '').trim() === this.idAreaUsuarioSesion
        );
      }
      this.asegurarAreaSeleccionadaValida();
      this.aplicarFiltroArea();
    });
    this.cargarAreas();
    this.cargarSucursales();
    this.cargarSoporteSucursales();
    this.cargarCategorias();
    this.obtenerRoles();
  }

  private cargarCategorias(): void {
    const idArea = this.esRolAdministradorGlobal
      ? undefined
      : this.idAreaUsuarioSesion || undefined;
    this.subscripcionCategorias = this.categoriasService.get(idArea).subscribe((cats) => {
      this.categorias = cats;
      this.actualizarSucursalesModal();
      this.cdr.detectChanges();
    });
  }

  private cargarSucursales(): void {
    this.subscripcionSucursales = this.branchesService.get().subscribe((sucursales) => {
      const mapa: Record<string, string> = {};
      for (const s of sucursales) {
        mapa[String(s.id)] = s.nombre;
      }
      this.sucursalesMap = mapa;
      this.actualizarSucursalesModal();
      this.cdr.detectChanges();
    });
  }

  private cargarSoporteSucursales(): void {
    this.subscripcionSoporte = this.usuarioSucursalService.usuarioSucursal$.subscribe(() => {
      this.actualizarSucursalesModal();
      this.cdr.detectChanges();
    });
  }

  private cargarAreas(): void {
    this.subscripcionAreas = this.areasService.areas$.subscribe((areas: Area[]) => {
      this.areas = areas.filter((a: Area) => !a.eliminado);
      this.asegurarAreaSeleccionadaValida();
      this.aplicarFiltroArea();
      this.cdr.detectChanges();
    });
  }

  get esRolAdministradorGlobal(): boolean {
    return String(this.usuario?.idRol ?? '').trim() === '1';
  }

  get idAreaUsuarioSesion(): string {
    return String(this.usuario?.idArea ?? '').trim();
  }

  get areasVisibles(): Area[] {
    if (this.esRolAdministradorGlobal) {
      return this.areas;
    }
    return this.areas.filter((a: Area) => String(a.id) === this.idAreaUsuarioSesion);
  }

  private esUsuarioSinArea(u: Usuario): boolean {
    return !u.idArea || String(u.idArea) === '0' || String(u.idArea) === '';
  }

  get tieneUsuariosSinArea(): boolean {
    return this.esRolAdministradorGlobal && this.usuarios.some(u => this.esUsuarioSinArea(u));
  }

  private asegurarAreaSeleccionadaValida(): void {
    if (!this.esRolAdministradorGlobal) {
      this.areaSeleccionadaId = this.idAreaUsuarioSesion;
      return;
    }

    if (this.areaSeleccionadaId === 'sin-area' && !this.tieneUsuariosSinArea && this.areas.length > 0) {
      this.areaSeleccionadaId = String(this.areas[0].id);
      return;
    }
    if (this.areaSeleccionadaId !== 'sin-area' && this.areas.length > 0 && !this.areas.some((a: Area) => String(a.id) === this.areaSeleccionadaId)) {
      this.areaSeleccionadaId = this.tieneUsuariosSinArea ? 'sin-area' : String(this.areas[0].id);
    }
  }

  cambiarArea(areaId: string | number): void {
    if (!this.esRolAdministradorGlobal) {
      this.areaSeleccionadaId = this.idAreaUsuarioSesion;
      this.aplicarFiltroArea();
      return;
    }
    this.areaSeleccionadaId = String(areaId);
    this.aplicarFiltroArea();
  }

  aplicarFiltroArea(): void {
    if (this.areaSeleccionadaId === 'sin-area') {
      this.usuariosFiltrados = this.usuarios.filter(u => this.esUsuarioSinArea(u));
    } else {
      this.usuariosFiltrados = this.usuarios.filter(u => String(u.idArea) === this.areaSeleccionadaId);
    }
    this.cdr.detectChanges();
  }

  ngOnDestroy() {
    if (this.subscripcionUsuarios != undefined) {
      this.subscripcionUsuarios.unsubscribe();
    }
    if (this.subscripcionAreas) {
      this.subscripcionAreas.unsubscribe();
    }
    if (this.subscripcionSucursales) {
      this.subscripcionSucursales.unsubscribe();
    }
    if (this.subscripcionSoporte) {
      this.subscripcionSoporte.unsubscribe();
    }
    if (this.subscripcionCategorias) {
      this.subscripcionCategorias.unsubscribe();
    }
    if (this.subscripcionRoles) {
      this.subscripcionRoles.unsubscribe();
    }
    if (this.unsubscribe) {
      this.unsubscribe();
    }
  }

  esUsuarioSoporte(usuario: Usuario): boolean {
    return this.UsuariosService.esUsuarioDeSoporte(usuario);
  }

  obtenerSucursalesSoporte(usuario: Usuario): string[] {
    if (!this.esUsuarioSoporte(usuario) || !usuario.id) return [];
    const ids = this.usuarioSucursalService.obtenerSucursalesPorUsuario(
      'SOPORTE',
      String(usuario.id),
      usuario.idArea
    );
    return ids
      .map((id) => this.sucursalesMap[id] || `Sucursal #${id}`)
      .sort((a, b) => a.localeCompare(b));
  }

  obtenerTooltipSoporte(usuario: Usuario): string {
    if (!this.esUsuarioSoporte(usuario) || !usuario.id) {
      return 'Sin sucursales de soporte asignadas';
    }
    const detalle = this.usuarioSucursalService.obtenerDetalleSucursalesPorUsuario(
      'SOPORTE',
      String(usuario.id),
      usuario.idArea
    );
    if (detalle.length === 0) {
      return 'Sin sucursales de soporte asignadas';
    }
    return detalle
      .map((item) => {
        const nombre = this.sucursalesMap[item.idSucursal] || `Sucursal #${item.idSucursal}`;
        return item.esPrincipal ? `${nombre} (Principal)` : nombre;
      })
      .sort((a, b) => a.localeCompare(b))
      .join(', ');
  }

  abrirModalSucursalesAsignadas(usuario: Usuario): void {
    this.usuarioSucursalesModal = usuario;
    this.tabModalAsignaciones = 'sucursales';
    this.actualizarSucursalesModal();
    this.mostrarModalSucursales = true;
    this.cdr.detectChanges();
  }

  cerrarModalSucursales(): void {
    this.mostrarModalSucursales = false;
    this.tabModalAsignaciones = 'sucursales';
    this.usuarioSucursalesModal = null;
    this.sucursalesModalLista = [];
    this.categoriasModalLista = [];
  }

  private actualizarSucursalesModal(): void {
    if (!this.usuarioSucursalesModal?.id) {
      this.sucursalesModalLista = [];
      this.categoriasModalLista = [];
      return;
    }
    const detalle = this.usuarioSucursalService.obtenerDetalleSucursalesPorUsuario(
      'SOPORTE',
      String(this.usuarioSucursalesModal.id),
      this.usuarioSucursalesModal.idArea
    );
    this.sucursalesModalLista = detalle
      .map((item) => ({
        idSucursal: item.idSucursal,
        nombre: this.sucursalesMap[item.idSucursal] || `Sucursal #${item.idSucursal}`,
        esPrincipal: item.esPrincipal,
      }))
      .sort((a, b) => {
        if (a.esPrincipal !== b.esPrincipal) return a.esPrincipal ? -1 : 1;
        return a.nombre.localeCompare(b.nombre);
      });

    this.categoriasModalLista = obtenerCategoriasAsignadasPorUsuario(
      this.categorias,
      String(this.usuarioSucursalesModal.id),
      this.usuarioSucursalesModal.idArea
    );
  }

  obtenerNombreArea(idArea: string | number | undefined): string {
    if (!idArea) return 'Sin área';
    const area = this.areas.find((a) => String(a.id) === String(idArea));
    return area ? area.nombre : 'Sin área';
  }

  abrirModalCrearUsuario() {
    this.esNuevoUsuario = true;
    this.mostrarModalUsuario = true;
  }

  showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  obtenerNombreRol(idRol: string): string {
    let name = '';
    let rol = this.roles.filter((x) => x.id == idRol);
    if (rol.length > 0) {
      name = rol[0].nombre;
    }
    return name;
  }

  confirmaEliminacion(id: string | any) {
    this.confirmDialogTipo = 'eliminar';
    this.confirmationService.confirm({
      header: '¿Eliminar usuario?',
      message: '¿Está seguro que desea eliminar este usuario?',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        this.eliminarUsuario(id);
      },
      reject: () => { },
    });
  }

  abrirModalEditarUsuario(usuario: Usuario) {
    this.esNuevoUsuario = false;
    this.usuarioSeleccionado = { ...usuario };
    this.mostrarModalUsuario = true;
  }

  async eliminarUsuario(idu: string) {
    try {
      await this.UsuariosService.updateUserDeletedStatus(idu, true);
      await Promise.all([
        this.usuarioSucursalService.quitarRelacionesDeUsuario(idu),
        this.categoriasService.quitarUsuarioDeSoporte(idu),
      ]);
      this.showMessage('success', 'Success', 'Eliminado correctamente');
    } catch (error) {
      console.error('Error al eliminar usuario:', error);
      this.showMessage('error', 'Error', 'No se pudo eliminar el usuario');
    }
  }

  confirmaDesbloqueo(usuario: Usuario) {
    const nombreCompleto = `${usuario.nombre} ${usuario.apellidoP} ${usuario.apellidoM}`.trim();
    this.confirmDialogTipo = 'desbloquear';
    this.confirmationService.confirm({
      header: '¿Desbloquear usuario?',
      message: `¿Está seguro que desea desbloquear a "${nombreCompleto || usuario.email}"?`,
      acceptLabel: 'Sí, desbloquear',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-lock-open',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        this.desbloquearUsuario(usuario);
      },
      reject: () => { },
    });
  }

  async desbloquearUsuario(usuario: Usuario) {
    try {
      await this.UsuariosService.updateUserPinAttempts(usuario.id, 0, false);
      this.showMessage('success', 'Usuario desbloqueado', 'El usuario fue desbloqueado y sus intentos se reiniciaron.');
    } catch (error) {
      console.error('Error al desbloquear usuario:', error);
      this.showMessage('error', 'Error', 'No se pudo desbloquear el usuario');
    }
  }

  obtenerRoles() {
    this.subscripcionRoles = this.rolesService.get().subscribe({
      next: (data) => {
        this.roles = data;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.log(error);
        this.showMessage('error', 'Error', 'Error al procesar la solicitud');
      },
    });
  }

  cerrarModalUsuario() {
    this.mostrarModalUsuario = false;
    this.usuarioSeleccionado = new Usuario;
  }
}
