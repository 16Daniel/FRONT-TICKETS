import { GrupoMenuPermiso } from '../../interfaces/grupo-menu-permiso.interface';

export const GRUPO_PERMISOS_OPERACIONES: GrupoMenuPermiso = {
  idGrupo: 'operaciones',
  tituloGrupo: 'Operaciones',
  iconoGrupo: 'bx bx-briefcase-alt-2',
  descripcionGrupo: 'Tareas, activos fijos, compras, devoluciones, comensales y delivery',
  menus: [
    {
      idMenu: 'operaciones_tareas',
      titulo: 'Proyectos',
      ruta: '/main/tableros-proyectos',
      icono: 'bx bx-check-square',
      permisoVista: 'tareas.ver',
    },
    {
      idMenu: 'operaciones_activos_fijos',
      titulo: 'Activos fijos',
      ruta: '/main/activos-fijos',
      icono: 'bx bx-package',
      permisoVista: 'activos_fijos.ver',
    },
    {
      idMenu: 'operaciones_compras',
      titulo: 'Requisición de compra',
      ruta: '/main/requisicion-compras',
      icono: 'bx bx-shopping-bag',
      permisoVista: 'compras.ver',
    },
    {
      idMenu: 'operaciones_no_conformidad',
      titulo: 'No conformidad',
      ruta: '/main/no-conformidad',
      icono: 'bx bx-error-circle',
      permisoVista: 'devoluciones.no_conformidad.ver',
    },
    {
      idMenu: 'operaciones_comensales',
      titulo: 'Comensales',
      ruta: '/main/comensales',
      icono: 'bx bx-group',
      permisoVista: 'comensales.ver',
    },
    {
      idMenu: 'operaciones_delivery',
      titulo: 'Diccionario delivery',
      ruta: '/main/diccionario-delivery',
      icono: 'bx bx-book-bookmark',
      permisoVista: 'delivery.diccionario.ver',
    },
  ],
};
