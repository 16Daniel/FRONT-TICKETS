import { Injectable } from '@angular/core';
import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  docData,
  Firestore,
  getDocs,
  onSnapshot,
  query,
  updateDoc,
  where,
  writeBatch,
} from '@angular/fire/firestore';
import { BehaviorSubject, map, Observable } from 'rxjs';
import { Tablero } from '../../tareas/models/tablero.model';
import { TablerosService } from '../../tareas/services/tableros.service';
import { Responsable } from '../../usuarios/models/responsable.model';
import { DecisionDireccionDesarrollo } from '../interfaces/decision-direccion-desarrollo.interface';
import { EstatusSolicitudDesarrollo } from '../constants/estatus-solicitud-desarrollo.type';
import { KickoffSolicitudDesarrollo } from '../interfaces/kickoff-solicitud-desarrollo.interface';
import { OpcionesIntegracionTablero } from '../interfaces/opciones-integracion-tablero.interface';
import { TipoAjusteDesarrollo } from '../constants/tipo-ajuste-desarrollo.type';
import { SolicitudDesarrollo } from '../models/solicitud-desarrollo.model';
import { ProyectosDesarrolloService } from './proyectos-desarrollo.service';
import { SolicitudHistorialService } from './solicitud-historial.service';

@Injectable({
  providedIn: 'root',
})
export class SolicitudesDesarrolloService {
  private readonly pathName = 'solicitudes_desarrollo';

  private _solicitudes: SolicitudDesarrollo[] = [];
  private _solicitudesSubject = new BehaviorSubject<SolicitudDesarrollo[]>([]);
  public solicitudes$: Observable<SolicitudDesarrollo[]> =
    this._solicitudesSubject.asObservable();

  private _unsubscribe: (() => void) | null = null;
  private _loaded = false;

  public get solicitudes(): SolicitudDesarrollo[] {
    return this._solicitudes;
  }

  constructor(
    private firestore: Firestore,
    private historialService: SolicitudHistorialService,
    private proyectosService: ProyectosDesarrolloService,
    private tablerosService: TablerosService
  ) {
    this.initListener();
  }

  public initListener(): void {
    if (this._loaded) return;

    const collectionRef = collection(this.firestore, this.pathName);
    const q = query(collectionRef, where('eliminado', '==', false));

    this._unsubscribe = onSnapshot(q, (snapshot) => {
      this._solicitudes = snapshot.docs
        .map((docSnap) =>
          this.normalizar({
            id: docSnap.id,
            ...(docSnap.data() as Omit<SolicitudDesarrollo, 'id'>),
          })
        )
        .sort((a, b) => {
          const fa = a.fechaCreacion ? new Date(a.fechaCreacion).getTime() : 0;
          const fb = b.fechaCreacion ? new Date(b.fechaCreacion).getTime() : 0;
          return fb - fa;
        });

      this._solicitudesSubject.next(this._solicitudes);
      this._loaded = true;
    });
  }

  public obtenerPorIdMemoria(id?: string | null): SolicitudDesarrollo | undefined {
    if (!id) return undefined;
    return this._solicitudes.find((s) => s.id === id);
  }

  public getById(idSolicitud: string): Observable<SolicitudDesarrollo> {
    const docRef = doc(this.firestore, `${this.pathName}/${idSolicitud}`);
    return docData(docRef, { idField: 'id' }).pipe(
      map((raw: any) => this.normalizar(raw))
    );
  }

