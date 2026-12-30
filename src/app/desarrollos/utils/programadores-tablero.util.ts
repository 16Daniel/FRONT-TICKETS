import { Tablero } from '../../tareas/models/tablero.model';
import { Responsable } from '../../usuarios/models/responsable.model';

/** Determina si un responsable tiene el puesto de programador. */
export function esProgramador(responsable?: Responsable | null): boolean {
  if (!responsable) return false;
  const puesto = String(responsable.posicion || (responsable as any).puesto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  return puesto.includes('PROGRAMADOR');
}

/** Obtiene los programadores asignados a un tablero (o sus miembros si ninguno tiene puesto de programador). */
export function obtenerProgramadoresDeTablero(
  tablero: Tablero | undefined,
  responsablesMap: Map<string, Responsable>
): Responsable[] {
  if (!tablero?.idsResponsables?.length) return [];

  const miembros = tablero.idsResponsables
    .map((id) => responsablesMap.get(id))
    .filter((r): r is Responsable => !!r);

  const programadores = miembros.filter((r) => esProgramador(r));
  return programadores.length ? programadores : miembros;
}

/** Formatea en una lista separada por comas los nombres que exceden el máximo visible de avatares. */
export function obtenerNombresRestantesProgramadores(
  programadores: Responsable[],
  maxVisible = 3
): string {
  return programadores
    .slice(maxVisible)
    .map((p) => p.nombre)
    .filter(Boolean)
    .join(', ');
}
