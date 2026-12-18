export type TipoOrigenMensaje =
  | 'Tickets'
  | 'Sistemas'
  | 'AudioVideo'
  | 'Mantenimiento'
  | 'Cadena de suministro'
  | 'Compras'
  | 'Pagos';

export interface MensajePendiente {
  id?: string;
  idOrigen: string; // ID del ticket, mantenimiento, etc.
  tipoOrigen: TipoOrigenMensaje; // tipo de chat
  idComentario: string;
  idUsuarioDestino: string;
  idUsuarioRemitente: string;
  nombreRemitente: string;
  mensaje?: string;
  timestamp: any;
  leido: boolean;
}

export function obtenerTipoOrigenPorArea(
  idArea?: string | number | null
): 'Sistemas' | 'AudioVideo' | 'Mantenimiento' | 'Cadena de suministro' | null {
  switch (String(idArea ?? '').trim()) {
    case '1':
      return 'Sistemas';
    case '2':
      return 'AudioVideo';
    case '4':
      return 'Mantenimiento';
    case '20':
      return 'Cadena de suministro';
    default:
      return null;
  }
}

export function obtenerIdAreaPorTipoOrigen(tipoOrigen: string): string {
  switch (tipoOrigen) {
    case 'Sistemas':
      return '1';
    case 'AudioVideo':
      return '2';
    case 'Cadena de suministro':
      return '20';
    case 'Mantenimiento':
    case '6x6':
    default:
      return '4';
  }
}
