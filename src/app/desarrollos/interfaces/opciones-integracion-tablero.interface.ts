export interface OpcionesIntegracionTablero {
  modoProyecto: 'EXISTENTE' | 'NUEVO';
  idProyectoExistente?: string | null;
  nuevoProyecto?: {
    nombre: string;
    descripcion?: string;
    color?: string;
    icono?: string;
  };
  modoTablero: 'CREAR_NUEVO' | 'EXISTENTE' | 'SIN_TABLERO';
  idTableroExistente?: string | null;
  nuevoTablero?: {
    nombre: string;
    descripcion?: string;
    color?: string;
    icono?: string;
    idsResponsables?: string[];
    visibleGlobal?: boolean;
  };
}
