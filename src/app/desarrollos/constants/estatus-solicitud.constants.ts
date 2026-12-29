import { EstatusSolicitudDesarrollo } from '../interfaces/estatus-solicitud-desarrollo.type';
import { EstatusSolicitudMeta } from '../interfaces/estatus-solicitud-meta.interface';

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
    icono: 'bx-rocket',
    color: '#6D28D9',
    bg: '#EDE9FE',
    border: '#C4B5FD',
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
];

export function obtenerMetaEstatusSolicitud(
  estatus?: EstatusSolicitudDesarrollo | string | null
): EstatusSolicitudMeta {
  return (
    CATALOGO_ESTATUS_SOLICITUD.find((e) => e.codigo === estatus) ||
    CATALOGO_ESTATUS_SOLICITUD[0]
  );
}
