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
  fechaCreacion: Date = new Date();
  fechaActualizacion: Date | null = null;
  archivado: boolean = false;
  eliminado: boolean = false;

  constructor(init?: Partial<Tablero>) {
    if (init) {
      Object.assign(this, init);
    }
  }
}
