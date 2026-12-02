import { Timestamp } from "@angular/fire/firestore";
import { Sucursal } from "../../sucursales/models/sucursal.model";
import { ComentarioVisita } from "../interfaces/comentario-visita.interface";

export interface VisitaProgramada {
   id?: string | any;
   idUsuario: string;
   idArea: string;
   fecha: Timestamp;
   sucursalesProgramadas: Sucursal[] | any[];
   comentarios: ComentarioVisita[];
}
