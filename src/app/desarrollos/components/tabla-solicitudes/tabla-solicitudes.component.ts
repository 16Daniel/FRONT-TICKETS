import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TooltipModule } from 'primeng/tooltip';
import { Tablero } from '../../../tareas/models/tablero.model';
import { obtenerEtiquetaTipoSolicitud } from '../../constants/tipo-solicitud-desarrollo.type';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { EstatusSolicitudBadgeComponent } from '../estatus-solicitud-badge/estatus-solicitud-badge.component';

@Component({
  selector: 'app-tabla-solicitudes',
  standalone: true,
  imports: [CommonModule, TooltipModule, EstatusSolicitudBadgeComponent],
  templateUrl: './tabla-solicitudes.component.html',
  styleUrl: './tabla-solicitudes.component.scss',
})
export class TablaSolicitudesComponent {
  @Input() solicitudes: SolicitudDesarrollo[] = [];
  @Input() proyectosMap = new Map<string, ProyectoDesarrollo>();
  @Input() areasMap = new Map<string, string>();
  @Input() tablerosMap = new Map<string, Tablero>();
  @Input() horasPorTableroMap = new Map<string, number>();

  @Input() puedeClasificar = false;
  @Input() puedeAutorizarDireccion = false;
  @Input() puedeIntegrar = false;
  @Input() puedeVerTableros = false;
  @Input() mensajeVacio = 'No hay solicitudes que coincidan con los filtros seleccionados.';

  @Output() verDetalle = new EventEmitter<SolicitudDesarrollo>();
  @Output() clasificar = new EventEmitter<SolicitudDesarrollo>();
  @Output() evaluarDireccion = new EventEmitter<SolicitudDesarrollo>();
  @Output() integrarTablero = new EventEmitter<SolicitudDesarrollo>();
  @Output() abrirTablero = new EventEmitter<string>();

  readonly obtenerEtiquetaTipo = obtenerEtiquetaTipoSolicitud;

  obtenerNombreProyecto(sol: SolicitudDesarrollo): {
    nombre: string;
    esPropuesta: boolean;
    confirmado: boolean;
  } {
    if (sol.idProyectoDestino) {
      const dest = this.proyectosMap.get(sol.idProyectoDestino);
      return {
        nombre: dest?.nombre || 'Proyecto asignado',
        esPropuesta: false,
        confirmado: true,
      };
    }
    if (sol.tipoSolicitud === 'PROYECTO_NUEVO') {
      return {
        nombre: 'Proyecto nuevo',
        esPropuesta: true,
        confirmado: false,
      };
    }
    if (sol.idProyectoSugerido) {
      const sug = this.proyectosMap.get(sol.idProyectoSugerido);
      return {
        nombre: sug?.nombre || 'Proyecto existente',
        esPropuesta: false,
        confirmado: false,
      };
    }
    return { nombre: 'Por definir', esPropuesta: false, confirmado: false };
  }

  obtenerNombreArea(idArea?: string): string {
    if (!idArea) return '';
    return this.areasMap.get(String(idArea)) || '';
  }

  obtenerTablero(sol: SolicitudDesarrollo): Tablero | undefined {
    if (!sol.idTableroDestino) return undefined;
    return this.tablerosMap.get(sol.idTableroDestino);
  }

  obtenerHorasTablero(idTablero?: string | null): number {
    if (!idTablero) return 0;
    return this.horasPorTableroMap.get(idTablero) || 0;
  }

  onClasificar(sol: SolicitudDesarrollo, event: Event): void {
    event.stopPropagation();
    this.clasificar.emit(sol);
  }

  onEvaluar(sol: SolicitudDesarrollo, event: Event): void {
    event.stopPropagation();
    this.evaluarDireccion.emit(sol);
  }

  onIntegrar(sol: SolicitudDesarrollo, event: Event): void {
    event.stopPropagation();
    this.integrarTablero.emit(sol);
  }

  onAbrirTablero(idTablero: string | undefined, event: Event): void {
    event.stopPropagation();
    if (idTablero) this.abrirTablero.emit(idTablero);
  }

  onVerDetalle(sol: SolicitudDesarrollo, event: Event): void {
    event.stopPropagation();
    this.verDetalle.emit(sol);
  }
}
