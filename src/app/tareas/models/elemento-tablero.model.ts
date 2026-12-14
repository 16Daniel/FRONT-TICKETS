import { Subtarea, Tarea } from './tarea.model';

export interface ElementoTablero {
  tipo: 'TAREA' | 'SUBTAREA';
  id: string;
  idTablero: string;
  idEstatus: string;
  orden: number;
  titulo: string;
  categoria: string;
  porcentaje: number;
  idEisenhower: string;
  urgente: string;
  importante: string;
  deathline: Date | null;
  idsResponsables: string[];
  idResponsablePrincipal: string | null;
  tareaPadre: Tarea;
  subtarea?: Subtarea;
}

export function tareaAElemento(tarea: Tarea): ElementoTablero {
  return {
    tipo: 'TAREA',
    id: tarea.id || '',
    idTablero: tarea.idTablero || '',
    idEstatus: String(tarea.idEstatus || '1'),
    orden: tarea.orden ?? 0,
    titulo: tarea.titulo || '',
    categoria: tarea.categoria || '',
    porcentaje: tarea.porcentaje ?? 0,
    idEisenhower: tarea.idEisenhower || '',
    urgente: tarea.urgente || '',
    importante: tarea.importante || '',
    deathline: tarea.deathline ?? null,
    idsResponsables: tarea.idsResponsables || [],
    idResponsablePrincipal: tarea.idResponsablePrincipal ?? null,
    tareaPadre: tarea,
  };
}

export function subtareaAElemento(subtarea: Subtarea, tareaPadre: Tarea): ElementoTablero {
  const idsResp =
    subtarea.idsResponsables && subtarea.idsResponsables.length > 0
      ? subtarea.idsResponsables
      : subtarea.idResponsable
        ? [subtarea.idResponsable]
        : [];

  return {
    tipo: 'SUBTAREA',
    id: subtarea.id,
    idTablero: tareaPadre.idTablero || '',
    idEstatus: subtarea.terminado ? '4' : String(subtarea.idEstatus || '1'),
    orden: subtarea.orden ?? 0,
    titulo: subtarea.titulo || '',
    categoria: subtarea.categoria || '',
    porcentaje: subtarea.terminado ? 100 : (subtarea.porcentaje ?? 0),
    idEisenhower: subtarea.idEisenhower || '',
    urgente: subtarea.urgente || '',
    importante: subtarea.importante || '',
    deathline: subtarea.deathline ?? null,
    idsResponsables: idsResp,
    idResponsablePrincipal: subtarea.idResponsablePrincipal ?? idsResp[0] ?? null,
    tareaPadre,
    subtarea,
  };
}
