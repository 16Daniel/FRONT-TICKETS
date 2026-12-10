import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { MultiSelectModule } from 'primeng/multiselect';
import { Categoria } from '../../models/categoria.model';
import { Subcategoria } from '../../interfaces/subcategoria.interface';
import { ResultadoFormularioNodo } from '../../interfaces/resultado-formulario-nodo.interface';
import { EventoSeleccionMatriz } from '../../interfaces/evento-seleccion-matriz.interface';
import { MatrizUrgencia } from '../../models/matriz-urgencia.model';
import {
  normalizarIdsUsuariosSoporte,
  obtenerIdsUsuariosSoporteNodo,
} from '../../helpers/arbol-categorias.helper';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';

import { SelectorMatrizCriticidadComponent } from '../selector-matriz-criticidad/selector-matriz-criticidad.component';


@Component({
  selector: 'app-formulario-nodo-categoria',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MultiSelectModule,
    SelectorMatrizCriticidadComponent,
  ],
  templateUrl: './formulario-nodo-categoria.component.html',
  styleUrl: './formulario-nodo-categoria.component.scss'
})
export class FormularioNodoCategoriaComponent implements OnInit, OnChanges, OnDestroy {
  @Input() modo: 'crear-raiz' | 'crear-hijo' | 'editar' = 'crear-raiz';
  @Input() nombrePadre?: string = '';
  @Input() nombreArea?: string = '';
  @Input() idArea?: string = '';
  @Input() matrizUrgencia?: MatrizUrgencia | null = null;
  @Input() soporteHeredado?: { idsUsuariosSoporte: string[]; nodoOrigenNombre: string } | null = null;

  @Input() nodoEditar?: Categoria | Subcategoria;
  @Input() bloquearCambioTipo: boolean = false;
  @Input() esAnidado: boolean = false;

  @Output() guardar = new EventEmitter<ResultadoFormularioNodo>();
  @Output() cancelar = new EventEmitter<void>();

  nombre: string = '';
  tipo: 'rama' | 'hoja' = 'rama';
  impacto: number = 2;
  urgencia: number = 2;
  score: number = 4;
  prioridad: string = 'Medio';
  evidenciaObligatoria: boolean = false;
  tipoEvidencia: string = '';
  placeholderDescripcion: string = '';
  requiereProveedor: boolean = false;
  alertaWhatsapp: boolean = false;
  idsUsuariosSoporte: string[] = [];
  analistasArea: { id: string; nombreCompleto: string }[] = [];
  private usuariosSub?: Subscription;

  readonly uid = Math.random().toString(36).slice(2, 9);
  readonly idSwitchEvidencia = `switchEvidenciaObli_${this.uid}`;
  readonly idInputTipoEvidencia = `inputTipoEvidencia_${this.uid}`;
  readonly idInputPlaceholderDesc = `inputPlaceholderDesc_${this.uid}`;
  readonly idSwitchProveedor = `switchRequiereProveedor_${this.uid}`;
  readonly idSwitchWhatsapp = `switchAlertaWhatsapp_${this.uid}`;

  get esAreaCadenaSuministro(): boolean {
    return String(this.idArea ?? '').trim() === '20';
  }

  // Configuración del Tiempo de Resolución
  tiempoResolucion: number = 24;
  unidadResolucion: 'm' | 'h' | 'd' = 'h';

  readonly presetsTiempo = [
    { valor: 15, unidad: 'm' as const, label: '15 m' },
    { valor: 30, unidad: 'm' as const, label: '30 m' },
    { valor: 1, unidad: 'h' as const, label: '1 h' },
    { valor: 2, unidad: 'h' as const, label: '2 h' },
    { valor: 4, unidad: 'h' as const, label: '4 h' },
    { valor: 8, unidad: 'h' as const, label: '8 h' },
    { valor: 1, unidad: 'd' as const, label: '1 d (24 h)' },
    { valor: 2, unidad: 'd' as const, label: '2 d (48 h)' },
    { valor: 3, unidad: 'd' as const, label: '3 d (72 h)' }
  ];

