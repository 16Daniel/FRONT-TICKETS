import { Routes } from '@angular/router';
import { permissionGuard } from '../shared/guards/permission.guard';

export const DESARROLLOS_MAIN_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'solicitudes',
    pathMatch: 'full',
  },
  {
    path: 'solicitudes',
    title: 'Solicitudes de Desarrollo',
    canActivate: [permissionGuard('desarrollos.solicitudes.ver')],
    loadComponent: () =>
      import('./pages/solicitudes-page/solicitudes-page.component').then(
        (m) => m.SolicitudesDesarrolloPageComponent
      ),
  },
  {
    path: 'gestion-ti',
    title: 'Gestión TI - Desarrollos',
    canActivate: [permissionGuard('desarrollos.gestion_ti.ver')],
    loadComponent: () =>
      import('./pages/gestion-ti-page/gestion-ti-page.component').then(
        (m) => m.GestionTiPageComponent
      ),
  },
  {
    path: 'autorizaciones',
    title: 'Autorizaciones Dirección',
    canActivate: [permissionGuard('desarrollos.autorizaciones.ver')],
    loadComponent: () =>
      import('./pages/autorizaciones-page/autorizaciones-page.component').then(
        (m) => m.AutorizacionesDireccionPageComponent
      ),
  },
  {
    path: 'backlog',
    title: 'Backlog de Desarrollos',
    canActivate: [permissionGuard('desarrollos.backlog.ver')],
    loadComponent: () =>
      import('./pages/backlog-desarrollos-page/backlog-desarrollos-page.component').then(
        (m) => m.BacklogDesarrollosPageComponent
      ),
  },
  {
    path: 'cultura',
    title: 'Cultura y Capacitación - Desarrollos TI',
    canActivate: [permissionGuard('desarrollos.cultura.ver')],
    loadComponent: () =>
      import('./pages/cultura-desarrollos-page/cultura-desarrollos-page.component').then(
        (m) => m.CulturaDesarrollosPageComponent
      ),
  },
  {
    path: 'tableros',
    title: 'Tableros de Desarrollo',
    canActivate: [permissionGuard('desarrollos.tableros.ver')],
    loadComponent: () =>
      import('./pages/tableros-desarrollo-page/tableros-desarrollo-page.component').then(
        (m) => m.TablerosDesarrolloPageComponent
      ),
  },
  {
    path: 'tableros/:idTablero',
    title: 'Tablero de Desarrollo',
    data: { ambito: 'DESARROLLO' },
    canActivate: [permissionGuard('desarrollos.tableros.ver')],
    loadComponent: () =>
      import('../tareas/pages/tablero-detalle-page/tablero-detalle-page.component').then(
        (m) => m.TableroDetallePageComponent
      ),
  },
  {
    path: 'proyectos',
    title: 'Catálogo de Proyectos TI',
    canActivate: [permissionGuard('desarrollos.proyectos.ver')],
    loadComponent: () =>
      import('./pages/catalogo-proyectos-page/catalogo-proyectos-page.component').then(
        (m) => m.CatalogoProyectosPageComponent
      ),
  },
];

export default DESARROLLOS_MAIN_ROUTES;
