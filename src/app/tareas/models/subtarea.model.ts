export interface ActividadTarea {
  id: string;
  titulo: string;
  terminado: boolean;
  idResponsable?: string | null;
}

export class Subtarea {
  id: string = '';
  titulo: string = '';
  descripcion?: string = '';
  categoria: string = '';
  fechaCreacion: Date = new Date();
  fechaInicio: Date | null = null;
  fechaFin: Date | null = null;
  deathline: Date | null = null;
  idEstatus: string = '1';
  orden: number = 0;
  porcentaje: number = 0;
  terminado: boolean = false;
  urgente: string = '';
  importante: string = '';
  idEisenhower: string = '';
  idResponsable: string | null = null;
  idInvolucrados: string[] = [];
  usuariosEtiquetados: string[] = [];
  eliminado: boolean = false;
  actividades: ActividadTarea[] = [];

  constructor(init?: Partial<Subtarea>) {
    this.id = generateSubtareaGUID();
    this.actividades = [];

    if (init) {
      Object.assign(this, init);
      if (!this.id) {
        this.id = generateSubtareaGUID();
      }
      if (!Array.isArray(this.idInvolucrados)) {
        this.idInvolucrados = [];
      }
      if (!Array.isArray(this.usuariosEtiquetados)) {
        this.usuariosEtiquetados = [];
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

export function generateSubtareaGUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function contarSubtareas(subtareas: Subtarea[] = []): {
  total: number;
  completadas: number;
} {
  const activas = (subtareas || []).filter((st) => !st.eliminado);
  const completadas = activas.filter(
    (st) => st.terminado || st.idEstatus === '4'
  ).length;

  return { total: activas.length, completadas };
}

export function contarActividades(actividades: ActividadTarea[] = []): {
  total: number;
  completadas: number;
} {
  const lista = actividades || [];
  const completadas = lista.filter((a) => a.terminado).length;
  return { total: lista.length, completadas };
}

export function calcularProgresoSubtareas(subtareas: Subtarea[] = []): number {
  const { total, completadas } = contarSubtareas(subtareas);
  if (total === 0) return 0;
  return Math.round((completadas / total) * 100);
}
