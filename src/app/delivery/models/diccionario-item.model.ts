export interface DiccionarioItem {
  id: number;
  tienda: number;
  nombre: string;
  codIcg: number;
  esModificador: boolean;
  codModificador?: number;
  idMenu?: number;
}