  public async generarSiguienteFolio(): Promise<string> {
    const collectionRef = collection(this.firestore, this.pathName);
    const snapshot = await getDocs(collectionRef);
    let maxNum = snapshot.size;

    snapshot.forEach((docSnap) => {
      const folio = String((docSnap.data() as any)?.folio || '');
      const match = folio.match(/DEV-(\d+)/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    });

    const siguiente = maxNum + 1;
    return `DEV-${String(siguiente).padStart(5, '0')}`;
  }

  // ==================== TRANSICIONES DEL FLUJO BPMN ====================

  async crearSolicitud(
    parcial: Partial<SolicitudDesarrollo>,
    responsableAutor?: Responsable | null
  ): Promise<{ id: string; folio: string }> {
    const folio = await this.generarSiguienteFolio();
    const ahora = new Date();

    const instancia = new SolicitudDesarrollo({
      ...parcial,
      folio,
      estatus: 'PENDIENTE_CLASIFICACION',
      titulo: (parcial.titulo || '').trim(),
      ineficiencia: (parcial.ineficiencia || '').trim(),
      beneficioEsperado: (parcial.beneficioEsperado || '').trim(),
      fechaCreacion: ahora,
      fechaActualizacion: ahora,
      eliminado: false,
    });

    const ref = collection(this.firestore, this.pathName);
    const { id, ...payload } = this.serializarParaFirestore(instancia);
    const docRef = await addDoc(ref, payload);

    await this.historialService.registrarMovimiento(
      docRef.id,
      `Solicitud <b>${this.historialService.escapeHtml(folio)}</b> registrada en estado <b>Pendiente de clasificación</b>`,
      responsableAutor
    );

    return { id: docRef.id, folio };
  }

  async clasificarSolicitud(
    solicitud: SolicitudDesarrollo,
    datos: {
      tipoAjuste: TipoAjusteDesarrollo;
      comentariosClasificacion?: string;
      idUsuarioClasificador: string;
      nombreClasificador: string;
    },
    responsableAutor?: Responsable | null
  ): Promise<EstatusSolicitudDesarrollo> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');

    const tipoAjuste: TipoAjusteDesarrollo = datos.tipoAjuste === 'MAYOR' ? 'MAYOR' : 'MENOR';
    const nuevoEstatus: EstatusSolicitudDesarrollo =
      tipoAjuste === 'MENOR'
        ? 'AUTORIZADA_AJUSTE_MENOR'
        : 'PENDIENTE_AUTORIZACION_DIRECCION';

    const ahora = new Date();
    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    const ordenBacklog =
      tipoAjuste === 'MENOR'
        ? (solicitud.ordenBacklog ?? this.obtenerSiguienteOrdenBacklog())
        : solicitud.ordenBacklog;

    await updateDoc(docRef, {
      tipoAjuste,
      comentariosClasificacion: (datos.comentariosClasificacion || '').trim(),
      idUsuarioClasificador: datos.idUsuarioClasificador || null,
      nombreClasificador: datos.nombreClasificador || '',
      fechaClasificacion: ahora,
      estatus: nuevoEstatus,
      ordenBacklog,
      fechaActualizacion: ahora,
    });

    const etiquetaTipo = tipoAjuste === 'MENOR' ? 'Ajuste menor (≤ 8 h)' : 'Ajuste mayor (> 8 h)';
    await this.historialService.registrarCambioEstatus(
      solicitud.id,
      solicitud.estatus,
      nuevoEstatus,
      `Clasificada como <b>${etiquetaTipo}</b>`,
      responsableAutor
    );

    return nuevoEstatus;
  }

  async resolverAutorizacionDireccion(
    solicitud: SolicitudDesarrollo,
    datos: {
      autorizada: boolean;
      idUsuario: string;
      nombreUsuario: string;
      motivoDescarte?: string;
      comentarios?: string;
    },
    responsableAutor?: Responsable | null
  ): Promise<EstatusSolicitudDesarrollo> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');
    if (!datos.autorizada && !(datos.motivoDescarte || '').trim()) {
      throw new Error('El motivo del descarte es obligatorio.');
    }

    const ahora = new Date();
    const nuevoEstatus: EstatusSolicitudDesarrollo = datos.autorizada
      ? 'AUTORIZADA_PENDIENTE_KICKOFF'
      : 'DESCARTADA';

    const decision: DecisionDireccionDesarrollo = {
      autorizada: datos.autorizada,
      idUsuario: datos.idUsuario,
      nombreUsuario: datos.nombreUsuario,
      fecha: ahora,
      ...(datos.motivoDescarte ? { motivoDescarte: datos.motivoDescarte.trim() } : {}),
      ...(datos.comentarios ? { comentarios: datos.comentarios.trim() } : {}),
    };

    const ordenBacklog = datos.autorizada
      ? (solicitud.ordenBacklog ?? this.obtenerSiguienteOrdenBacklog())
      : solicitud.ordenBacklog;

    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    await updateDoc(docRef, {
      decisionDireccion: this.serializarParaFirestore(decision),
      estatus: nuevoEstatus,
      ordenBacklog,
      fechaActualizacion: ahora,
    });

    const detalle = datos.autorizada
      ? 'Iniciativa autorizada por Dirección General'
      : `Iniciativa descartada por Dirección General. Motivo: <i>${this.historialService.escapeHtml(
          datos.motivoDescarte || ''
        )}</i>`;

    await this.historialService.registrarCambioEstatus(
      solicitud.id,
      solicitud.estatus,
      nuevoEstatus,
      detalle,
      responsableAutor
    );

