import { OpcionRutaInicio } from '../interfaces/opcion-ruta-inicio.interface';

export const RUTA_INICIO_DEFECTO = '/main/home-sucursal';

export const ALIAS_RUTAS_INICIO: Record<string, string> = {
  '/main/home': '/main/home-sucursal',
  '/main/home-s': '/main/home-analista',
  '/main/home-a': '/main/home-admin',
  '/main/home-specialist': '/main/home-analista',
  '/main/recoleccion-aceite': '/main/recoleccion-aceite-chofer',
};

/**
 * Opciones de pantallas de inicio configurables por Rol
 */
export const RUTAS_INICIO_DISPONIBLES: OpcionRutaInicio[] = [
  {
    label: 'Inicio Administrador / Jefatura (/main/home-admin)',
    value: '/main/home-admin',
    descripcion: 'Tablero de gestión global o por jefatura de área',
  },
  {
    label: 'Inicio Sucursal / Corporativo (/main/home-sucursal)',
    value: '/main/home-sucursal',
    descripcion: 'Tablero operativo de tickets para sucursales y corporativo',
  },
  {
    label: 'Inicio Analista de Soporte (/main/home-analista)',
    value: '/main/home-analista',
    descripcion: 'Tablero de atención de tickets asignados a soporte',
  },
  {
    label: 'Mis Tickets (/main/mis-tickets)',
    value: '/main/mis-tickets',
    descripcion: 'Listado directo de tickets del usuario',
  },
  {
    label: 'Recolección de Aceite Chofer (/main/recoleccion-aceite-chofer)',
    value: '/main/recoleccion-aceite-chofer',
    descripcion: 'Vista operativa de recolección de aceite para rutas CEDIS (Chofer)',
  },
];
