import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  signal,
  ViewChild,
} from '@angular/core';
import { TooltipModule } from 'primeng/tooltip';
import { Subtarea, Tarea } from '../../models/tarea.model';

interface GanttRow {
  id: string;
  titulo: string;
  porcentaje: number;
  idEstatus: string;
  idEisenhower: string;
  startOffset: number;
  durationDays: number;
  nivel: number;
  esSubtarea: boolean;
  tieneHijos: boolean;
  tareaRaiz: Tarea;
}

@Component({
  selector: 'app-vista-gantt',
  standalone: true,
  imports: [CommonModule, TooltipModule],
  templateUrl: './vista-gantt.component.html',
  styleUrl: './vista-gantt.component.scss',
})
export class VistaGanttComponent implements AfterViewInit {
  @Input() set tareas(val: Tarea[]) {
    this._tareas.set(val || []);
  }
  @Output() seleccionarTarea = new EventEmitter<Tarea>();

  @ViewChild('scrollContainer') scrollContainer?: ElementRef<HTMLDivElement>;

  readonly CELL_WIDTH = 42;
  private _tareas = signal<Tarea[]>([]);
  private _expandidos = signal<Set<string>>(new Set());

  readonly tareasActivas = computed(() =>
    this._tareas()
      .filter((t) => ['1', '2', '3', '4'].includes(String(t.idEstatus)))
      .sort((a, b) => {
        const ea = Number(a.idEisenhower) || 9;
        const eb = Number(b.idEisenhower) || 9;
        if (ea !== eb) return ea - eb;
        return (a.orden ?? 0) - (b.orden ?? 0);
      })
  );

  private readonly dateRange = computed(() => {
    const tasks = this.tareasActivas();
    const hoy = this.stripTime(new Date());

    if (tasks.length === 0) {
      const min = new Date(hoy);
      min.setDate(min.getDate() - 3);
      const max = new Date(hoy);
      max.setDate(max.getDate() + 14);
      return { min, max };
    }

    const timestamps: number[] = [hoy.getTime()];

    for (const t of tasks) {
      const s = this.stripTime(this.toDate(t.fechaInicio ?? t.fechaCreacion));
      const e = this.stripTime(this.toDate(t.deathline ?? t.fechaInicio ?? t.fechaCreacion));
      timestamps.push(s.getTime(), e.getTime());

      for (const st of t.subtareas || []) {
        if (st.eliminado) continue;
        const ss = this.stripTime(this.toDate(st.fechaInicio ?? st.fechaCreacion ?? t.fechaInicio ?? t.fechaCreacion));
        const se = this.stripTime(this.toDate(st.deathline ?? st.fechaInicio ?? st.fechaCreacion ?? t.deathline));
        timestamps.push(ss.getTime(), se.getTime());
      }
    }

    const min = new Date(Math.min(...timestamps));
    min.setDate(min.getDate() - 2);
    const max = new Date(Math.max(...timestamps));
    max.setDate(max.getDate() + 5);

    return { min, max };
  });

  readonly timeline = computed(() => {
    const { min, max } = this.dateRange();
    const days: Date[] = [];
    const current = new Date(min);
    while (current <= max) {
      days.push(new Date(current));
      current.setDate(current.getDate() + 1);
    }
    return days;
  });

  readonly rows = computed<GanttRow[]>(() => {
    const minDate = this.stripTime(this.dateRange().min);
    const expandidos = this._expandidos();
    const result: GanttRow[] = [];

    const agregarSubtareas = (subs: Subtarea[], tareaRaiz: Tarea) => {
      for (const st of subs) {
        if (st.eliminado) continue;
        const start = this.stripTime(this.toDate(st.fechaInicio ?? st.fechaCreacion ?? tareaRaiz.fechaInicio ?? tareaRaiz.fechaCreacion));
        const end = this.stripTime(this.toDate(st.deathline ?? st.fechaInicio ?? st.fechaCreacion ?? tareaRaiz.deathline));
        const startOffset = Math.floor((start.getTime() - minDate.getTime()) / 86400000);
        const durationDays = Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86400000) + 1);

        result.push({
          id: st.id,
          titulo: st.titulo,
          porcentaje: st.terminado ? 100 : (st.porcentaje ?? 0),
          idEstatus: st.terminado ? '4' : (st.idEstatus || '1'),
          idEisenhower: st.idEisenhower || '',
          startOffset,
          durationDays,
          nivel: 1,
          esSubtarea: true,
          tieneHijos: false,
          tareaRaiz,
        });
      }
    };

    for (const t of this.tareasActivas()) {
      const hijosActivos = (t.subtareas || []).filter((h) => !h.eliminado);
      const start = this.stripTime(this.toDate(t.fechaInicio ?? t.fechaCreacion));
      const end = this.stripTime(this.toDate(t.deathline ?? t.fechaInicio ?? t.fechaCreacion));
      const startOffset = Math.floor((start.getTime() - minDate.getTime()) / 86400000);
      const durationDays = Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86400000) + 1);

      result.push({
        id: t.id || t.titulo,
        titulo: t.titulo,
        porcentaje: t.porcentaje ?? 0,
        idEstatus: t.idEstatus,
        idEisenhower: t.idEisenhower,
        startOffset,
        durationDays,
        nivel: 0,
        esSubtarea: false,
        tieneHijos: hijosActivos.length > 0,
        tareaRaiz: t,
      });

      if (hijosActivos.length > 0 && t.id && expandidos.has(t.id)) {
        agregarSubtareas(hijosActivos, t);
      }
    }

    return result;
  });

  ngAfterViewInit(): void {
    setTimeout(() => this.scrollToToday(), 100);
  }

  toggleExpandir(id: string, event: MouseEvent): void {
    event.stopPropagation();
    const next = new Set(this._expandidos());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this._expandidos.set(next);
  }

  estaExpandido(id: string): boolean {
    return this._expandidos().has(id);
  }

  scrollToToday(): void {
    if (!this.scrollContainer) return;
    const days = this.timeline();
    const todayIdx = days.findIndex((d) => this.isToday(d));
    if (todayIdx === -1) return;

    this.scrollContainer.nativeElement.scrollTo({
      left: Math.max(0, todayIdx * this.CELL_WIDTH - 120),
      behavior: 'smooth',
    });
  }

  isToday(date: Date): boolean {
    const today = new Date();
    return (
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate()
    );
  }

  isWeekend(date: Date): boolean {
    const day = date.getDay();
    return day === 0 || day === 6;
  }

  getBarColor(idEstatus: string = '1'): string {
    switch (String(idEstatus)) {
      case '1':
        return '#EF4444';
      case '2':
        return '#F59E0B';
      case '3':
        return '#8A00DA';
      case '4':
        return '#10B981';
      default:
        return '#EF4444';
    }
  }

  private toDate(val: any): Date {
    if (!val) return new Date();
    if (val instanceof Date) return isNaN(val.getTime()) ? new Date() : val;
    if (typeof val?.toDate === 'function') return val.toDate();
    const parsed = new Date(val);
    return isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  private stripTime(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }
}
