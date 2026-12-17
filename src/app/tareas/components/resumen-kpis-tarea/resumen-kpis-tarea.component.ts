import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { AvatarModule } from 'ngx-avatars';
import { TooltipModule } from 'primeng/tooltip';

import { Tarea, contarActividades, contarSubtareas } from '../../models/tarea.model';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { EstatusTarea } from '../../interfaces/estatus-tarea.interface';

@Component({
  selector: 'app-resumen-kpis-tarea',
  standalone: true,
  imports: [CommonModule, AvatarModule, TooltipModule],
  templateUrl: './resumen-kpis-tarea.component.html',
  styleUrl: './resumen-kpis-tarea.component.scss',
})
export class ResumenKpisTareaComponent {
  @Input({ required: true }) tarea!: Tarea;
  @Input() esSubtarea: boolean = false;
  @Input() responsables: Responsable[] = [];
  @Input() estatusTareas: EstatusTarea[] = [];
  @Input() puedeEditarEquipo: boolean = true;
  @Input() puedeEditarPrioridad: boolean = true;

  @Output() editarEquipoClick = new EventEmitter<void>();
  @Output() editarPrioridadClick = new EventEmitter<void>();

  readonly circumference = 2 * Math.PI * 22;

  onClickEquipoAsignado(): void {
    if (!this.puedeEditarEquipo) return;
    this.editarEquipoClick.emit();
  }

  onClickPrioridad(): void {
    if (!this.puedeEditarPrioridad) return;
    this.editarPrioridadClick.emit();
  }

  get porcentaje(): number {
    return Math.min(100, Math.max(0, Number(this.tarea?.porcentaje ?? 0)));
  }

  get strokeDashoffset(): number {
    return this.circumference * (1 - this.porcentaje / 100);
  }

  get gaugeColor(): string {
    if (this.porcentaje >= 80 || this.tarea?.idEstatus === '4') return '#10B981';
    if (this.porcentaje >= 40) return '#F59E0B';
    return '#EF4444';
  }

  get resumenSubtareas() {
    return contarSubtareas(this.tarea?.subtareas || []);
  }

  get resumenActividades() {
    return contarActividades(this.tarea?.actividades || []);
  }

  get eisenhowerInfo(): {
    id: string;
    codigo: string;
    titulo: string;
    color: string;
  } {
    switch (String(this.tarea?.idEisenhower || '')) {
      case '1':
        return { id: '1', codigo: 'C1', titulo: 'Urgente e Importante', color: '#EF4444' };
      case '2':
        return { id: '2', codigo: 'C2', titulo: 'Importante (Planificar)', color: '#0F62FE' };
      case '3':
        return { id: '3', codigo: 'C3', titulo: 'Urgente (Delegar)', color: '#F59E0B' };
      case '4':
        return { id: '4', codigo: 'C4', titulo: 'Puede esperar', color: '#64748B' };
      default:
        return { id: '', codigo: '—', titulo: 'Sin clasificar', color: '#94A3B8' };
    }
  }

  get responsablePrincipal(): Responsable | undefined {
    const idPrincipal = this.tarea?.idResponsable;
    if (!idPrincipal) return undefined;
    return this.responsables.find((r) => String(r.id) === String(idPrincipal));
  }

  get involucrados(): Responsable[] {
    if (!this.tarea?.idInvolucrados?.length) return [];
    const idLider = this.responsablePrincipal?.id;
    return this.tarea.idInvolucrados
      .filter((id) => !idLider || String(id) !== String(idLider))
      .map((id) => this.responsables.find((r) => String(r.id) === String(id)))
      .filter((r): r is Responsable => !!r);
  }

  get etiquetados(): Responsable[] {
    if (!this.tarea?.usuariosEtiquetados?.length) return [];
    const vistos = new Set<string>();
    const resultado: Responsable[] = [];

    for (const idEtq of this.tarea.usuariosEtiquetados) {
      const idStr = String(idEtq);
      const resp = this.responsables.find(
        (r) => String(r.id) === idStr || String(r.idUsuario) === idStr
      );
      if (resp?.id && !vistos.has(String(resp.id))) {
        vistos.add(String(resp.id));
        resultado.push(resp);
      }
    }
    return resultado;
  }

  get estatusInfo(): { nombre: string; color: string; bgClass: string; icon: string } {
    const id = String(this.tarea?.idEstatus || '1');
    const delCatalogo = this.estatusTareas.find((e) => String(e.id) === id)?.nombre;

    switch (id) {
      case '1':
        return {
          nombre: delCatalogo || 'TO DO',
          color: '#EF4444',
          bgClass: 'kpi-icon-todo',
          icon: 'bx-list-ul',
        };
      case '2':
        return {
          nombre: delCatalogo || 'WORKING',
          color: '#D97706',
          bgClass: 'kpi-icon-working',
          icon: 'bx-loader-circle',
        };
      case '3':
        return {
          nombre: delCatalogo || 'CHECK',
          color: '#8A00DA',
          bgClass: 'kpi-icon-check',
          icon: 'bx-check-shield',
        };
      case '4':
        return {
          nombre: delCatalogo || 'DONE',
          color: '#059669',
          bgClass: 'kpi-icon-done',
          icon: 'bx-check-double',
        };
      default:
        return {
          nombre: delCatalogo || 'Archivada',
          color: '#64748B',
          bgClass: 'kpi-icon-inactive',
          icon: 'bx-archive',
        };
    }
  }

  get deadlineInfo(): { texto: string; detalle: string; color: string; bgClass: string } {
    if (!this.tarea?.deathline) {
      return {
        texto: 'Sin límite',
        detalle: this.tarea?.fechaInicio
          ? `Inicio: ${this.formatearCorta(this.tarea.fechaInicio)}`
          : `Creada: ${this.formatearCorta(this.tarea?.fechaCreacion)}`,
        color: '#64748B',
        bgClass: 'kpi-icon-inactive',
      };
    }

    const fin =
      this.tarea.deathline instanceof Date
        ? new Date(this.tarea.deathline)
        : new Date(this.tarea.deathline);
    if (isNaN(fin.getTime())) {
      return {
        texto: 'Sin límite',
        detalle: '',
        color: '#64748B',
        bgClass: 'kpi-icon-inactive',
      };
    }

    const fechaTexto = this.formatearCorta(fin);
    fin.setHours(0, 0, 0, 0);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const diff = Math.round((fin.getTime() - hoy.getTime()) / 86400000);

    if (String(this.tarea.idEstatus) === '4') {
      return {
        texto: fechaTexto,
        detalle: 'Completada',
        color: '#059669',
        bgClass: 'kpi-icon-done',
      };
    }
    if (diff < 0) {
      return {
        texto: `Vencida (${Math.abs(diff)}d)`,
        detalle: fechaTexto,
        color: '#EF4444',
        bgClass: 'kpi-icon-todo',
      };
    }
    if (diff === 0) {
      return {
        texto: 'Vence hoy',
        detalle: fechaTexto,
        color: '#D97706',
        bgClass: 'kpi-icon-working',
      };
    }
    if (diff <= 2) {
      return {
        texto: `En ${diff} día(s)`,
        detalle: fechaTexto,
        color: '#D97706',
        bgClass: 'kpi-icon-working',
      };
    }
    return {
      texto: fechaTexto,
      detalle: `Restan ${diff} días`,
      color: '#0F62FE',
      bgClass: 'kpi-icon-info',
    };
  }

  private formatearCorta(fecha: Date | string | null | undefined): string {
    if (!fecha) return '—';
    const d = fecha instanceof Date ? fecha : new Date(fecha);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
  }
}
