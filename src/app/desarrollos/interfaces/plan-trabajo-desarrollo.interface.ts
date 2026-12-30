import { EntregablePlanTrabajo } from './entregable-plan-trabajo.interface';

export interface PlanTrabajoDesarrollo {
  idTablero: string;
  nombreTablero: string;
  entregables: EntregablePlanTrabajo[];
  totalHorasEstimadas: number;
  fechaInicioEstimada: Date | null;
  fechaFinEstimada: Date | null;
  actividadesComunicacion: string;
  actividadesCapacitacion: string;
  diaReunionSemanal: string;
  horaReunionSemanal: string;
  notasPlan?: string;
  fechaElaboracion: Date;
  elaboradoPor: string;
}
