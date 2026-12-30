export interface DecisionPlanDireccion {
  autorizado: boolean;
  idUsuario: string;
  nombreUsuario: string;
  fecha: Date;
  posicionAsignada?: number | null;
  motivoCancelacion?: string;
  comentarios?: string;
}
