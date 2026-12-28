import { Routes } from '@angular/router';
import { permissionGuard } from '../shared/guards/permission.guard';

export const TAREAS_MAIN_ROUTES: Routes = [
  {
    path: 'tableros-proyectos',
    title: 'Proyectos',
    canActivate: [permissionGuard('tareas.ver')],
    loadComponent: () =>
      import('./pages/tableros-proyectos-page/tableros-proyectos-page.component').then(
        m => m.TablerosProyectosPageComponent
      ),
  },
  {
    path: 'tableros-proyectos/:idTablero',
    title: 'Tablero de Proyectos',
    canActivate: [permissionGuard('tareas.ver')],
    loadComponent: () =>
      import('./pages/tablero-detalle-page/tablero-detalle-page.component').then(
        m => m.TableroDetallePageComponent
      ),
  },
  {
    path: 'tableros-tareas',
    redirectTo: 'tableros-proyectos',
    pathMatch: 'full',
  },
  {
    path: 'tableros-tareas/:idTablero',
    redirectTo: 'tableros-proyectos/:idTablero',
    pathMatch: 'full',
  },
];

export default TAREAS_MAIN_ROUTES;
