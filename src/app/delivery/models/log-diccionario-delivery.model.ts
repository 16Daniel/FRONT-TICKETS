export interface LogDiccionarioDelivery {
  id: number;
  articulo: string;
  marca: string;
  plataforma: string;
  modificador?: string | null;
  procesado: boolean;
  sucursal?: string | null;
  idpedido?: string | null;
  jsonpedido?: string | null;
}
