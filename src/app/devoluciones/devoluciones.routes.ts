import { Routes } from '@angular/router';
import { permissionGuard } from '../shared/guards/permission.guard';

export const DEVOLUCIONES_ROUTES: Routes = [
  {
    path: 'no-conformidad',
    title: 'No conformidad',
    loadComponent: () =>
      import('./pages/no-conformidad-page/no-conformidad-page.component'),
    canActivate: [permissionGuard('devoluciones.no_conformidad.ver')],
  },
];

export default DEVOLUCIONES_ROUTES;
