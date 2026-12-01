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
      idMenu: 'aceites_recoleccion_aceite',
      titulo: 'Recolección de aceite',
      ruta: '/main/recoleccion-aceite',
      icono: 'bx bxs-droplet',
      permisoVista: 'aceites.recoleccion.ver',
    },
    {
      idMenu: 'aceites_control_aceite',
      titulo: 'Control de aceite',
      ruta: '/main/control-aceite',
      icono: 'bx bx-droplet',
      permisoVista: 'aceites.control.ver',
    },
  ],
};
