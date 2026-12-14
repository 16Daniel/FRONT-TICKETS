import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { InputTextModule } from 'primeng/inputtext';
import { Subscription } from 'rxjs';

import { Categoria } from '../../models/categoria.model';
import { Subcategoria, generateGUID } from '../../interfaces/subcategoria.interface';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { Area } from '../../../areas/models/area.model';
import { AreasService } from '../../../areas/services/areas.service';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { CategoriasService } from '../../services/categorias.service';
import { ResultadoFormularioNodo } from '../../interfaces/resultado-formulario-nodo.interface';

import { TarjetaGuiaMatrizComponent } from '../../components/tarjeta-guia-matriz/tarjeta-guia-matriz.component';
import { FormularioNodoCategoriaComponent } from '../../components/formulario-nodo-categoria/formulario-nodo-categoria.component';
import { NodoArbolCategoriaComponent } from '../../components/nodo-arbol-categoria/nodo-arbol-categoria.component';
import { ConfiguracionMatrizUrgenciaComponent } from '../../components/configuracion-matriz-urgencia/configuracion-matriz-urgencia.component';
import { MatrizUrgencia } from '../../models/matriz-urgencia.model';
import { MatrizUrgenciaService } from '../../services/matriz-urgencia.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-categorias-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    ToastModule,
    ConfirmDialogModule,
    TooltipModule,
    InputTextModule,
    TarjetaGuiaMatrizComponent,
    FormularioNodoCategoriaComponent,
    NodoArbolCategoriaComponent,
    ConfiguracionMatrizUrgenciaComponent,
    PageHeaderComponent
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './categorias-page.component.html',
  styleUrl: './categorias-page.component.scss'
})
export default class CategoriasPageComponent implements OnInit, OnDestroy {
  readonly String = String;
  usuario!: Usuario;
  areas: Area[] = [];
  areaSeleccionadaId: string = '1';
  categorias: Categoria[] = [];
  filtroTexto: string = '';

  matrizUrgenciaActual: MatrizUrgencia | null = null;
  mostrarGuiaMatriz: boolean = false;
  mostrarConfiguracionMatriz: boolean = false;
  nodosExpandidosIds = new Set<string>();

  idNodoParaAgregar: string | null = null;
  idNodoEnEdicion: string | null = null;
  analistasNombreMap: Record<string, string> = {};
  private usuariosSoporte: Usuario[] = [];

  private subscripcionAreas?: Subscription;
  private subscripcionCategorias?: Subscription;
  private subscripcionMatriz?: Subscription;
  private subscripcionUsuarios?: Subscription;

  constructor(
    private messageService: MessageService,
    private categoriasService: CategoriasService,
    private areasService: AreasService,
    private usuariosService: UsuariosService,
    private matrizUrgenciaService: MatrizUrgenciaService,
    private confirmationService: ConfirmationService,
    private cdr: ChangeDetectorRef
  ) {}

  get esRolAdministradorGlobal(): boolean {
    const idRol = String(this.usuario?.idRol ?? '').trim();
    // 1: Super Admin, 9: Dirección
    return idRol === '1' || idRol === '9';
  }

  get idAreaUsuarioSesion(): string {
    return String(this.usuario?.idArea ?? '').trim();
  }

  ngOnInit(): void {
    const rawUser = localStorage.getItem('rwuserdatatk');
    if (rawUser) {
      this.usuario = JSON.parse(rawUser);
    }
    if (!this.esRolAdministradorGlobal) {
      this.areaSeleccionadaId = this.idAreaUsuarioSesion;
    }
    this.cargarAreas();
    this.cargarUsuariosArea();
    if (this.areaSeleccionadaId) {
      this.cargarCategorias();
      this.cargarMatrizArea();
    }
  }

  ngOnDestroy(): void {
    this.subscripcionAreas?.unsubscribe();
    this.subscripcionCategorias?.unsubscribe();
    this.subscripcionMatriz?.unsubscribe();
    this.subscripcionUsuarios?.unsubscribe();
  }

  private cargarUsuariosArea(): void {
    this.subscripcionUsuarios = this.usuariosService
      .obtenerUsuariosSoporte()
      .subscribe((usuarios) => {
        this.usuariosSoporte = usuarios;
        this.actualizarMapaAnalistas();
        this.cdr.detectChanges();
      });
  }

