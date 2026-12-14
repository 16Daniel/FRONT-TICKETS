import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Subscription } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { MultiSelectModule } from 'primeng/multiselect';
import { TooltipModule } from 'primeng/tooltip';

import { Usuario } from '../../../usuarios/models/usuario.model';
import { Area } from '../../../areas/models/area.model';
import { AreasService } from '../../../areas/services/areas.service';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { UsuarioSucursalService } from '../../../sucursales/services/usuario-sucursal.service';
import { Sucursal } from '../../models/sucursal.model';

interface BorradorSoporteArea {
  idsUsuarios: string[];
  idResponsable: string;
}

@Component({
  selector: 'app-crear-sucursal-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, MultiSelectModule, TooltipModule],
  templateUrl: './crear-sucursal-dialog.component.html',
  styleUrl: './crear-sucursal-dialog.component.scss'
})
export class CrearSucursalDialogComponent implements OnInit, OnDestroy {
  readonly String = String;
  @Input() mostrarModalCrearSucursal: boolean = false;
  @Output() closeEvent = new EventEmitter<boolean>();
  @Input() sucursal: Sucursal | any;
  @Input() esNuevaSucursal: boolean = true;
  @Input() areaInicialId: string = '';

  idSucursalEditar: string = '';
  usuario: Usuario = {} as Usuario;
  cargandoId: boolean = false;
  guardando: boolean = false;

  areas: Area[] = [];
  areaSoporteSeleccionadaId: string = '';
  analistasPorArea: Record<string, { id: string; nombreCompleto: string }[]> = {};
  analistasNombreMap: Record<string, string> = {};
  soporteBorradorPorArea: Record<string, BorradorSoporteArea> = {};
  private usuariosSoporte: Usuario[] = [];
  private areasModificadas = new Set<string>();

  private areasSub?: Subscription;
  private usuariosSub?: Subscription;
  private soporteSub?: Subscription;

  constructor(
    private messageService: MessageService,
    private cdr: ChangeDetectorRef,
    private branchesService: SucursalesService,
    private areasService: AreasService,
    private usuariosService: UsuariosService,
    private usuarioSucursalService: UsuarioSucursalService
  ) {
    try {
      const rawUser = localStorage.getItem('rwuserdatatk');
      this.usuario = rawUser ? JSON.parse(rawUser) : ({} as Usuario);
    } catch {
      this.usuario = {} as Usuario;
    }
  }

  async ngOnInit() {
    // Clonar para evitar mutar el objeto del componente padre si se cancela el modal
    const base = this.sucursal ? { ...this.sucursal } : {};
    base.activoMantenimientos = Array.isArray(base.activoMantenimientos)
      ? Array.from(new Set(base.activoMantenimientos.map((id: any) => String(id))))
      : [];
    this.sucursal = base;

    if (!this.esNuevaSucursal && this.sucursal?.id != null) {
      this.idSucursalEditar = String(this.sucursal.id);
    }

    this.cargarAreas();
    this.cargarUsuarios();
    this.cargarSoporteExistente();

    if (this.esNuevaSucursal) {
      this.cargandoId = true;
      this.cdr.detectChanges();
      try {
        this.sucursal.id = await this.branchesService.obtenerSecuencial();
      } catch (error) {
        console.error('Error al obtener ID secuencial de sucursal:', error);
        this.showMessage('error', 'Error', 'No se pudo generar el ID de la sucursal');
      } finally {
        this.cargandoId = false;
        this.cdr.detectChanges();
      }
    }
  }

  ngOnDestroy(): void {
    this.areasSub?.unsubscribe();
    this.usuariosSub?.unsubscribe();
    this.soporteSub?.unsubscribe();
  }

  get esRolAdministradorGlobal(): boolean {
    return String(this.usuario?.idRol ?? '').trim() === '1';
  }

  get idAreaUsuarioSesion(): string {
    return String(this.usuario?.idArea ?? '').trim();
  }

  private cargarAreas(): void {
    this.areasService.initListener();
    this.areasSub = this.areasService.areas$.subscribe((areas: Area[]) => {
      let areasActivas = areas.filter((a: Area) => !a.eliminado);
      if (!this.esRolAdministradorGlobal) {
        areasActivas = areasActivas.filter(
          (a: Area) => String(a.id) === this.idAreaUsuarioSesion
        );
      }
      this.areas = areasActivas;

      if (this.areas.length > 0 && !this.areas.some((a) => String(a.id) === this.areaSoporteSeleccionadaId)) {
        const existeInicial = this.areaInicialId && this.areas.some((a) => String(a.id) === String(this.areaInicialId));
        this.areaSoporteSeleccionadaId = existeInicial
          ? String(this.areaInicialId)
          : String(this.areas[0].id);
      }

      this.reconstruirAnalistasPorArea();
      this.sincronizarBorradoresNoModificados();
      this.cdr.detectChanges();
    });
  }

