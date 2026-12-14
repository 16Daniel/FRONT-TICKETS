import { ChangeDetectorRef, Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Subscription } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { DropdownModule } from 'primeng/dropdown';
import { TooltipModule } from 'primeng/tooltip';
import Swal from 'sweetalert2';

import { Usuario } from '../../models/usuario.model';
import { Responsable } from '../../models/responsable.model';
import { Area } from '../../../areas/models/area.model';
import { UsuariosService } from '../../services/usuarios.service';
import { ResponsablesService } from '../../services/responsables.service';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { UsuarioSucursalService } from '../../../sucursales/services/usuario-sucursal.service';
import { CategoriasService } from '../../../tickets/services/categorias.service';
import { RolesService } from '../../../roles/services/roles.service';
import { AreasService } from '../../../areas/services/areas.service';
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { Rol } from '../../../roles/models/rol.model';
import { CrearResponsableDialogComponent } from '../crear-responsable-dialog/crear-responsable-dialog.component';

@Component({
  selector: 'app-crear-usuario-dialog',
  standalone: true,
  imports: [
    DialogModule,
    FormsModule,
    CommonModule,
    DropdownModule,
    TooltipModule,
    CrearResponsableDialogComponent
  ],
  templateUrl: './crear-usuario-dialog.component.html',
  styleUrl: './crear-usuario-dialog.component.scss'
})
export class CrearUsuarioDialogComponent implements OnInit, OnDestroy {
  @Input() mostrarModalCrearUsuario: boolean = false;
  @Output() closeEvent = new EventEmitter<boolean>();
  @Input() usuario: Usuario = new Usuario();
  @Input() esNuevoUsuario: boolean = true;

  sucursales: Sucursal[] | any[] = [];
  roles: Rol[] = [];
  areas: Area[] = [];
  responsablesUsuario: Responsable[] = [];
  mostrarModalResponsable: boolean = false;
  esNuevoResponsable: boolean = true;
  responsableSeleccionado: Responsable = new Responsable();
  regenerandoPinId: string | null = null;
  guardando: boolean = false;
  mostrarPassword: boolean = false;

  usuarioEnSesion: Usuario = {} as Usuario;
  private rolOriginal: string = '';
  private areaOriginal: string = '';
  private areasSub?: Subscription;
  private sucursalesSub?: Subscription;
  private rolesSub?: Subscription;
  private responsablesSub?: Subscription;

  constructor(
    private messageService: MessageService,
    private UsuariosService: UsuariosService,
    private responsablesService: ResponsablesService,
    private cdr: ChangeDetectorRef,
    private branchesService: SucursalesService,
    private usuarioSucursalService: UsuarioSucursalService,
    private categoriasService: CategoriasService,
    private rolesService: RolesService,
    private areasService: AreasService
  ) {
    try {
      const rawUser = localStorage.getItem('rwuserdatatk');
      this.usuarioEnSesion = rawUser ? JSON.parse(rawUser) : ({} as Usuario);
    } catch {
      this.usuarioEnSesion = {} as Usuario;
    }
  }

  get esRolAdministradorGlobal(): boolean {
    return String(this.usuarioEnSesion?.idRol ?? '').trim() === '1';
  }

  get idAreaUsuarioSesion(): string {
    return String(this.usuarioEnSesion?.idArea ?? '').trim();
  }

  get esRolSoporteSeleccionado(): boolean {
    return this.UsuariosService.esRolDeSoporteParaArea(
      this.usuario?.idRol,
      this.usuario?.idArea
    );
  }

  ngOnInit(): void {
    // Clonar para evitar mutar el objeto del componente padre si se cancela el modal
    const base: Usuario = this.usuario ? { ...this.usuario } : new Usuario();
    base.idRol = base.idRol ? String(base.idRol) : '';
    base.idArea = base.idArea ? String(base.idArea) : '';
    base.idSucursal = base.idSucursal ? String(base.idSucursal) : '';

    if (!this.esRolAdministradorGlobal) {
      base.idArea = this.idAreaUsuarioSesion;
    }

    this.usuario = base;

    if (!this.esNuevoUsuario && this.usuario.id) {
      this.cargarResponsablesUsuario();
    }

    this.rolOriginal = this.usuario.idRol;
    this.areaOriginal = this.usuario.idArea;

    this.obtenerAreas();
    this.obtenerSucursales();
    this.obtenerRoles();
    this.cdr.detectChanges();
  }