  private actualizarMapaAnalistas(): void {
    const mapa: Record<string, string> = {};
    if (this.areaSeleccionadaId) {
      const areaId = String(this.areaSeleccionadaId);
      for (const u of this.usuariosSoporte) {
        if (String(u.idArea) === areaId) {
          mapa[String(u.id)] = `${u.nombre} ${u.apellidoP || ''}`.trim();
        }
      }
    }
    this.analistasNombreMap = mapa;
  }

  /* Carga de Datos */
  private cargarAreas(): void {
    this.subscripcionAreas = this.areasService.areas$.subscribe((areas: Area[]) => {
      let areasActivas = areas.filter((a: Area) => !a.eliminado && a.activarTickets === true);
      if (!this.esRolAdministradorGlobal) {
        areasActivas = areasActivas.filter(
          (a: Area) => String(a.id) === this.idAreaUsuarioSesion
        );
      }
      this.areas = areasActivas;

      if (this.areas.length > 0 && !this.areas.some((a: Area) => String(a.id) === this.areaSeleccionadaId)) {
        this.areaSeleccionadaId = String(this.areas[0].id);
        this.actualizarMapaAnalistas();
        this.cargarCategorias();
        this.cargarMatrizArea();
      } else {
        this.actualizarMapaAnalistas();
      }
      this.cdr.detectChanges();
    });
  }

  private cargarMatrizArea(): void {
    this.subscripcionMatriz?.unsubscribe();
    this.subscripcionMatriz = this.matrizUrgenciaService
      .obtenerMatrizPorArea(this.areaSeleccionadaId, this.areaActual?.nombre || '')
      .subscribe({
        next: (matriz) => {
          this.matrizUrgenciaActual = matriz;
          this.cdr.detectChanges();
        },
        error: (err) => console.error('Error al cargar la matriz de urgencia en CategoriesPage:', err)
      });
  }

  alGuardarMatriz(matriz: MatrizUrgencia): void {
    this.matrizUrgenciaActual = matriz;
    this.cdr.detectChanges();
  }