  constructor(
    private usuariosService: UsuariosService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarAnalistasArea();

    if (this.modo === 'editar' && this.nodoEditar) {
      this.nombre = this.nodoEditar.nombre || '';
      this.tipo = this.nodoEditar.tipo || 'rama';
      this.urgencia = this.nodoEditar.urgencia || 2;
      this.score = this.nodoEditar.score || 4;
      this.prioridad = this.nodoEditar.prioridad || 'Medio';
      this.evidenciaObligatoria = this.nodoEditar.evidenciaObligatoria || false;
      this.tipoEvidencia = this.nodoEditar.tipoEvidencia || '';
      this.placeholderDescripcion = this.nodoEditar.placeholderDescripcion || '';
      this.requiereProveedor = this.nodoEditar.requiereProveedor || false;
      this.alertaWhatsapp = this.nodoEditar.alertaWhatsapp || false;
      this.idsUsuariosSoporte = obtenerIdsUsuariosSoporteNodo(this.nodoEditar);

      // Cargar tiempo de resolución configurado
      if (this.nodoEditar.tiempoResolucion) {
        this.tiempoResolucion = this.nodoEditar.tiempoResolucion;
        this.unidadResolucion = this.nodoEditar.unidadResolucion || 'h';
      } else if (this.nodoEditar.horasResolucion) {
        if (this.nodoEditar.horasResolucion < 1) {
          this.tiempoResolucion = Math.round(this.nodoEditar.horasResolucion * 60);
          this.unidadResolucion = 'm';
        } else if (this.nodoEditar.horasResolucion >= 24 && this.nodoEditar.horasResolucion % 24 === 0) {
          this.tiempoResolucion = this.nodoEditar.horasResolucion / 24;
          this.unidadResolucion = 'd';
        } else {
          this.tiempoResolucion = this.nodoEditar.horasResolucion;
          this.unidadResolucion = 'h';
        }
      } else {
        this.tiempoResolucion = 24;
        this.unidadResolucion = 'h';
      }

      // Resolver impacto/criticidad de urgencia (1, 2 o 3)
      let imp = (this.nodoEditar as any).impacto || this.nodoEditar.criticidad;
      if (!imp || imp > 3) {
        if (this.nodoEditar.score && this.nodoEditar.urgencia) {
          imp = Math.round(this.nodoEditar.score / this.nodoEditar.urgencia);
        } else if (this.nodoEditar.prioridad) {
          const p = this.nodoEditar.prioridad.toUpperCase();
          imp = p.includes('CRÍT') || p.includes('CRIT') ? 3 : p.includes('ALT') ? 3 : p.includes('MED') ? 2 : 1;
        } else {
          imp = 2;
        }
      }
      this.impacto = Math.min(3, Math.max(1, imp || 2));
    } else if (this.modo === 'crear-hijo') {
      this.tipo = 'hoja';
      this.tiempoResolucion = 24;
      this.unidadResolucion = 'h';
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['idArea'] && !changes['idArea'].firstChange) {
      this.cargarAnalistasArea();
    }
  }

  ngOnDestroy(): void {
    this.usuariosSub?.unsubscribe();
  }

  private cargarAnalistasArea(): void {
    this.usuariosSub?.unsubscribe();
    if (!this.idArea) {
      this.analistasArea = [];
      return;
    }

    this.usuariosSub = this.usuariosService
      .obtenerUsuariosSoporte(this.idArea)
      .subscribe((usuarios) => {
        this.analistasArea = usuarios
          .map((u) => ({
            id: String(u.id),
            nombreCompleto: `${u.nombre} ${u.apellidoP || ''}`.trim(),
          }))
          .sort((a, b) =>
            a.nombreCompleto.localeCompare(b.nombreCompleto, 'es', { sensitivity: 'base' })
          );
        this.cdr.detectChanges();
      });
  }

  get nombresSoporteHeredado(): string {
    const ids = this.soporteHeredado?.idsUsuariosSoporte || [];
    if (ids.length === 0) return '';
    return ids
      .map((id) => this.analistasArea.find((a) => a.id === String(id))?.nombreCompleto)
      .filter((nombre): nombre is string => Boolean(nombre))
      .join(', ');
  }

