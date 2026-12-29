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
  idEstatus: string = '1';
  orden: number = 0;
  urgente: string = '';
  importante: string = '';
  idEisenhower: string = '';
  subtareas: Subtarea[] = [];
  actividades: ActividadTarea[] = [];
  porcentaje: number = 0;
  horasEstimadas: number | null = null;
  idResponsable: string | null = null;
  idInvolucrados: string[] = [];
  usuariosEtiquetados: string[] = [];
  eliminado: boolean = false;

  constructor(init?: Partial<Tarea>) {
    if (init) {
      Object.assign(this, init);
      if (!Array.isArray(this.idInvolucrados)) {
        this.idInvolucrados = [];
      }
      if (!Array.isArray(this.usuariosEtiquetados)) {
        this.usuariosEtiquetados = [];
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
      if (init.horasEstimadas !== undefined && init.horasEstimadas !== null) {
        const parsed = Number(init.horasEstimadas);
        this.horasEstimadas = isNaN(parsed) ? null : parsed;
      }
    }
  }
}

export function sumarHorasEstimadasTareas(tareas: Tarea[] = []): number {
  return (tareas || []).reduce((acc, t) => {
    if (t?.eliminado) return acc;
    const h = Number(t?.horasEstimadas);
    return acc + (!isNaN(h) && h > 0 ? h : 0);
  }, 0);
}
