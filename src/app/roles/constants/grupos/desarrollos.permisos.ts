import { GrupoMenuPermiso } from '../../interfaces/grupo-menu-permiso.interface';

export const GRUPO_PERMISOS_DESARROLLOS: GrupoMenuPermiso = {
  idGrupo: 'desarrollos',
  tituloGrupo: 'Desarrollos TI',
  iconoGrupo: 'bx bx-code-block',
  descripcionGrupo: 'Solicitudes de desarrollo, autorizaciones, backlog, tableros y catálogo de proyectos TI',
  menus: [
    {
      idMenu: 'desarrollos_solicitudes',
      titulo: 'Solicitudes',
      ruta: '/main/desarrollos/solicitudes',
      icono: 'bx bx-file-find',
      permisoVista: 'desarrollos.solicitudes.ver',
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
      titulo: 'Backlog y Gestión TI',
      ruta: '/main/desarrollos/backlog',
      icono: 'bx bx-list-check',
      permisoVista: 'desarrollos.backlog.ver',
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
