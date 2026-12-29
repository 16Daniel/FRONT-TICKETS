import { AmbitoTablero } from '../interfaces/ambito-tablero.type';

export { AmbitoTablero } from '../interfaces/ambito-tablero.type';

export class Tablero {
  id?: string;
  nombre: string = '';
  descripcion: string = '';
  color: string = '#0F62FE';
  icono: string = 'bx-columns';
  idSucursal: string = '';
  idResponsableCreador: string = '';
  idsResponsables: string[] = [];
  visibleGlobal: boolean = false;
  ambito: AmbitoTablero = 'GENERAL';
  idProyectoDesarrollo: string | null = null;
  idSolicitudDesarrollo: string | null = null;
  fechaCreacion: Date = new Date();
  fechaActualizacion: Date | null = null;
  archivado: boolean = false;
  eliminado: boolean = false;

  constructor(init?: Partial<Tablero>) {
    if (init) {
      Object.assign(this, init);
      this.ambito = init.ambito === 'DESARROLLO' ? 'DESARROLLO' : 'GENERAL';
      this.idProyectoDesarrollo = init.idProyectoDesarrollo ?? null;
      this.idSolicitudDesarrollo = init.idSolicitudDesarrollo ?? null;
    }
  }
}
