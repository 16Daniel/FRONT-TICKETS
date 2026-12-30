import { GrupoMenuPermiso } from '../../interfaces/grupo-menu-permiso.interface';

export const GRUPO_PERMISOS_DESARROLLOS: GrupoMenuPermiso = {
  idGrupo: 'desarrollos',
  tituloGrupo: 'Desarrollos TI',
  iconoGrupo: 'bx bx-code-block',
  descripcionGrupo: 'Solicitudes, gestión TI, autorizaciones, backlog, tableros, cultura y catálogo de proyectos',
  menus: [
    {
      idMenu: 'desarrollos_solicitudes',
      titulo: 'Solicitudes',
      ruta: '/main/desarrollos/solicitudes',
      icono: 'bx bx-file-find',
      permisoVista: 'desarrollos.solicitudes.ver',
    },
    {
      idMenu: 'desarrollos_gestion_ti',
      titulo: 'Gestión TI',
      ruta: '/main/desarrollos/gestion-ti',
      icono: 'bx bx-slider-alt',
      permisoVista: 'desarrollos.gestion_ti.ver',
    },
    {
      idMenu: 'desarrollos_autorizaciones',
      titulo: 'Autorizaciones Dirección',
      ruta: '/main/desarrollos/autorizaciones',
      icono: 'bx bx-check-shield',
      permisoVista: 'desarrollos.autorizaciones.ver',
    },
    {
      idMenu: 'desarrollos_backlog',
      titulo: 'Backlog',
      ruta: '/main/desarrollos/backlog',
      icono: 'bx bx-list-ol',
      permisoVista: 'desarrollos.backlog.ver',
    },
    {
      idMenu: 'desarrollos_cultura',
      titulo: 'Cultura y Capacitación',
      ruta: '/main/desarrollos/cultura',
      icono: 'bx bx-broadcast',
      permisoVista: 'desarrollos.cultura.ver',
    },
    {
      idMenu: 'desarrollos_tableros',
      titulo: 'Tableros de Desarrollo',
      ruta: '/main/desarrollos/tableros',
      icono: 'bx bx-columns',
      permisoVista: 'desarrollos.tableros.ver',
    },
    {
      idMenu: 'desarrollos_proyectos',
      titulo: 'Catálogo de Proyectos',
      ruta: '/main/desarrollos/proyectos',
      icono: 'bx bx-folder-open',
      permisoVista: 'desarrollos.proyectos.ver',
    },
  ],
};
