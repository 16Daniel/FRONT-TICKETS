import { Categoria } from '../models/categoria.model';
import { Subcategoria } from '../interfaces/subcategoria.interface';
import { SeleccionArbolCategoria } from '../interfaces/seleccion-arbol-categoria.interface';

export interface SoporteCategoriaResuelto {
  idsUsuariosSoporte: string[];
  heredado: boolean;
  nodoOrigenId: string;
  nodoOrigenNombre: string;
}

export interface CategoriaAsignadaUsuario {
  idCategoriaRaiz: string;
  idNodo: string;
  rutaCompleta: string;
  tipo: 'rama' | 'hoja';
}

export function normalizarIdsUsuariosSoporte(valor: unknown): string[] {
  if (Array.isArray(valor)) {
    return Array.from(
      new Set(
        valor
          .filter((id) => id !== null && id !== undefined && String(id).trim() !== '')
          .map((id) => String(id).trim())
      )
    );
  }
  if (typeof valor === 'string' && valor.trim() !== '') {
    return [valor.trim()];
  }
  return [];
}

export function obtenerIdsUsuariosSoporteNodo(
  nodo: Categoria | Subcategoria | Record<string, any> | null | undefined
): string[] {
  if (!nodo) return [];
  const raw =
    (nodo as any).idsUsuariosSoporte ?? (nodo as any).idUsuarioSoporte;
  return normalizarIdsUsuariosSoporte(raw);
}

export function obtenerCadenaAncestrosNodo(
  categoriaRaiz: Categoria | null | undefined,
  idNodoObjetivo?: string | null
): Array<Categoria | Subcategoria> {
  if (!categoriaRaiz) return [];
  if (
    idNodoObjetivo === undefined ||
    idNodoObjetivo === null ||
    String(idNodoObjetivo).trim() === '' ||
    String(categoriaRaiz.id) === String(idNodoObjetivo)
  ) {
    return [categoriaRaiz];
  }

  const objetivo = String(idNodoObjetivo);

  const buscar = (
    lista: Subcategoria[],
    ruta: Array<Categoria | Subcategoria>
  ): Array<Categoria | Subcategoria> | null => {
    for (const sub of lista) {
      if (sub.eliminado) continue;
      const nuevaRuta = [...ruta, sub];
      if (String(sub.id) === objetivo) {
        return nuevaRuta;
      }
      if (sub.subcategorias?.length) {
        const encontrada = buscar(sub.subcategorias, nuevaRuta);
        if (encontrada) return encontrada;
      }
    }
    return null;
  };

  return buscar(categoriaRaiz.subcategorias || [], [categoriaRaiz]) || [categoriaRaiz];
}

export function resolverSoporteEfectivoCategoria(
  categoriaRaiz: Categoria | null | undefined,
  idSubcategoria?: string | null
): SoporteCategoriaResuelto | null {
  const cadena = obtenerCadenaAncestrosNodo(categoriaRaiz, idSubcategoria);
  for (let i = cadena.length - 1; i >= 0; i--) {
    const nodo = cadena[i];
    const idsUsuariosSoporte = obtenerIdsUsuariosSoporteNodo(nodo);
    if (idsUsuariosSoporte.length > 0) {
      return {
        idsUsuariosSoporte,
        heredado: i < cadena.length - 1,
        nodoOrigenId: String(nodo.id),
        nodoOrigenNombre: nodo.nombre || '',
      };
    }
  }
  return null;
}

export function resolverPlaceholderDescripcionCategoria(
  categoriaRaiz: Categoria | null | undefined,
  idSubcategoria?: string | null
): string {
  const cadena = obtenerCadenaAncestrosNodo(categoriaRaiz, idSubcategoria);
  for (let i = cadena.length - 1; i >= 0; i--) {
    const texto = cadena[i]?.placeholderDescripcion?.trim();
    if (texto) {
      return texto;
    }
  }
  return '';
}