  ngOnDestroy(): void {
    this.areasSub?.unsubscribe();
    this.sucursalesSub?.unsubscribe();
    this.rolesSub?.unsubscribe();
    this.responsablesSub?.unsubscribe();
  }

  private cargarResponsablesUsuario(): void {
    this.responsablesService.initListener();
    this.responsablesSub?.unsubscribe();
    this.responsablesSub = this.responsablesService.responsables$.subscribe((responsables) => {
      this.responsablesUsuario = responsables
        .filter((r) => !r.eliminado && String(r.idUsuario) === String(this.usuario.id))
        .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
      this.cdr.detectChanges();
    });
  }

  abrirModalAgregarResponsable(): void {
    if (!this.usuario.id || !this.usuario.idSucursal) return;
    const nuevo = new Responsable();
    nuevo.idUsuario = String(this.usuario.id);
    this.responsableSeleccionado = nuevo;
    this.esNuevoResponsable = true;
    this.mostrarModalResponsable = true;
    this.cdr.detectChanges();
  }

  abrirModalEditarResponsable(responsable: Responsable): void {
    this.responsableSeleccionado = { ...responsable };
    this.esNuevoResponsable = false;
    this.mostrarModalResponsable = true;
    this.cdr.detectChanges();
  }

  cerrarModalResponsable(): void {
    this.mostrarModalResponsable = false;
    this.responsableSeleccionado = new Responsable();
    this.cdr.detectChanges();
  }

  obtenerInicialesResponsable(nombre: string): string {
    const partes = (nombre || '').trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return '?';
    if (partes.length === 1) return partes[0].charAt(0).toUpperCase();
    return (partes[0].charAt(0) + partes[1].charAt(0)).toUpperCase();
  }

