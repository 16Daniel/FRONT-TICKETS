export interface SeguimientoCulturaDesarrollo {
  requiereComunicacion: boolean;
  comunicacionCompletada: boolean;
  fechaComunicacion?: Date | null;
  notasComunicacion?: string;
  requiereCapacitacion: boolean;
  capacitacionCompletada: boolean;
  fechaCapacitacion?: Date | null;
  notasCapacitacion?: string;
  actualizadoPor?: string;
}
