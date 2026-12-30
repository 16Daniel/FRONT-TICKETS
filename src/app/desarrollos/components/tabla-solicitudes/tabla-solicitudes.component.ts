import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from '@angular/core';
import { AvatarModule } from 'ngx-avatars';
import { TooltipModule } from 'primeng/tooltip';
import { Tablero } from '../../../tareas/models/tablero.model';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { ResponsablesService } from '../../../usuarios/services/responsables.service';
import { obtenerEtiquetaTipoSolicitud } from '../../constants/tipo-solicitud-desarrollo.type';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import {
  obtenerNombresRestantesProgramadores,
  obtenerProgramadoresDeTablero,
} from '../../utils/programadores-tablero.util';
import { EstatusSolicitudBadgeComponent } from '../estatus-solicitud-badge/estatus-solicitud-badge.component';

@Component({
  selector: 'app-tabla-solicitudes',
  standalone: true,
  imports: [CommonModule, AvatarModule, TooltipModule, EstatusSolicitudBadgeComponent],
  templateUrl: './tabla-solicitudes.component.html',
  styleUrl: './tabla-solicitudes.component.scss',
})
export class TablaSolicitudesComponent implements OnChanges {
  @Input() solicitudes: SolicitudDesarrollo[] = [];
  @Input() proyectosMap = new Map<string, ProyectoDesarrollo>();
  @Input() areasMap = new Map<string, string>();
  @Input() tablerosMap = new Map<string, Tablero>();
  @Input() horasPorTableroMap = new Map<string, number>();
  @Input() responsables: Responsable[] = [];

  @Input() puedeVerTableros = false;
  @Input() mensajeVacio = 'No hay solicitudes que coincidan con los filtros seleccionados.';

  @Output() verDetalle = new EventEmitter<SolicitudDesarrollo>();
  @Output() abrirTablero = new EventEmitter<string>();

  private responsablesService = inject(ResponsablesService);
  private responsablesMap = new Map<string, Responsable>();

  readonly obtenerEtiquetaTipo = obtenerEtiquetaTipoSolicitud;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['responsables']) {
      this.responsablesMap.clear();
      (this.responsables || []).forEach((r) => {
        if (r.id) this.responsablesMap.set(r.id, r);
      });
    }
  }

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

  obtenerProgramadoresResponsables(sol: SolicitudDesarrollo): Responsable[] {
    return obtenerProgramadoresDeTablero(this.obtenerTablero(sol), this.obtenerMapaResponsables());
  }

  obtenerNombresRestantes(programadores: Responsable[]): string {
    return obtenerNombresRestantesProgramadores(programadores);
  }

  private obtenerMapaResponsables(): Map<string, Responsable> {
    if (this.responsablesMap.size > 0) return this.responsablesMap;
    const fallback = new Map<string, Responsable>();
    (this.responsablesService.responsables || []).forEach((r) => {
      if (r.id) fallback.set(r.id, r);
    });
    return fallback;
  }

  onAbrirTablero(idTablero: string | undefined, event: Event): void {
    event.stopPropagation();
    if (idTablero) this.abrirTablero.emit(idTablero);
  }
}
