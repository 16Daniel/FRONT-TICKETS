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
  idResponsable: string | null;
  idInvolucrados: string[];
  usuariosEtiquetados: string[];
  tareaPadre: Tarea;
  subtarea?: Subtarea;
}

export function obtenerTodosParticipantesElemento(el: {
  idResponsable?: string | null;
  idInvolucrados?: string[];
}): string[] {
  const ids = new Set<string>();
  if (el.idResponsable) ids.add(el.idResponsable);
  (el.idInvolucrados || []).forEach((id) => {
    if (id) ids.add(id);
  });
  return Array.from(ids);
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
    idResponsable: tarea.idResponsable ?? null,
    idInvolucrados: tarea.idInvolucrados || [],
    usuariosEtiquetados: tarea.usuariosEtiquetados || [],
    tareaPadre: tarea,
  };
}

export function subtareaAElemento(subtarea: Subtarea, tareaPadre: Tarea): ElementoTablero {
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
    idResponsable: subtarea.idResponsable ?? null,
    idInvolucrados: subtarea.idInvolucrados || [],
    usuariosEtiquetados: subtarea.usuariosEtiquetados || [],
    tareaPadre,
    subtarea,
  };
}
