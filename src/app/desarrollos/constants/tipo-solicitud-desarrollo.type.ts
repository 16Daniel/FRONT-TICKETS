export type TipoSolicitudDesarrollo = 'MEJORA' | 'MODULO_NUEVO' | 'PROYECTO_NUEVO';

export function obtenerEtiquetaTipoSolicitud(
  tipo?: TipoSolicitudDesarrollo | string | null
): string {
  switch (tipo) {
    case 'MODULO_NUEVO':
      return 'Módulo nuevo';
    case 'PROYECTO_NUEVO':
      return 'Proyecto nuevo';
    default:
      return 'Mejora';
  }
}
