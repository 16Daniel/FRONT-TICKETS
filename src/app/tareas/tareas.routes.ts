import { Routes } from '@angular/router';
import { permissionGuard } from '../shared/guards/permission.guard';

export const TAREAS_MAIN_ROUTES: Routes = [
  {
    path: 'tableros-tareas',
    title: 'Tareas',
    canActivate: [permissionGuard('tareas.ver')],
    loadComponent: () =>
      import('./pages/tableros-tareas-page/tableros-tareas-page.component').then(m => m.TablerosTareasPageComponent),
  },
  {
    path: 'tableros-tareas/:idTablero',
    title: 'Tablero de Tareas',
    canActivate: [permissionGuard('tareas.ver')],
    loadComponent: () =>
      import('./pages/tablero-detalle-page/tablero-detalle-page.component').then(
        m => m.TableroDetallePageComponent
      ),
  }
];

export default TAREAS_MAIN_ROUTES;
