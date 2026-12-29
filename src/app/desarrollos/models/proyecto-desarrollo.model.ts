export class ProyectoDesarrollo {
  id?: string;
  nombre: string = '';
  descripcion: string = '';
  color: string = '#0F62FE';
  icono: string = 'bx-code-block';
  activo: boolean = true;
  eliminado: boolean = false;
  fechaCreacion: Date = new Date();
  fechaActualizacion: Date | null = null;

  constructor(init?: Partial<ProyectoDesarrollo>) {
    if (init) {
      Object.assign(this, init);
    }
  }
}
