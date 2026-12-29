export interface KickoffSolicitudDesarrollo {
  fecha: Date | null;
  participantes: string[];
  reglas: string;
  excepciones: string;
  criteriosAceptacion: string;
  integracionPlataforma: string;
  requiereComunicacion: boolean;
  requiereCapacitacion: boolean;
  notasCultura?: string;
}
