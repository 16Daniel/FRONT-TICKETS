export interface DecisionDireccionDesarrollo {
  autorizada: boolean;
  idUsuario: string;
  nombreUsuario: string;
  fecha: Date;
  motivoDescarte?: string;
  comentarios?: string;
}
