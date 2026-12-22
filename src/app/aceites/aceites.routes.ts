import { Routes } from '@angular/router';
import { permissionGuard } from '../shared/guards/permission.guard';

/**
 * Rutas que viven dentro de /main
 */
export const ACEITES_MAIN_ROUTES: Routes = [
  {
    path: 'control-aceite',
    title: 'Control de aceite',
    canActivate: [permissionGuard('aceites.control.ver')],
    loadComponent: () =>
      import('./pages/control-aceite-page/control-aceite-page.component'),
  },
  {
    path: 'recoleccion-aceite',
    redirectTo: 'recoleccion-aceite-chofer',
    pathMatch: 'full',
  },
  {
    path: 'recoleccion-aceite-chofer',
    title: 'Recolección de aceite (Chofer)',
    canActivate: [permissionGuard('aceites.recoleccion_chofer.ver')],
    loadComponent: () =>
      import('./pages/recoleccion-aceite-chofer-page/recoleccion-aceite-chofer-page.component'),
  },
  {
    path: 'recoleccion-aceite-sucursal',
    title: 'Recolección de aceite (Sucursal)',
    canActivate: [permissionGuard('aceites.recoleccion_sucursal.ver')],
    loadComponent: () =>
      import('./pages/recoleccion-aceite-sucursal-page/recoleccion-aceite-sucursal-page.component'),
  },
  {
    path: 'captura-inventario',
    title: 'Captura de inventario',
    canActivate: [permissionGuard('inventario.captura.ver')],
    loadComponent: () =>
      import('./pages/captura-inventario-diario-page/captura-inventario-diario-page.component'),
  },
  {
    path: 'reporte-aceite',
    title: 'Reporte de recolección de aceite',
    canActivate: [permissionGuard('aceites.reporte.ver')],
    loadComponent: () =>
      import('./pages/reporte-aceite-page/reporte-aceite-page.component'),
  },
];

export default ACEITES_MAIN_ROUTES;