  private cargarCategorias(): void {
    this.subscripcionCategorias?.unsubscribe();
    this.subscripcionCategorias = this.categoriasService.get(this.areaSeleccionadaId).subscribe({
      next: (cats) => {
        this.categorias = cats;
        this.categorias.forEach((c) => this.normalizarNodo(c));
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar categorías:', err)
    });
  }

  private normalizarNodo(nodo: Categoria | Subcategoria): void {
    if (!nodo.subcategorias) nodo.subcategorias = [];
    const tieneHijos = nodo.subcategorias.some((s) => !s.eliminado);
    if (!nodo.tipo) {
      nodo.tipo = tieneHijos || (nodo as any).activarSubcategorias ? 'rama' : 'hoja';
    }
    if (nodo.tipo === 'hoja') {
      if (!nodo.score) {
        nodo.urgencia = 2;
        nodo.score = 4;
        nodo.prioridad = 'Medio';
      }
    }
    delete (nodo as any).estimacion;
    delete (nodo as any).slaRes;
    delete (nodo as any).slaResp;
    delete (nodo as any).impacto;
    delete (nodo as any).tiempoAtencion;

    nodo.subcategorias.forEach((h) => this.normalizarNodo(h));
  }

  /* Selector de Área */
  cambiarArea(areaId: string | number): void {
    const areaDestino = String(areaId);
    if (!this.esRolAdministradorGlobal && areaDestino !== this.idAreaUsuarioSesion) {
      return;
    }
    this.areaSeleccionadaId = areaDestino;
    this.idNodoParaAgregar = null;
    this.idNodoEnEdicion = null;
    this.nodosExpandidosIds.clear();
    this.actualizarMapaAnalistas();
    this.cargarCategorias();
    this.cargarMatrizArea();
  }

  get areaActual(): Area | undefined {
    return this.areas.find((a) => String(a.id) === this.areaSeleccionadaId);
  }

  /* Estadísticas y Conteo de Categorías */
  get totalCategoriasRaiz(): number {
    return this.categorias.filter((c) => !c.eliminado).length;
  }

  get totalCategoriasFinales(): number {
    const contarHojas = (n: Categoria | Subcategoria): number => {
      const tieneHijos = n.subcategorias && n.subcategorias.some((s) => !s.eliminado);
      if (n.tipo === 'hoja' || !tieneHijos) return 1;
      return (n.subcategorias || []).filter((h) => !h.eliminado).reduce((acc, h) => acc + contarHojas(h), 0);
    };
    return this.categorias.reduce((acc, cat) => acc + contarHojas(cat), 0);
  }

  get totalCategorias(): number {
    const contar = (n: Categoria | Subcategoria): number => {
      let c = 1;
      if (n.subcategorias) {
        n.subcategorias.filter((h) => !h.eliminado).forEach((h) => (c += contar(h)));
      }
      return c;
    };
    return this.categorias.reduce((acc, cat) => acc + contar(cat), 0);
  }

  /* Expansión del Árbol */
  estaExpandido(id: string | number): boolean {
    return this.nodosExpandidosIds.has(String(id));
  }

  alternarNodo(id: string | number): void {
    const idStr = String(id);
    if (this.nodosExpandidosIds.has(idStr)) {
      this.nodosExpandidosIds.delete(idStr);
    } else {
      this.nodosExpandidosIds.add(idStr);
    }
  }

  alternarExpandirTodos(): void {
    if (this.todosExpandidos) {
      this.nodosExpandidosIds.clear();
    } else {
      const recolectar = (n: Categoria | Subcategoria): void => {
        if (n.tipo === 'rama' || (n.subcategorias && n.subcategorias.some((s) => !s.eliminado))) {
          this.nodosExpandidosIds.add(String(n.id));
        }
        n.subcategorias?.filter((h) => !h.eliminado).forEach(recolectar);
      };
      this.categorias.forEach(recolectar);
    }
  }

  get todosExpandidos(): boolean {
    const ramas: string[] = [];
    const recolectar = (n: Categoria | Subcategoria): void => {
      if (n.tipo === 'rama' || (n.subcategorias && n.subcategorias.some((s) => !s.eliminado))) {
        ramas.push(String(n.id));
      }
      n.subcategorias?.filter((h) => !h.eliminado).forEach(recolectar);
    };
    this.categorias.forEach(recolectar);
    return ramas.length > 0 && ramas.every((id) => this.nodosExpandidosIds.has(id));
  }

  /* Búsqueda Jerárquica */
  buscarInfoNodo(idNodo: string): { nodo: Categoria | Subcategoria; padre: Categoria | Subcategoria | null; categoriaRaiz: Categoria } | null {
    const idBuscado = String(idNodo);
    for (const cat of this.categorias) {
      if (String(cat.id) === idBuscado) return { nodo: cat, padre: null, categoriaRaiz: cat };

      const buscar = (lista: Subcategoria[], p: Categoria | Subcategoria): any => {
        for (const sub of lista) {
          if (String(sub.id) === idBuscado) return { nodo: sub, padre: p, categoriaRaiz: cat };
          if (sub.subcategorias?.length) {
            const r = buscar(sub.subcategorias, sub);
            if (r) return r;
          }
        }
        return null;
      };
      if (cat.subcategorias?.length) {
        const res = buscar(cat.subcategorias, cat);
        if (res) return res;
      }
    }
    return null;
  }

  /* Control de Formularios In-line */
  alternarConfiguracionMatriz(): void {
    this.mostrarConfiguracionMatriz = !this.mostrarConfiguracionMatriz;
    if (this.mostrarConfiguracionMatriz) {
      this.mostrarGuiaMatriz = false;
      this.idNodoParaAgregar = null;
      this.idNodoEnEdicion = null;
    }
  }

  abrirFormularioCrearRaiz(): void {
    this.idNodoEnEdicion = null;
    this.idNodoParaAgregar = this.idNodoParaAgregar === 'RAIZ' ? null : 'RAIZ';
    if (this.idNodoParaAgregar) {
      this.mostrarConfiguracionMatriz = false;
    }
  }

  abrirFormularioAgregarHijo(nodo: Categoria | Subcategoria): void {
    this.idNodoEnEdicion = null;
    this.idNodoParaAgregar = this.idNodoParaAgregar === String(nodo.id) ? null : String(nodo.id);
    this.nodosExpandidosIds.add(String(nodo.id));
  }

  abrirFormularioEditar(nodo: Categoria | Subcategoria): void {
    this.idNodoParaAgregar = null;
    this.idNodoEnEdicion = this.idNodoEnEdicion === String(nodo.id) ? null : String(nodo.id);
  }

  cancelarFormulario(): void {
    this.idNodoParaAgregar = null;
    this.idNodoEnEdicion = null;
  }

  /* Persistencia: Guardar y Editar */
  async guardarNuevoNodo(idPadre: string | null, datos: ResultadoFormularioNodo): Promise<void> {
    try {
      if (idPadre === null || idPadre === 'RAIZ') {
        const nuevoSecuencial = await this.categoriasService.obtenerSecuencial();
        const criticidadUrg = datos.criticidad || datos.impacto || (datos.score && datos.urgencia ? Math.round(datos.score / datos.urgencia) : 2);
        const urgenciaUrg = datos.urgencia || 2;
        const scoreUrg = datos.score || (criticidadUrg * urgenciaUrg);

        const nuevaCat: Categoria = {
          id: nuevoSecuencial,
          idArea: parseInt(this.areaSeleccionadaId, 10),
          nombre: datos.nombre,
          eliminado: false,
          subcategorias: [],
          activarSubcategorias: datos.tipo === 'rama',
          tipo: datos.tipo,
          urgencia: urgenciaUrg,
          score: scoreUrg,
          criticidad: criticidadUrg,
          prioridad: datos.prioridad as any,
          ...(datos.idsUsuariosSoporte?.length ? { idsUsuariosSoporte: datos.idsUsuariosSoporte } : {}),
          ...(datos.tipo === 'hoja' ? {
            tiempoResolucion: datos.tiempoResolucion,
            unidadResolucion: datos.unidadResolucion,
            horasResolucion: datos.horasResolucion,
            evidenciaObligatoria: datos.evidenciaObligatoria,
            tipoEvidencia: datos.evidenciaObligatoria ? datos.tipoEvidencia : undefined,
            placeholderDescripcion: datos.placeholderDescripcion,
            requiereProveedor: datos.requiereProveedor,
            alertaWhatsapp: datos.alertaWhatsapp
          } : {})
        };
        await this.categoriasService.create(nuevaCat);
        this.mostrarMensaje('success', 'Éxito', `Categoría "${datos.nombre}" creada.`);
      } else {
        const info = this.buscarInfoNodo(idPadre);
        if (!info) return;

        if (!info.nodo.subcategorias) info.nodo.subcategorias = [];

        const criticidadUrg = datos.criticidad || datos.impacto || (datos.score && datos.urgencia ? Math.round(datos.score / datos.urgencia) : 2);
        const urgenciaUrg = datos.urgencia || 2;
        const scoreUrg = datos.score || (criticidadUrg * urgenciaUrg);

        const nuevaSub: Subcategoria = {
          id: generateGUID(),
          nombre: datos.nombre,
          eliminado: false,
          tipo: datos.tipo,
          subcategorias: [],
          activarSubcategorias: datos.tipo === 'rama',
          ...(datos.idsUsuariosSoporte?.length ? { idsUsuariosSoporte: datos.idsUsuariosSoporte } : {}),
          ...(datos.tipo === 'hoja' ? {
            urgencia: urgenciaUrg,
            score: scoreUrg,
            criticidad: criticidadUrg,
            prioridad: datos.prioridad as any,
            tiempoResolucion: datos.tiempoResolucion,
            unidadResolucion: datos.unidadResolucion,
            horasResolucion: datos.horasResolucion,
            evidenciaObligatoria: datos.evidenciaObligatoria,
            tipoEvidencia: datos.evidenciaObligatoria ? datos.tipoEvidencia : undefined,
            placeholderDescripcion: datos.placeholderDescripcion,
            requiereProveedor: datos.requiereProveedor,
            alertaWhatsapp: datos.alertaWhatsapp
          } : {})
        };
        info.nodo.subcategorias.push(nuevaSub);
        info.nodo.tipo = 'rama';
        info.nodo.activarSubcategorias = true;

        await this.categoriasService.update(info.categoriaRaiz, String(info.categoriaRaiz.id));
        this.mostrarMensaje('success', 'Éxito', `Subcategoría "${datos.nombre}" agregada.`);
        this.nodosExpandidosIds.add(String(info.nodo.id));
      }
      this.cancelarFormulario();
    } catch (err: any) {
      this.mostrarMensaje('error', 'Error', err.message || 'Error al guardar');
    }
  }

  async guardarEdicionNodo(idNodo: string, datos: ResultadoFormularioNodo): Promise<void> {
    const info = this.buscarInfoNodo(idNodo);
    if (!info) return;

    try {
      const objetivo = info.nodo;
      objetivo.nombre = datos.nombre;
      objetivo.tipo = datos.tipo;
      delete (objetivo as any).idUsuarioSoporte;
      if (datos.idsUsuariosSoporte?.length) {
        objetivo.idsUsuariosSoporte = datos.idsUsuariosSoporte;
      } else {
        delete objetivo.idsUsuariosSoporte;
      }
      if (datos.tipo === 'hoja') {
        const criticidadUrg = datos.criticidad || datos.impacto || (datos.score && datos.urgencia ? Math.round(datos.score / datos.urgencia) : 2);
        const urgenciaUrg = datos.urgencia || 2;
        const scoreUrg = datos.score || (criticidadUrg * urgenciaUrg);

        objetivo.activarSubcategorias = false;
        objetivo.urgencia = urgenciaUrg;
        objetivo.score = scoreUrg;
        objetivo.criticidad = criticidadUrg;
        objetivo.prioridad = datos.prioridad as any;
        objetivo.tiempoResolucion = datos.tiempoResolucion;
        objetivo.unidadResolucion = datos.unidadResolucion;
        objetivo.horasResolucion = datos.horasResolucion;
        objetivo.evidenciaObligatoria = datos.evidenciaObligatoria;
        objetivo.tipoEvidencia = datos.evidenciaObligatoria ? datos.tipoEvidencia : undefined;
        if (datos.placeholderDescripcion) {
          objetivo.placeholderDescripcion = datos.placeholderDescripcion;
        } else {
          delete objetivo.placeholderDescripcion;
        }
        objetivo.requiereProveedor = datos.requiereProveedor;
        objetivo.alertaWhatsapp = datos.alertaWhatsapp;
      } else {
        objetivo.activarSubcategorias = true;
        objetivo.urgencia = undefined;
        objetivo.tiempoResolucion = undefined;
        objetivo.unidadResolucion = undefined;
        objetivo.horasResolucion = undefined;
        objetivo.evidenciaObligatoria = false;
        objetivo.tipoEvidencia = undefined;
        delete objetivo.placeholderDescripcion;
        objetivo.requiereProveedor = false;
        objetivo.alertaWhatsapp = false;
      }
      delete (objetivo as any).estimacion;
      delete (objetivo as any).slaRes;
      delete (objetivo as any).slaResp;
      delete (objetivo as any).impacto;

      await this.categoriasService.update(info.categoriaRaiz, String(info.categoriaRaiz.id));
      this.mostrarMensaje('success', 'Actualizado', `"${datos.nombre}" actualizado.`);
      this.cancelarFormulario();
    } catch (err: any) {
      this.mostrarMensaje('error', 'Error', err.message || 'Error al actualizar');
    }
  }

  /* Eliminación de Nodos (solo si no tiene subcategorías activas dentro) */
  eliminarNodo(nodo: Categoria | Subcategoria): void {
    const info = this.buscarInfoNodo(String(nodo.id));
    if (!info) return;

    const tieneHijos = Boolean(
      info.nodo.subcategorias && info.nodo.subcategorias.some((s) => !s.eliminado)
    );
    if (tieneHijos) {
      this.mostrarMensaje(
        'warn',
        'No se puede eliminar',
        `La rama "${nodo.nombre}" tiene subcategorías dentro. Elimina o vacía su contenido primero.`
      );
      return;
    }

    this.confirmationService.confirm({
      header: '¿Eliminar categoría?',
      message: `¿Estás seguro de eliminar "${nodo.nombre}"?`,
      icon: 'pi pi-trash',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: async () => {
        try {
          info.nodo.eliminado = true;

          if (!info.padre) {
            await this.categoriasService.delete(String(info.categoriaRaiz.id));
          } else {
            await this.categoriasService.update(info.categoriaRaiz, String(info.categoriaRaiz.id));
          }
          this.mostrarMensaje('success', 'Eliminado', `"${nodo.nombre}" eliminado.`);
        } catch (err: any) {
          this.mostrarMensaje('error', 'Error', err.message || 'Error al eliminar');
        }
      }
    });
  }

  private mostrarMensaje(severity: string, summary: string, detail: string): void {
    this.messageService.add({ severity, summary, detail, life: 3000 });
  }
}