export function obtenerCategoriasAsignadasPorUsuario(
  categorias: Categoria[],
  idUsuario: string,
  idArea?: string | number
): CategoriaAsignadaUsuario[] {
  if (!idUsuario || !Array.isArray(categorias)) return [];

  const uid = String(idUsuario).trim();
  const filtrarArea =
    idArea !== undefined && idArea !== null && String(idArea).trim() !== '';
  const resultado: CategoriaAsignadaUsuario[] = [];

  const recorrer = (
    nodo: Categoria | Subcategoria,
    categoriaRaiz: Categoria,
    nombresTrail: string[]
  ): void => {
    if (nodo.eliminado) return;

    const rutaActual = [...nombresTrail, nodo.nombre];
    const idsSoporte = obtenerIdsUsuariosSoporteNodo(nodo);

    if (idsSoporte.includes(uid)) {
      resultado.push({
        idCategoriaRaiz: String(categoriaRaiz.id),
        idNodo: String(nodo.id),
        rutaCompleta: rutaActual.join(' › '),
        tipo: esNodoRama(nodo) ? 'rama' : 'hoja',
      });
    }

    for (const sub of nodo.subcategorias || []) {
      recorrer(sub, categoriaRaiz, rutaActual);
    }
  };

  for (const cat of categorias) {
    if (cat.eliminado) continue;
    if (filtrarArea && String(cat.idArea) !== String(idArea)) continue;
    recorrer(cat, cat, []);
  }

  return resultado.sort((a, b) =>
    a.rutaCompleta.localeCompare(b.rutaCompleta, 'es', { sensitivity: 'base' })
  );
}

export function esNodoRama(nodo: Categoria | Subcategoria | null | undefined): boolean {
  if (!nodo) return false;
  if (nodo.tipo === 'rama') return true;
  return Boolean(
    (nodo.subcategorias && nodo.subcategorias.some((s) => !s.eliminado)) ||
      nodo.activarSubcategorias
  );
}

/**
 * Devuelve los hijos activos de una rama ordenando alfabéticamente únicamente
 * las categorías hoja, manteniendo las subramas en su orden y posición originales.
 */
export function obtenerHijosOrdenadosRama(nodo: Categoria | Subcategoria | null | undefined): Subcategoria[] {
  if (!nodo || !nodo.subcategorias) return [];
  const activos = nodo.subcategorias.filter((s) => !s.eliminado);
  const hojasOrdenadas = activos
    .filter((s) => !esNodoRama(s))
    .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }));

  let indiceHoja = 0;
  return activos.map((s) => (esNodoRama(s) ? s : hojasOrdenadas[indiceHoja++]));
}

export function crearSeleccionArbolCategoria(
  nodo: Categoria | Subcategoria,
  categoriaRaiz: Categoria,
  rutaNombres: string[]
): SeleccionArbolCategoria {
  const esSubcategoria = String(categoriaRaiz.id) !== String(nodo.id);
  const impacto = 'impacto' in nodo && typeof nodo.impacto === 'number'
    ? nodo.impacto
    : undefined;
  const criticidad = nodo.criticidad || impacto || 2;
  const urgencia = nodo.urgencia || 2;
  const tiempoResolucion = nodo.tiempoResolucion || categoriaRaiz.tiempoResolucion;
  const unidadResolucion = nodo.unidadResolucion || categoriaRaiz.unidadResolucion || 'h';

  return {
    categoria: categoriaRaiz,
    subcategoria: esSubcategoria ? nodo as Subcategoria : undefined,
    idCategoria: String(categoriaRaiz.id),
    idSubcategoria: esSubcategoria ? String(nodo.id) : null,
    nombreCategoria: categoriaRaiz.nombre,
    nombreSubcategoria: esSubcategoria ? nodo.nombre : null,
    rutaCompleta: rutaNombres.join(' › '),
    prioridad: nodo.prioridad || 'Medio',
    score: nodo.score || (criticidad * urgencia),
    criticidad,
    urgencia,
    tiempoResolucion,
    unidadResolucion,
    horasResolucion: nodo.horasResolucion || categoriaRaiz.horasResolucion || (
      tiempoResolucion
        ? unidadResolucion === 'm'
          ? Math.round((tiempoResolucion / 60) * 100) / 100
          : unidadResolucion === 'd'
            ? tiempoResolucion * 24
            : tiempoResolucion
        : undefined
    ),
  };
}
