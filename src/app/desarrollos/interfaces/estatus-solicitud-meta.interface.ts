import { EstatusSolicitudDesarrollo } from '../constants/estatus-solicitud-desarrollo.type';

export interface EstatusSolicitudMeta {
  codigo: EstatusSolicitudDesarrollo;
  etiqueta: string;
  icono: string;
  color: string;
  bg: string;
  border: string;
  carril: string;
}