    return nuevoEstatus;
  }

  async definirIntegracionYTablero(
    solicitud: SolicitudDesarrollo,
    opciones: OpcionesIntegracionTablero,
    responsableAutor?: Responsable | null
  ): Promise<{ idProyectoDestino: string; idTableroDestino: string | null }> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');

    let idProyectoDestino = '';
    let nombreProyecto = '';
    let creoProyectoNuevo = Boolean(solicitud.creoProyectoNuevo);

    if (opciones.modoProyecto === 'NUEVO') {
      const nombreNuevo = (opciones.nuevoProyecto?.nombre || '').trim();
      if (!nombreNuevo) {
        throw new Error('Debes indicar el nombre del nuevo proyecto en el catálogo.');
      }
      idProyectoDestino = await this.proyectosService.create({
        nombre: nombreNuevo,
        descripcion: opciones.nuevoProyecto?.descripcion || '',
        color: opciones.nuevoProyecto?.color || '#0F62FE',
        icono: opciones.nuevoProyecto?.icono || 'bx-code-block',
        activo: true,
      });
      nombreProyecto = nombreNuevo;
      creoProyectoNuevo = true;
    } else {
      idProyectoDestino = String(opciones.idProyectoExistente || '').trim();
      if (!idProyectoDestino) {
        throw new Error('Selecciona el proyecto del catálogo donde se integrará el desarrollo.');
      }
      nombreProyecto =
        this.proyectosService.obtenerPorId(idProyectoDestino)?.nombre || 'Proyecto existente';
    }

    let idTableroDestino: string | null = solicitud.idTableroDestino ?? null;
    let detalleTablero = '';

    if (opciones.modoTablero === 'CREAR_NUEVO') {
      const idCreador = responsableAutor?.id || '';
      const idsMiembros = Array.from(
        new Set([
          ...(idCreador ? [idCreador] : []),
          ...(opciones.nuevoTablero?.idsResponsables || []),
        ])
      );
      const nombreTablero =
        (opciones.nuevoTablero?.nombre || '').trim() ||
        `${solicitud.folio} — ${solicitud.titulo}`;

      const nuevoTab = new Tablero({
        nombre: nombreTablero,
        descripcion:
          (opciones.nuevoTablero?.descripcion || '').trim() ||
          solicitud.beneficioEsperado ||
          solicitud.ineficiencia,
        color: opciones.nuevoTablero?.color || '#0F62FE',
        icono: opciones.nuevoTablero?.icono || 'bx-code-block',
        idResponsableCreador: idCreador,
        idsResponsables: idsMiembros,
        visibleGlobal: opciones.nuevoTablero?.visibleGlobal ?? true,
        ambito: 'DESARROLLO',
        idProyectoDesarrollo: idProyectoDestino,
        idSolicitudDesarrollo: solicitud.id,
      });

      idTableroDestino = await this.tablerosService.create(nuevoTab);
      detalleTablero = ` y tablero creado: <b>${this.historialService.escapeHtml(nombreTablero)}</b>`;
    } else if (opciones.modoTablero === 'EXISTENTE') {
      idTableroDestino = opciones.idTableroExistente || null;
      if (idTableroDestino) {
        await this.tablerosService.update(
          {
            ambito: 'DESARROLLO',
            idProyectoDesarrollo: idProyectoDestino,
            idSolicitudDesarrollo: solicitud.id,
          },
          idTableroDestino
        );
        detalleTablero = ' y vinculado a tablero de desarrollo existente';
      }
    }

    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    await updateDoc(docRef, {
      idProyectoDestino,
      idTableroDestino,
      creoProyectoNuevo,
      fechaActualizacion: new Date(),
    });

    await this.historialService.registrarMovimiento(
      solicitud.id,
      `Integración definida en proyecto <b>${this.historialService.escapeHtml(
        nombreProyecto
      )}</b>${creoProyectoNuevo ? ' (alta en catálogo)' : ''}${detalleTablero}`,
      responsableAutor
    );

    return { idProyectoDestino, idTableroDestino };
  }

  async guardarKickoff(
    solicitud: SolicitudDesarrollo,
    kickoff: KickoffSolicitudDesarrollo,
    responsableAutor?: Responsable | null
  ): Promise<void> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');

    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    await updateDoc(docRef, {
      kickoff: this.serializarParaFirestore(kickoff),
      fechaActualizacion: new Date(),
    });

    const flags: string[] = [];
    if (kickoff.requiereComunicacion) flags.push('Comunicación');
    if (kickoff.requiereCapacitacion) flags.push('Capacitación');
    const resumenCultura = flags.length ? ` (Cultura: ${flags.join(' y ')})` : '';

    await this.historialService.registrarMovimiento(
      solicitud.id,
      `Acuerdos de <b>Kick-off técnico</b> registrados${resumenCultura}`,
      responsableAutor
    );
  }

  async actualizarOrdenBacklogLote(
    cambios: { id: string; ordenBacklog: number }[]
  ): Promise<void> {
    if (!cambios?.length) return;
    const batch = writeBatch(this.firestore);
    const ahora = new Date();
    for (const item of cambios) {
      const ref = doc(this.firestore, `${this.pathName}/${item.id}`);
      batch.update(ref, {
        ordenBacklog: item.ordenBacklog,
        fechaActualizacion: ahora,
      });
    }
    await batch.commit();
  }

  private obtenerSiguienteOrdenBacklog(): number {
    const autorizadas = this._solicitudes.filter(
      (s) =>
        s.estatus === 'AUTORIZADA_AJUSTE_MENOR' ||
        s.estatus === 'AUTORIZADA_PENDIENTE_KICKOFF'
    );
    const maxOrden = autorizadas.reduce((max, s, idx) => {
      const val = typeof s.ordenBacklog === 'number' ? s.ordenBacklog : idx + 1;
      return val > max ? val : max;
    }, 0);
    return maxOrden + 1;
  }

  async agregarUsuariosEtiquetados(idSolicitud: string, nuevosIds: string[]): Promise<void> {
    if (!idSolicitud || !nuevosIds?.length) return;
    const docRef = doc(this.firestore, `${this.pathName}/${idSolicitud}`);
    await updateDoc(docRef, {
      usuariosEtiquetados: arrayUnion(...nuevosIds),
    });
  }

  async delete(idSolicitud: string): Promise<void> {
    const docRef = doc(this.firestore, `${this.pathName}/${idSolicitud}`);
    await updateDoc(docRef, {
      eliminado: true,
      fechaActualizacion: new Date(),
    });
  }

  public unsubscribe(): void {
    if (this._unsubscribe) {
      this._unsubscribe();
      this._unsubscribe = null;
      this._loaded = false;
    }
  }

  // ==================== HELPERS ====================

  private normalizarFecha(valor: any): Date | null {
    if (!valor) return null;
    if (valor instanceof Date) return isNaN(valor.getTime()) ? null : valor;
    if (typeof valor?.toDate === 'function') return valor.toDate();
    const parsed = new Date(valor);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  private normalizar(raw: any): SolicitudDesarrollo {
    if (!raw) return new SolicitudDesarrollo();

    const decision = raw.decisionDireccion
      ? {
          ...raw.decisionDireccion,
          fecha: this.normalizarFecha(raw.decisionDireccion.fecha) ?? new Date(),
        }
      : null;

    const kickoff = raw.kickoff
      ? {
          ...raw.kickoff,
          fecha: this.normalizarFecha(raw.kickoff.fecha),
          participantes: Array.isArray(raw.kickoff.participantes)
            ? raw.kickoff.participantes
            : [],
          requiereComunicacion: Boolean(raw.kickoff.requiereComunicacion),
          requiereCapacitacion: Boolean(raw.kickoff.requiereCapacitacion),
        }
      : null;

    const tipoSolicitud =
      raw.tipoSolicitud === 'PROYECTO_NUEVO' || raw.esProyectoNuevoPropuesto
        ? 'PROYECTO_NUEVO'
        : raw.tipoSolicitud === 'MODULO_NUEVO'
          ? 'MODULO_NUEVO'
          : 'MEJORA';

    return new SolicitudDesarrollo({
      ...raw,
      tipoSolicitud,
      fechaCreacion: this.normalizarFecha(raw.fechaCreacion) ?? new Date(),
      fechaActualizacion: this.normalizarFecha(raw.fechaActualizacion),
      fechaClasificacion: this.normalizarFecha(raw.fechaClasificacion),
      decisionDireccion: decision,
      kickoff,
      evidencias: Array.isArray(raw.evidencias) ? raw.evidencias : [],
      usuariosEtiquetados: Array.isArray(raw.usuariosEtiquetados)
        ? raw.usuariosEtiquetados
        : [],
    });
  }

  private serializarParaFirestore(obj: any): any {
    if (obj === null || obj === undefined) return obj;
    if (obj instanceof Date) return obj;
    if (typeof obj?.toDate === 'function') return obj;
    if (Array.isArray(obj)) {
      return obj.map((item) => this.serializarParaFirestore(item));
    }
    if (typeof obj === 'object') {
      const plain: Record<string, any> = {};
      for (const [key, value] of Object.entries(obj)) {
        if (value !== undefined) {
          plain[key] = this.serializarParaFirestore(value);
        }
      }
      return plain;
    }
    return obj;
  }
}
