export interface EntregablePlanTrabajo {
  idTarea: string;
  titulo: string;
  responsable: string;
  fechaInicio: Date | null;
  fechaLimite: Date | null;
  horasEstimadas: number;
  porcentaje: number;
}
