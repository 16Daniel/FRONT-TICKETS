import { EstatusSolicitudMeta } from '../interfaces/estatus-solicitud-meta.interface';
import { EstatusSolicitudDesarrollo } from './estatus-solicitud-desarrollo.type';

export const CATALOGO_ESTATUS_SOLICITUD: EstatusSolicitudMeta[] = [
  {
    codigo: 'PENDIENTE_CLASIFICACION',
    etiqueta: 'Pendiente de clasificación',
    icono: 'bx-time-five',
    color: '#B45309',
    bg: '#FEF3C7',
    border: '#FCD34D',
    carril: 'Jefatura de Sistemas y TI',
  },
  {
    codigo: 'AUTORIZADA_AJUSTE_MENOR',
    etiqueta: 'Autorizada como ajuste menor',
    icono: 'bx-bolt-circle',
    color: '#047857',
    bg: '#D1FAE5',
    border: '#6EE7B7',
    carril: 'Jefatura de Sistemas y TI',
  },
  {
    codigo: 'PENDIENTE_AUTORIZACION_DIRECCION',
    etiqueta: 'Pendiente autorización Dirección',
    icono: 'bx-check-shield',
    color: '#1D4ED8',
    bg: '#DBEAFE',
    border: '#93C5FD',
    carril: 'Dirección General',
  },
  {
    codigo: 'AUTORIZADA_PENDIENTE_KICKOFF',
    etiqueta: 'Autorizada, pendiente de kick-off',
    icono: 'bx-conversation',
    color: '#6D28D9',
    bg: '#EDE9FE',
    border: '#C4B5FD',
    carril: 'Jefatura de Sistemas y TI',
  },
  {
    codigo: 'ALCANCE_FIRMADO_EN_PLANEACION',
    etiqueta: 'Alcance firmado, en planeación',
    icono: 'bx-notepad',
    color: '#4338CA',
    bg: '#E0E7FF',
    border: '#A5B4FC',
    carril: 'Jefatura de Sistemas y TI',
  },
  {
    codigo: 'PENDIENTE_AUTORIZAR_PLAN',
    etiqueta: 'Pendiente de autorizar plan',
    icono: 'bx-calendar-check',
    color: '#1E40AF',
    bg: '#DBEAFE',
    border: '#60A5FA',
    carril: 'Dirección General',
  },
  {
    codigo: 'EN_FILA',
    etiqueta: 'En fila',
    icono: 'bx-list-ol',
    color: '#0369A1',
    bg: '#E0F2FE',
    border: '#7DD3FC',
    carril: 'Jefatura de Sistemas y TI',
  },
  {
    codigo: 'EN_DESARROLLO',
    etiqueta: 'En desarrollo',
    icono: 'bx-code-alt',
    color: '#0F62FE',
    bg: '#EFF6FF',
    border: '#93C5FD',
    carril: 'Equipo de Desarrollo',
  },
  {
    codigo: 'EN_PAUSA_POR_URGENCIA',
    etiqueta: 'En pausa por urgencia',
    icono: 'bx-pause-circle',
    color: '#C2410C',
    bg: '#FFEDD5',
    border: '#FDBA74',
    carril: 'Equipo de Desarrollo',
  },
  {
    codigo: 'LISTA_PARA_JUNTA_ENTREGA',
    etiqueta: 'Lista para junta de entrega',
    icono: 'bx-calendar-event',
    color: '#7C3AED',
    bg: '#F3E8FF',
    border: '#D8B4FE',
    carril: 'Jefatura de Sistemas y TI',
  },
  {
    codigo: 'EN_CORRECCION',
    etiqueta: 'En corrección',
    icono: 'bx-revision',
    color: '#D97706',
    bg: '#FEF3C7',
    border: '#FBBF24',
    carril: 'Equipo de Desarrollo',
  },
  {
    codigo: 'CONFORMIDAD_FIRMADA',
    etiqueta: 'Conformidad firmada',
    icono: 'bx-badge-check',
    color: '#059669',
    bg: '#D1FAE5',
    border: '#6EE7B7',
    carril: 'Gerencia solicitante',
  },
  {
    codigo: 'EN_COMUNICACION_Y_CAPACITACION',
    etiqueta: 'En comunicación y capacitación',
    icono: 'bx-broadcast',
    color: '#0E7490',
    bg: '#CFFAFE',
    border: '#67E8F9',
    carril: 'Cultura',
  },
  {
    codigo: 'LANZAMIENTO_PROGRAMADO',
    etiqueta: 'Lanzamiento programado',
    icono: 'bx-rocket',
    color: '#4F46E5',
    bg: '#EEF2FF',
    border: '#A5B4FC',
    carril: 'Jefatura de Sistemas y TI',
  },
  {
    codigo: 'LANZADO',
    etiqueta: 'Lanzado',
    icono: 'bx-check-circle',
    color: '#15803D',
    bg: '#DCFCE7',
    border: '#86EFAC',
    carril: 'Jefatura de Sistemas y TI',
  },
  {
    codigo: 'CERRADA',
    etiqueta: 'Cerrada',
    icono: 'bx-lock-alt',
    color: '#334155',
    bg: '#F1F5F9',
    border: '#CBD5E1',
    carril: 'Jefatura de Sistemas y TI',
  },
  {
    codigo: 'DESCARTADA',
    etiqueta: 'Descartada',
    icono: 'bx-x-circle',
    color: '#B91C1C',
    bg: '#FEE2E2',
    border: '#FCA5A5',
    carril: 'Dirección General',
  },
  {
    codigo: 'CANCELADA',
    etiqueta: 'Cancelada',
    icono: 'bx-block',
    color: '#991B1B',
    bg: '#FEE2E2',
    border: '#F87171',
    carril: 'Dirección General',
  },
];

export const ESTATUS_FILA_DESARROLLO: EstatusSolicitudDesarrollo[] = [
  'AUTORIZADA_AJUSTE_MENOR',
  'EN_FILA',
  'EN_DESARROLLO',
  'EN_PAUSA_POR_URGENCIA',
  'LISTA_PARA_JUNTA_ENTREGA',
  'EN_CORRECCION',
];

export function esEstatusEnFilaDesarrollo(
  estatus?: EstatusSolicitudDesarrollo | string | null
): boolean {
  return ESTATUS_FILA_DESARROLLO.includes(estatus as EstatusSolicitudDesarrollo);
}

export function obtenerMetaEstatusSolicitud(
  estatus?: EstatusSolicitudDesarrollo | string | null
): EstatusSolicitudMeta {
  return (
    CATALOGO_ESTATUS_SOLICITUD.find((e) => e.codigo === estatus) ||
    CATALOGO_ESTATUS_SOLICITUD[0]
  );
}
