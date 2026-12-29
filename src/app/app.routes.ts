import { Routes } from '@angular/router';
import { AuthGuard } from './shared/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: '/main/home-admin',
    pathMatch: 'full',
  },
  {
    path: 'main',
    loadComponent: () => import('./shared/layout/main/main.component'),
    canActivate: [AuthGuard],
    children: [
      {
        path: '',
        loadChildren: () => import('./tickets/tickets.routes')
      },
      {
        path: '',
        loadChildren: () => import('./activos-fijos/activos-fijos.routes').then(m => m.ACTIVOS_FIJOS_MAIN_ROUTES),
      },
      {
        path: '',
        loadChildren: () => import('./mantenimientos/mantenimientos.routes')
      },
      {
        path: '',
        loadChildren: () => import('./roles/roles.routes'),
      },
      {
        path: '',
        loadChildren: () => import('./usuarios/usuarios.routes'),
      },
      {
        path: '',
        loadChildren: () => import('./sucursales/sucursales.routes'),
      },
      {
        path: '',
        loadChildren: () => import('./areas/areas.routes'),
      },
      {
        path: '',
        loadChildren: () => import('./cupones/cupones.routes'),
      },
      {
        path: '',
        loadChildren: () => import('./aceites/aceites.routes').then(m => m.ACEITES_MAIN_ROUTES),
      },
      {
        path: '',
        loadChildren: () => import('./delivery/delivery.routes')
      },
      {
        path: '',
        loadChildren: () => import('./comensales/comensales.routes')
      },
      {
        path: '',
        loadChildren: () => import('./tareas/tareas.routes').then(m => m.TAREAS_MAIN_ROUTES)
      },
      {
        path: 'desarrollos',
        loadChildren: () =>
          import('./desarrollos/desarrollos.routes').then(m => m.DESARROLLOS_MAIN_ROUTES),
      },
      {
        path: '',
        loadChildren: () => import('./pagos/pagos.routes').then(m => m.PAGOS_MAIN_ROUTES),
      },
      {
        path: '',
        loadChildren: () => import('./planeacion/planeacion.routes').then(m => m.PLANEACION_MAIN_ROUTES),
      },
      {
        path: '',
        loadChildren: () => import('./devoluciones/devoluciones.routes'),
      },
      {
        path: 'sin-acceso',
        title: 'Acceso Restringido',
        loadComponent: () => import('./shared/pages/sin-acceso-page/sin-acceso-page.component'),
      },
      {
        path: '',
        redirectTo: '/main/home-admin',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: '',
    canActivate: [AuthGuard],
    loadChildren: () => import('./activos-fijos/activos-fijos.routes').then(m => m.ACTIVOS_FIJOS_ROOT_ROUTES),
  },
  {
    path: '',
    canActivate: [AuthGuard],
    loadChildren: () => import('./usuarios/usuarios.routes').then(m => m.USUARIOS_ROOT_ROUTES)
  },
  {
    path: '',
    loadChildren: () => import('./auth/auth.routes'),
  },
  {
    path: '**',
    redirectTo: '/main/home-admin',
  },
];
