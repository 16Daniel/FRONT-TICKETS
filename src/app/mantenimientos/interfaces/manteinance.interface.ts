import { Observable } from "rxjs";
import { CreateMantenimientoDto } from "./create-mantenimeinto.interface";
import { ParticipanteChat } from "../../shared/interfaces/participante-chat.model";

export interface IMantenimientoService {
  create(data: CreateMantenimientoDto): Promise<void>;
  calcularPorcentaje(mantenimiento: any): number;
  obtenerMantenimientoVisitaPorFechaArea(fecha: Date, idSucursal: string, estatus?: boolean): Promise<any>;
  obtenerMantenimientoVisitaPorFecha(fecha: Date, estatus?: boolean): Promise<any>;
  getUltimosMantenimientos(idsSucursales: string[]): Observable<any[]>;
  delete(idMantenimiento: string): Promise<void>;
  update(id: string, mantenimiento: any): Promise<void>;
  getById(id: string): Observable<any | undefined>;
  obtenerMantenimientosEntreFechas(
    fechaInicio: Date,
    fechaFin: Date
  ): Promise<any[]>;
  updateLastCommentRead(
    idMantenimiento: string,
    idUsuario: string,
    ultimoComentarioLeido: number,
    participantesActuales?: ParticipanteChat[]
  ): Promise<void>;
  getMantenimientosPorSucursalYFecha(idsSucursales: string[], fecha: Date): Observable<any[]>;
}