  async regenerarPinResponsable(responsable: Responsable): Promise<void> {
    if (!responsable.id || this.regenerandoPinId) return;

    const confirmacion = await Swal.fire({
      title: '¿Regenerar PIN?',
      text: `Se generará un nuevo PIN para "${responsable.nombre}" y se enviará a ${responsable.correo}. El PIN anterior dejará de funcionar.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, regenerar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d3152a',
      cancelButtonColor: '#6c757d',
      reverseButtons: true,
      customClass: {
        container: 'swal-topmost',
      },
    });

    if (!confirmacion.isConfirmed) return;

    this.regenerandoPinId = responsable.id;
    this.cdr.detectChanges();

    try {
      const nuevoPin = await this.responsablesService.generarPinUnico();
      await this.responsablesService.update({ pin: nuevoPin }, responsable.id);
      responsable.pin = nuevoPin;
      this.showMessage('success', 'Actualizado', 'PIN regenerado correctamente');

      const nombreSucursal =
        this.sucursales.find(
          (s: any) => String(s.id) === String(this.usuario.idSucursal)
        )?.nombre || '';

      this.responsablesService
        .enviarCorreoPin(responsable, nombreSucursal, nuevoPin)
        .subscribe({
          next: () => {
            this.showMessage('success', 'Éxito', 'Correo enviado correctamente');
          },
          error: (err) => {
            console.error('Error al enviar correo', err);
          },
        });
    } catch (error) {
      console.error('Error al regenerar PIN:', error);
      this.showMessage('error', 'Error', 'No se pudo regenerar el PIN');
    } finally {
      this.regenerandoPinId = null;
      this.cdr.detectChanges();
    }
  }

  async enviar(form: NgForm) {
    if (this.guardando) return;

    if (form.form.status === 'INVALID') {
      Object.values(form.controls).forEach((control) => {
        control.markAsTouched();
      });

      this.showMessage('error', 'Error', 'Campos requeridos incompletos');
      return;
    }

    this.usuario.idArea = this.esRolAdministradorGlobal
      ? (this.usuario.idArea ? String(this.usuario.idArea) : '')
      : this.idAreaUsuarioSesion;
    this.usuario.idSucursal = this.usuario.idSucursal ? String(this.usuario.idSucursal) : '';

    if (this.esNuevoUsuario) {
      await this.guardarAutenticacionFb();
    } else {
      await this.actualizarUsuario();
    }
  }

  /**
   * Guarda al usuario en la autenticación de Firebase y después en Firestore
   */
  async guardarAutenticacionFb() {
    this.guardando = true;
    this.cdr.detectChanges();
    try {
      const uid = await this.UsuariosService.registerAuthFirebaseUser(
        this.usuario.email!,
        this.usuario.password!
      );
      if (uid != null) {
        await this.guardarUsuario(uid);
      }
    } catch (error: any) {
      console.error('Error during registration:', error);
      this.showMessage('error', 'Error', error?.message || error?.toString() || 'No se pudo registrar el usuario');
    } finally {
      this.guardando = false;
      this.cdr.detectChanges();
    }
  }

  /**
   * Guardar al usuario en la colección de usuarios
   */
  async guardarUsuario(uid: string) {
    this.usuario.uid = uid;
    this.usuario.idArea = this.usuario.idArea ? this.usuario.idArea.toString() : '';
    this.usuario.idSucursal = this.usuario.idSucursal ? this.usuario.idSucursal.toString() : '';

    try {
      await this.UsuariosService.create({ ...this.usuario });
      this.closeEvent.emit(false);
      this.showMessage('success', 'Éxito', 'Usuario guardado correctamente');
    } catch (error) {
      console.error('Error al agregar usuario:', error);
      this.showMessage('error', 'Error', 'No se pudo guardar el usuario');
    }
  }

  async actualizarUsuario() {
    this.guardando = true;
    this.cdr.detectChanges();
    this.usuario.idArea = this.usuario.idArea ? this.usuario.idArea.toString() : '';
    this.usuario.idSucursal = this.usuario.idSucursal ? this.usuario.idSucursal.toString() : '';

    try {
      await this.UsuariosService.update(this.usuario.id, { ...this.usuario });

      const eraSoporteDelArea = this.UsuariosService.esRolDeSoporteParaArea(
        this.rolOriginal,
        this.areaOriginal
      );
      const esSoporteAhora = this.UsuariosService.esRolDeSoporteParaArea(
        this.usuario.idRol,
        this.usuario.idArea
      );
      const dejoDeSerAnalistaDelArea =
        eraSoporteDelArea &&
        (!esSoporteAhora || String(this.usuario.idArea) !== this.areaOriginal);

      if (dejoDeSerAnalistaDelArea) {
        await Promise.all([
          this.usuarioSucursalService.quitarRelacionesDeUsuario(
            this.usuario.id,
            'SOPORTE'
          ),
          this.categoriasService.quitarUsuarioDeSoporte(this.usuario.id),
        ]);
      }

      this.closeEvent.emit(false);
      this.showMessage('success', 'Éxito', 'Usuario actualizado correctamente');
    } catch (error) {
      console.error('Error al actualizar el usuario:', error);
      this.showMessage('error', 'Error', 'No se pudo actualizar el usuario');
    } finally {
      this.guardando = false;
      this.cdr.detectChanges();
    }
  }

  onHide() {
    this.closeEvent.emit(false);
  }

  showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  obtenerAreas() {
    this.areasService.initListener();
    this.areasSub = this.areasService.areas$.subscribe((areas: Area[]) => {
      const activas = areas
        .filter((a: Area) => !a.eliminado)
        .map((a: Area) => ({ ...a, id: String(a.id) }));
      this.areas = this.esRolAdministradorGlobal
        ? activas
        : activas.filter((a: Area) => String(a.id) === this.idAreaUsuarioSesion);
      this.cdr.detectChanges();
    });
  }

  obtenerSucursales() {
    this.sucursalesSub = this.branchesService.get().subscribe({
      next: (data) => {
        this.sucursales = data.map((item: any) => ({ nombre: item.nombre, id: item.id.toString() }));
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.log(error);
        this.showMessage('error', 'Error', 'Error al procesar la solicitud');
      },
    });
  }

  obtenerRoles() {
    this.rolesSub = this.rolesService.get().subscribe({
      next: (data) => {
        this.roles = data.map((item: any) => ({
          ...item,
          id: item.id.toString()
        }));
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.log(error);
        this.showMessage('error', 'Error', 'Error al procesar la solicitud');
      },
    });
  }
}