  seleccionarPreset(valor: number, unidad: 'm' | 'h' | 'd'): void {
    this.tiempoResolucion = valor;
    this.unidadResolucion = unidad;
  }

  esPresetActivo(valor: number, unidad: 'm' | 'h' | 'd'): boolean {
    return Number(this.tiempoResolucion) === valor && this.unidadResolucion === unidad;
  }

  get horasResolucionCalculadas(): number {
    const val = Number(this.tiempoResolucion) || 0;
    if (this.unidadResolucion === 'm') {
      return Math.round((val / 60) * 100) / 100;
    }
    if (this.unidadResolucion === 'd') {
      return val * 24;
    }
    return val;
  }

  get resumenTiempoResolucion(): string {
    const val = Number(this.tiempoResolucion) || 0;
    if (this.unidadResolucion === 'm') {
      const horas = (val / 60).toFixed(2).replace(/\.?0+$/, '');
      return `${val} ${val === 1 ? 'minuto' : 'minutos'} (${horas} h)`;
    }
    if (this.unidadResolucion === 'd') {
      const horas = val * 24;
      return `${val} ${val === 1 ? 'día' : 'días'} (${horas} h)`;
    }
    if (val >= 24 && val % 24 === 0) {
      const dias = val / 24;
      return `${val} h (${dias} ${dias === 1 ? 'día' : 'días'})`;
    }
    return `${val} horas`;
  }

  alCambiarMatriz(evento: EventoSeleccionMatriz): void {
    this.impacto = evento.impacto;
    this.urgencia = evento.urgencia;
    this.score = evento.score;
    this.prioridad = evento.prioridad;
  }

  get formularioValido(): boolean {
    if (!this.nombre.trim()) return false;
    if (this.tipo === 'hoja' && this.evidenciaObligatoria && !this.tipoEvidencia.trim()) {
      return false;
    }
    return true;
  }

  alGuardar(): void {
    const nombreLimpio = this.nombre.trim();
    if (!this.formularioValido) return;

    const horasRes = this.tipo === 'hoja' ? this.horasResolucionCalculadas : undefined;
    const tiempoRes = this.tipo === 'hoja' ? (Number(this.tiempoResolucion) || 24) : undefined;
    const unidadRes = this.tipo === 'hoja' ? this.unidadResolucion : undefined;
    const requiereEvidencia = this.tipo === 'hoja' ? this.evidenciaObligatoria : false;
    const tipoEvidenciaLimpio = requiereEvidencia ? this.tipoEvidencia.trim() : undefined;
    const placeholderDescripcionLimpio =
      this.tipo === 'hoja' && this.placeholderDescripcion.trim()
        ? this.placeholderDescripcion.trim()
        : undefined;

    const idsSoporteLimpios = normalizarIdsUsuariosSoporte(this.idsUsuariosSoporte);

    this.guardar.emit({
      nombre: nombreLimpio,
      tipo: this.tipo,
      impacto: this.tipo === 'hoja' ? this.impacto : undefined,
      criticidad: this.tipo === 'hoja' ? this.impacto : undefined,
      urgencia: this.tipo === 'hoja' ? this.urgencia : undefined,
      score: this.tipo === 'hoja' ? this.score : undefined,
      prioridad: this.tipo === 'hoja' ? this.prioridad : undefined,
      tiempoResolucion: tiempoRes,
      unidadResolucion: unidadRes,
      horasResolucion: horasRes,
      evidenciaObligatoria: requiereEvidencia,
      tipoEvidencia: tipoEvidenciaLimpio,
      placeholderDescripcion: placeholderDescripcionLimpio,
      requiereProveedor: this.tipo === 'hoja' && this.esAreaCadenaSuministro ? this.requiereProveedor : false,
      alertaWhatsapp: this.tipo === 'hoja' ? this.alertaWhatsapp : false,
      idsUsuariosSoporte: idsSoporteLimpios.length > 0 ? idsSoporteLimpios : undefined
    });
  }
}
