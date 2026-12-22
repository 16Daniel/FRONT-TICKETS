import { GrupoMenuPermiso } from '../../interfaces/grupo-menu-permiso.interface';

export const GRUPO_PERMISOS_ACEITES: GrupoMenuPermiso = {
  idGrupo: 'aceites',
  tituloGrupo: 'Aceites',
  iconoGrupo: 'bx bx-droplet',
  descripcionGrupo: 'Captura de inventario, recolección y control de aceite',
  menus: [
    {
      idMenu: 'aceites_inventario',
      titulo: 'Inventario',
      ruta: '/main/captura-inventario',
      icono: 'bx bx-clipboard',
      permisoVista: 'inventario.captura.ver',
    },
    {
      idMenu: 'aceites_recoleccion_chofer',
      titulo: 'Recolección de aceite (Chofer)',
      ruta: '/main/recoleccion-aceite-chofer',
      icono: 'bx bxs-droplet',
      permisoVista: 'aceites.recoleccion_chofer.ver',
    },
    {
      idMenu: 'aceites_recoleccion_sucursal',
      titulo: 'Recolección de aceite (Sucursal)',
      ruta: '/main/recoleccion-aceite-sucursal',
      icono: 'bx bx-store-alt',
      permisoVista: 'aceites.recoleccion_sucursal.ver',
    },
    {
      idMenu: 'aceites_control_aceite',
      titulo: 'Control de aceite',
      ruta: '/main/control-aceite',
      icono: 'bx bx-droplet',
      permisoVista: 'aceites.control.ver',
    },
    {
      idMenu: 'aceites_reporte_aceite',
      titulo: 'Reporte de aceite',
      ruta: '/main/reporte-aceite',
      icono: 'bx bx-bar-chart-alt-2',
      permisoVista: 'aceites.reporte.ver',
    },
  ],
};
