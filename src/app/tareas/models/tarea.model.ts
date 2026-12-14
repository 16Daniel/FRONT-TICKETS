import { ActividadTarea, Subtarea, generateSubtareaGUID } from './subtarea.model';

export {
  ActividadTarea,
  Subtarea,
  generateSubtareaGUID,
  contarSubtareas,
  contarActividades,
  calcularProgresoSubtareas,
} from './subtarea.model';

export class Tarea {
  id?: string;
  idTablero: string = '';
  titulo: string = '';
  descripcion?: string = '';
  fechaCreacion: Date = new Date();
  fechaInicio: Date | null = null;
  fechaFin: Date | null = null;
  deathline: Date | null = null;
  categoria: string = '';
  idEstatus: string = '1';
  orden: number = 0;
  urgente: string = '';
  importante: string = '';
  idEisenhower: string = '';
  subtareas: Subtarea[] = [];
  actividades: ActividadTarea[] = [];
  porcentaje: number = 0;
  idsResponsables: string[] = [];
  idResponsablePrincipal: string | null = null;
  eliminado: boolean = false;

  constructor(init?: Partial<Tarea>) {
    if (init) {
      Object.assign(this, init);
      if (!Array.isArray(this.idsResponsables)) {
        this.idsResponsables = [];
      }
      if (Array.isArray(init.subtareas)) {
        this.subtareas = init.subtareas.map((s) =>
          s instanceof Subtarea ? s : new Subtarea(s)
        );
      }
      if (Array.isArray(init.actividades)) {
        this.actividades = init.actividades.map((a) => ({
          id: a.id || generateSubtareaGUID(),
          titulo: a.titulo || '',
          terminado: Boolean(a.terminado),
          idResponsable: a.idResponsable ?? null,
        }));
      }
    }
  }
}
