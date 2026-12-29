import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { TabViewModule } from 'primeng/tabview';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import { BitacoraComponent } from '../../../shared/components/bitacora/bitacora.component';
import { Bitacora } from '../../../shared/interfaces/bitacora.model';
import { BitacoraService } from '../../../shared/services/bitacora.service';
import { Tablero } from '../../../tareas/models/tablero.model';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { EstatusSolicitudBadgeComponent } from '../../components/estatus-solicitud-badge/estatus-solicitud-badge.component';
import { obtenerEtiquetaTipoSolicitud } from '../../constants/tipo-solicitud-desarrollo.type';
import { KickoffSolicitudDesarrollo } from '../../interfaces/kickoff-solicitud-desarrollo.interface';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-solicitud-detalle-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    TabViewModule,
    BitacoraComponent,
    EstatusSolicitudBadgeComponent,
  ],
  templateUrl: './solicitud-detalle-dialog.component.html',
  styleUrl: './solicitud-detalle-dialog.component.scss',
})
export class SolicitudDetalleDialogComponent implements OnInit, OnChanges, OnDestroy {
  @Input() visible = false;
  @Input() solicitud: SolicitudDesarrollo | null = null;
  @Input() proyectosMap = new Map<string, ProyectoDesarrollo>();
  @Input() areasMap = new Map<string, string>();
  @Input() tablerosMap = new Map<string, Tablero>();
  @Input() horasPorTableroMap = new Map<string, number>();
  @Input() responsables: Responsable[] = [];
  @Input() responsableActual: Responsable | null = null;

  @Input() puedeClasificar = false;
  @Input() puedeAutorizarDireccion = false;
  @Input() puedeGestionarBacklog = false;
  @Input() puedeVerTableros = false;

  @Output() closeEvent = new EventEmitter<void>();
  @Output() clasificarClick = new EventEmitter<SolicitudDesarrollo>();
  @Output() evaluarDireccionClick = new EventEmitter<SolicitudDesarrollo>();
  @Output() integrarTableroClick = new EventEmitter<SolicitudDesarrollo>();
  @Output() abrirTableroClick = new EventEmitter<string>();

  private solicitudesService = inject(SolicitudesDesarrolloService);
  private bitacoraService = inject(BitacoraService);
  private cdr = inject(ChangeDetectorRef);

  private historialSub?: Subscription;

  activeTabIndex = 0;
  historialMovimientos: Bitacora[] = [];
  guardandoKickoff = false;

  kickoffForm: KickoffSolicitudDesarrollo = this.crearKickoffVacio();
  fechaKickoffStr = '';

  readonly obtenerEtiquetaTipo = obtenerEtiquetaTipoSolicitud;

  ngOnInit(): void {
    this.sincronizarDesdeSolicitud();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['solicitud']) {
      this.sincronizarDesdeSolicitud();
    }
  }

  ngOnDestroy(): void {
    this.historialSub?.unsubscribe();
  }

  private sincronizarDesdeSolicitud(): void {
    if (!this.solicitud?.id) return;

    const k = this.solicitud.kickoff;
    this.kickoffForm = k
      ? {
          fecha: k.fecha ?? new Date(),
          participantes: [...(k.participantes || [])],
          reglas: k.reglas || '',
          excepciones: k.excepciones || '',
          criteriosAceptacion: k.criteriosAceptacion || '',
          integracionPlataforma: k.integracionPlataforma || '',
          requiereComunicacion: Boolean(k.requiereComunicacion),
          requiereCapacitacion: Boolean(k.requiereCapacitacion),
          notasCultura: k.notasCultura || '',
        }
      : this.crearKickoffVacio();

    this.fechaKickoffStr = this.formatearFechaInput(this.kickoffForm.fecha);
    this.cargarHistorial(this.solicitud.id);
  }

  private cargarHistorial(idSolicitud: string): void {
    this.historialSub?.unsubscribe();
    this.historialSub = this.bitacoraService
      .getBitacoras('DESARROLLOS', idSolicitud, 'SISTEMA')
      .subscribe((entradas) => {
        this.historialMovimientos = (entradas || []).slice().reverse();
        this.cdr.detectChanges();
      });
  }

  get nombreAreaSolicitante(): string {
    if (!this.solicitud?.idAreaSolicitante) return 'Sin área registrada';
    return this.areasMap.get(String(this.solicitud.idAreaSolicitante)) || this.solicitud.idAreaSolicitante;
  }

  get nombreProyectoSugerido(): string {
    if (!this.solicitud) return '';
    if (this.solicitud.tipoSolicitud === 'PROYECTO_NUEVO') {
      return 'Proyecto / plataforma nueva';
    }
    return (
      (this.solicitud.idProyectoSugerido &&
        this.proyectosMap.get(this.solicitud.idProyectoSugerido)?.nombre) ||
      'No especificado'
    );
  }

  get proyectoDestino(): ProyectoDesarrollo | undefined {
    if (!this.solicitud?.idProyectoDestino) return undefined;
    return this.proyectosMap.get(this.solicitud.idProyectoDestino);
  }

  get tableroVinculado(): Tablero | undefined {
    if (!this.solicitud?.idTableroDestino) return undefined;
    return this.tablerosMap.get(this.solicitud.idTableroDestino);
  }

  get horasTareasTablero(): number {
    if (!this.solicitud?.idTableroDestino) return 0;
    return this.horasPorTableroMap.get(this.solicitud.idTableroDestino) || 0;
  }

  get usuarioBitacoraFallback(): Responsable {
    if (this.responsableActual) return this.responsableActual;
    return {
      id: 'USUARIO',
      nombre: 'Usuario',
      color: '#64748b',
    } as Responsable;
  }

  async guardarKickoff(): Promise<void> {
    if (!this.solicitud || this.guardandoKickoff || !this.puedeGestionarBacklog) return;

    this.guardandoKickoff = true;
    try {
      const payload: KickoffSolicitudDesarrollo = {
        ...this.kickoffForm,
        fecha: this.fechaKickoffStr ? new Date(`${this.fechaKickoffStr}T12:00:00`) : new Date(),
      };
      await this.solicitudesService.guardarKickoff(this.solicitud, payload, this.responsableActual);
      Swal.fire({
        icon: 'success',
        title: 'Kick-off guardado',
        text: 'Se actualizaron los acuerdos técnicos y de Cultura.',
        timer: 1800,
        showConfirmButton: false,
        customClass: { container: 'swal-topmost' },
      });
    } catch (error) {
      console.error('Error al guardar kick-off:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo guardar la información de kick-off.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardandoKickoff = false;
    }
  }

  onUsuariosEtiquetados(ids: string[]): void {
    if (!this.solicitud?.id || !ids?.length) return;
    this.solicitudesService.agregarUsuariosEtiquetados(this.solicitud.id, ids);
  }

  convertirFechaBitacora(valor: any): Date | null {
    if (!valor) return null;
    if (typeof valor?.toDate === 'function') return valor.toDate();
    if (valor instanceof Date) return valor;
    const d = new Date(valor);
    return isNaN(d.getTime()) ? null : d;
  }

  private crearKickoffVacio(): KickoffSolicitudDesarrollo {
    return {
      fecha: new Date(),
      participantes: [],
      reglas: '',
      excepciones: '',
      criteriosAceptacion: '',
      integracionPlataforma: '',
      requiereComunicacion: false,
      requiereCapacitacion: false,
      notasCultura: '',
    };
  }

  private formatearFechaInput(fecha?: Date | null): string {
    if (!fecha) return '';
    const d = fecha instanceof Date ? fecha : new Date(fecha);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }
}
