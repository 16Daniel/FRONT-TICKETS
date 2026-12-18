export interface ParticipanteChat {
  idUsuario: string;
  ultimoComentarioLeido: number;
}

/**
 * Compacta entradas duplicadas por `idUsuario` y actualiza `ultimoComentarioLeido`.
 * Si `agregarSiNoExiste` es `false`, no suscribe a usuarios que solo abrieron el chat para leer.
 */
export function actualizarLecturaParticipante(
  participantes: ParticipanteChat[] | undefined | null,
  idUsuario: string,
  ultimoComentarioLeido: number,
  agregarSiNoExiste: boolean = false
): { participantes: ParticipanteChat[]; cambio: boolean } {
  const lista = Array.isArray(participantes) ? participantes : [];
  const porUsuario = new Map<string, number>();

  for (const p of lista) {
    if (!p?.idUsuario) continue;
    const actual = porUsuario.get(p.idUsuario) ?? 0;
    porUsuario.set(p.idUsuario, Math.max(actual, p.ultimoComentarioLeido ?? 0));
  }

  const habiaDuplicados = porUsuario.size !== lista.length;

  if (!porUsuario.has(idUsuario)) {
    if (!agregarSiNoExiste) {
      return {
        participantes: Array.from(porUsuario, ([id, leido]) => ({
          idUsuario: id,
          ultimoComentarioLeido: leido,
        })),
        cambio: false,
      };
    }

    porUsuario.set(idUsuario, ultimoComentarioLeido);
    return {
      participantes: Array.from(porUsuario, ([id, leido]) => ({
        idUsuario: id,
        ultimoComentarioLeido: leido,
      })),
      cambio: true,
    };
  }

  const previo = porUsuario.get(idUsuario) ?? 0;
  porUsuario.set(idUsuario, ultimoComentarioLeido);

  return {
    participantes: Array.from(porUsuario, ([id, leido]) => ({
      idUsuario: id,
      ultimoComentarioLeido: leido,
    })),
    cambio: ultimoComentarioLeido !== previo || habiaDuplicados,
  };
}
