import { Modificador } from './modificador.model';

export interface Articulo {
  id: number;
  tienda: number;
  nombre: string;
  codIcg: number;
  codModificador?: number;
  idMenu: number;
  nombreicg: string;
  modificadores: Modificador[];
}