  private cargarUsuarios(): void {
    this.usuariosSub = this.usuariosService.obtenerUsuariosSoporte().subscribe((usuarios) => {
      this.usuariosSoporte = usuarios;
      this.reconstruirAnalistasPorArea();
      this.sincronizarBorradoresNoModificados();
      this.cdr.detectChanges();
    });
  }

  private cargarSoporteExistente(): void {
    this.soporteSub = this.usuarioSucursalService.usuarioSucursal$.subscribe(() => {
      this.sincronizarBorradoresNoModificados();
      this.cdr.detectChanges();
    });
  }

  private reconstruirAnalistasPorArea(): void {
    const mapaPorArea: Record<string, { id: string; nombreCompleto: string }[]> = {};
    const nombres: Record<string, string> = {};
    const areasActivasIds = new Set(this.areas.map((a) => String(a.id)));

    for (const areaId of areasActivasIds) {
      mapaPorArea[areaId] = [];
    }

    for (const u of this.usuariosSoporte) {
      const areaId = String(u.idArea ?? '').trim();
      if (!areasActivasIds.has(areaId)) continue;
      const id = String(u.id);
      const nombreCompleto = `${u.nombre} ${u.apellidoP}`.trim();
      nombres[id] = nombreCompleto;
      mapaPorArea[areaId].push({ id, nombreCompleto });
    }

    for (const areaId of areasActivasIds) {
      mapaPorArea[areaId].sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto));
    }

    this.analistasPorArea = mapaPorArea;
    this.analistasNombreMap = nombres;
  }

  private sincronizarBorradoresNoModificados(): void {
    for (const area of this.areas) {
      const areaId = String(area.id);
      if (this.areasModificadas.has(areaId)) continue;

      if (this.esNuevaSucursal || !this.idSucursalEditar) {
        if (!this.soporteBorradorPorArea[areaId]) {
          this.soporteBorradorPorArea[areaId] = { idsUsuarios: [], idResponsable: '' };
        }
        continue;
      }

      const idsValidos = new Set((this.analistasPorArea[areaId] || []).map((a) => a.id));
      const idsGuardados = this.usuarioSucursalService
        .obtenerIdsUsuarios('SOPORTE', this.idSucursalEditar, areaId)
        .filter((id) => idsValidos.has(id));
      const principalGuardado = this.usuarioSucursalService.obtenerIdResponsable(
        'SOPORTE',
        this.idSucursalEditar,
        areaId
      );

      this.soporteBorradorPorArea[areaId] = {
        idsUsuarios: idsGuardados,
        idResponsable:
          principalGuardado && idsGuardados.includes(principalGuardado)
            ? principalGuardado
            : idsGuardados[0] || '',
      };
    }
  }

  cambiarAreaSoporte(areaId: string | number): void {
    const areaDestino = String(areaId);
    if (!this.esRolAdministradorGlobal && areaDestino !== this.idAreaUsuarioSesion) {
      return;
    }
    this.areaSoporteSeleccionadaId = areaDestino;
    if (!this.soporteBorradorPorArea[this.areaSoporteSeleccionadaId]) {
      this.soporteBorradorPorArea[this.areaSoporteSeleccionadaId] = {
        idsUsuarios: [],
        idResponsable: '',
      };
    }
  }

  get nombreAreaSeleccionada(): string {
    const area = this.areas.find((a) => String(a.id) === this.areaSoporteSeleccionadaId);
    return area?.nombre || '';
  }

  get analistasAreaActual(): { id: string; nombreCompleto: string }[] {
    return this.analistasPorArea[this.areaSoporteSeleccionadaId] || [];
  }

  get borradorAreaActual(): BorradorSoporteArea {
    return (
      this.soporteBorradorPorArea[this.areaSoporteSeleccionadaId] || {
        idsUsuarios: [],
        idResponsable: '',
      }
    );
  }

  obtenerCantidadSoporteArea(areaId: string | number): number {
    return this.soporteBorradorPorArea[String(areaId)]?.idsUsuarios.length || 0;
  }

  onChangeUsuariosSoporte(idsSeleccionados: string[] | null): void {
    if (!this.areaSoporteSeleccionadaId) return;

    const areaId = this.areaSoporteSeleccionadaId;
    const anterior = this.soporteBorradorPorArea[areaId] || { idsUsuarios: [], idResponsable: '' };
    const nuevosIds = Array.from(new Set((idsSeleccionados || []).map(String)));
    const nuevoPrincipal =
      nuevosIds.length === 0
        ? ''
        : anterior.idResponsable && nuevosIds.includes(anterior.idResponsable)
          ? anterior.idResponsable
          : nuevosIds[0];

    this.soporteBorradorPorArea[areaId] = {
      idsUsuarios: nuevosIds,
      idResponsable: nuevoPrincipal,
    };
    this.areasModificadas.add(areaId);
    this.cdr.detectChanges();
  }

  seleccionarResponsablePrincipal(idUsuario: string): void {
    if (!this.areaSoporteSeleccionadaId) return;

    const areaId = this.areaSoporteSeleccionadaId;
    const actual = this.soporteBorradorPorArea[areaId];
    if (!actual || !actual.idsUsuarios.includes(idUsuario)) return;

    this.soporteBorradorPorArea[areaId] = {
      ...actual,
      idResponsable: idUsuario,
    };
    this.areasModificadas.add(areaId);
    this.cdr.detectChanges();
  }

  private async guardarCambiosSoporte(idSucursal: string): Promise<void> {
    if (this.areasModificadas.size === 0) return;

    const tareas: Promise<void>[] = [];
    for (const areaId of this.areasModificadas) {
      if (!this.esRolAdministradorGlobal && areaId !== this.idAreaUsuarioSesion) {
        continue;
      }
      const borrador = this.soporteBorradorPorArea[areaId];
      if (!borrador) continue;
      tareas.push(
        this.usuarioSucursalService.guardarPorSucursal(
          'SOPORTE',
          areaId,
          idSucursal,
          borrador.idsUsuarios,
          borrador.idResponsable
        )
      );
    }
    await Promise.all(tareas);
  }

  onHide = () => this.closeEvent.emit(false);

  async enviar(form: NgForm) {
    if (this.guardando || this.cargandoId) return;

    if (form.form.status === 'INVALID') {
      Object.values(form.controls).forEach((control) => {
        control.markAsTouched();
      });

      this.showMessage('error', 'Error', 'Campos requeridos incompletos');
      return;
    }

    if (this.esNuevaSucursal) {
      await this.crear();
    } else {
      await this.actualizar();
    }
  }

  showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  async crear() {
    const idNumerico = parseInt(String(this.sucursal?.id), 10);
    if (!Number.isFinite(idNumerico)) {
      this.showMessage('error', 'Error', 'El ID de la sucursal aún no está disponible');
      return;
    }

    this.guardando = true;
    this.cdr.detectChanges();
    this.sucursal = { ...this.sucursal, id: idNumerico };
    try {
      await this.branchesService.create({ ...this.sucursal });
      await this.guardarCambiosSoporte(String(this.sucursal.id));
      this.closeEvent.emit(false);
      this.showMessage('success', 'Éxito', 'Sucursal guardada correctamente');
    } catch (error: any) {
      console.error('Error al crear la sucursal:', error);
      this.showMessage('error', 'Error', error?.message || 'No se pudo guardar la sucursal');
    } finally {
      this.guardando = false;
      this.cdr.detectChanges();
    }
  }

  async actualizar() {
    const idNumerico = parseInt(String(this.sucursal?.id), 10);
    this.guardando = true;
    this.cdr.detectChanges();
    this.sucursal = { ...this.sucursal, id: Number.isFinite(idNumerico) ? idNumerico : this.sucursal.id };
    try {
      await this.branchesService.update({ ...this.sucursal }, this.idSucursalEditar);
      await this.guardarCambiosSoporte(String(this.idSucursalEditar));
      this.closeEvent.emit(false);
      this.showMessage('success', 'Éxito', 'Sucursal actualizada correctamente');
    } catch (error: any) {
      console.error('Error al actualizar la sucursal:', error);
      this.showMessage('error', 'Error', 'No se pudo actualizar la sucursal');
    } finally {
      this.guardando = false;
      this.cdr.detectChanges();
    }
  }

  esMantenimientoActivo(sucursal: Sucursal, areaId?: string | number): boolean {
    const areaObjetivo = String(areaId ?? this.areaSoporteSeleccionadaId ?? '').trim();
    if (!areaObjetivo) return false;

    const activo = Array.isArray(sucursal?.activoMantenimientos)
      ? sucursal.activoMantenimientos
      : [];

    return activo.some((id) => String(id) === areaObjetivo);
  }

  toggleMantenimiento(sucursal: Sucursal, areaId?: string | number): void {
    const areaObjetivo = String(areaId ?? this.areaSoporteSeleccionadaId ?? '').trim();
    if (!areaObjetivo) return;
    if (!this.esRolAdministradorGlobal && areaObjetivo !== this.idAreaUsuarioSesion) {
      return;
    }

    const actuales = Array.isArray(sucursal.activoMantenimientos)
      ? sucursal.activoMantenimientos.map((id) => String(id))
      : [];

    const existe = actuales.includes(areaObjetivo);
    sucursal.activoMantenimientos = existe
      ? actuales.filter((id) => id !== areaObjetivo)
      : [...actuales, areaObjetivo];

    this.cdr.detectChanges();
  }
}
