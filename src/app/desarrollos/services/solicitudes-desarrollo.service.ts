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
import { esEstatusEnFilaDesarrollo } from '../constants/estatus-solicitud.constants';
import { EstatusSolicitudDesarrollo } from '../constants/estatus-solicitud-desarrollo.type';
import { TipoAjusteDesarrollo } from '../constants/tipo-ajuste-desarrollo.type';
import { DecisionDireccionDesarrollo } from '../interfaces/decision-direccion-desarrollo.interface';
import { DecisionPlanDireccion } from '../interfaces/decision-plan-direccion.interface';
import { FirmaSolicitudDesarrollo } from '../interfaces/firma-solicitud-desarrollo.interface';
import { JuntaEntregaDesarrollo } from '../interfaces/junta-entrega-desarrollo.interface';
import { KickoffSolicitudDesarrollo } from '../interfaces/kickoff-solicitud-desarrollo.interface';
import { LanzamientoDesarrollo } from '../interfaces/lanzamiento-desarrollo.interface';
import { OpcionesIntegracionTablero } from '../interfaces/opciones-integracion-tablero.interface';
import { PlanTrabajoDesarrollo } from '../interfaces/plan-trabajo-desarrollo.interface';
import { SeguimientoCulturaDesarrollo } from '../interfaces/seguimiento-cultura-desarrollo.interface';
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

  public obtenerColaActivaOrdenada(): SolicitudDesarrollo[] {
    return this._solicitudes
      .filter((s) => esEstatusEnFilaDesarrollo(s.estatus))
      .sort((a, b) => {
        const oa = typeof a.ordenBacklog === 'number' ? a.ordenBacklog : Number.MAX_SAFE_INTEGER;
        const ob = typeof b.ordenBacklog === 'number' ? b.ordenBacklog : Number.MAX_SAFE_INTEGER;
        if (oa !== ob) return oa - ob;
        const fa = a.fechaClasificacion
          ? new Date(a.fechaClasificacion).getTime()
          : new Date(a.fechaCreacion).getTime();
        const fb = b.fechaClasificacion
          ? new Date(b.fechaClasificacion).getTime()
          : new Date(b.fechaCreacion).getTime();
        return fa - fb;
      });
  }

  public requiereCulturaSegunKickoff(sol: SolicitudDesarrollo): boolean {
    if (sol.tipoAjuste !== 'MAYOR') return false;
    return Boolean(sol.kickoff?.requiereComunicacion || sol.kickoff?.requiereCapacitacion);
  }

  public tieneActividadesCulturaPendientes(sol: SolicitudDesarrollo): boolean {
    if (!this.requiereCulturaSegunKickoff(sol)) return false;
    const reqCom = Boolean(sol.kickoff?.requiereComunicacion);
    const reqCap = Boolean(sol.kickoff?.requiereCapacitacion);
    const seg = sol.seguimientoCultura;
    if (reqCom && !seg?.comunicacionCompletada) return true;
    if (reqCap && !seg?.capacitacionCompletada) return true;
    return false;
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

  // ==================== FASE 1: REGISTRO, CLASIFICACIÓN E INICIATIVA ====================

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
    // Ajuste menor entra directo a la fila; ajuste mayor recibe su lugar cuando Dirección autoriza el Plan
    const ordenBacklog =
      tipoAjuste === 'MENOR'
        ? (solicitud.ordenBacklog ?? this.obtenerSiguienteOrdenBacklog())
        : null;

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

    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    await updateDoc(docRef, {
      decisionDireccion: this.serializarParaFirestore(decision),
      estatus: nuevoEstatus,
      fechaActualizacion: ahora,
    });

    const detalle = datos.autorizada
      ? 'Iniciativa autorizada por Dirección General (pasa a kick-off técnico)'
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

    const pasaAEnFila =
      solicitud.estatus === 'AUTORIZADA_AJUSTE_MENOR' &&
      Boolean(idProyectoDestino && idTableroDestino);

    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    const payload: Record<string, any> = {
      idProyectoDestino,
      idTableroDestino,
      creoProyectoNuevo,
      fechaActualizacion: new Date(),
    };
    if (pasaAEnFila) {
      payload['estatus'] = 'EN_FILA';
      if (solicitud.ordenBacklog == null) {
        payload['ordenBacklog'] = this.obtenerSiguienteOrdenBacklog();
      }
    }
    await updateDoc(docRef, payload);

    const detalle = `Integración definida en proyecto <b>${this.historialService.escapeHtml(
      nombreProyecto
    )}</b>${creoProyectoNuevo ? ' (alta en catálogo)' : ''}${detalleTablero}`;

    if (pasaAEnFila) {
      await this.historialService.registrarCambioEstatus(
        solicitud.id,
        solicitud.estatus,
        'EN_FILA',
        detalle,
        responsableAutor
      );
    } else {
      await this.historialService.registrarMovimiento(
        solicitud.id,
        detalle,
        responsableAutor
      );
    }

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

  // ==================== FASE 2A: FIRMA DE ALCANCE Y PLAN DE TRABAJO ====================

  async firmarAlcance(
    solicitud: SolicitudDesarrollo,
    datos: { idUsuario: string; nombreUsuario: string; comentarios?: string },
    responsableAutor?: Responsable | null
  ): Promise<void> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');

    const ahora = new Date();
    const firma: FirmaSolicitudDesarrollo = {
      idUsuario: datos.idUsuario,
      nombreUsuario: datos.nombreUsuario,
      fecha: ahora,
      ...(datos.comentarios ? { comentarios: datos.comentarios.trim() } : {}),
    };

    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    await updateDoc(docRef, {
      firmaAlcance: this.serializarParaFirestore(firma),
      estatus: 'ALCANCE_FIRMADO_EN_PLANEACION',
      fechaActualizacion: ahora,
    });

    await this.historialService.registrarCambioEstatus(
      solicitud.id,
      solicitud.estatus,
      'ALCANCE_FIRMADO_EN_PLANEACION',
      `Alcance y criterios de aceptación firmados por <b>${this.historialService.escapeHtml(
        datos.nombreUsuario
      )}</b>`,
      responsableAutor
    );
  }

  async enviarPlanTrabajoADireccion(
    solicitud: SolicitudDesarrollo,
    plan: PlanTrabajoDesarrollo,
    responsableAutor?: Responsable | null
  ): Promise<void> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');

    const ahora = new Date();
    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    await updateDoc(docRef, {
      planTrabajo: this.serializarParaFirestore(plan),
      estatus: 'PENDIENTE_AUTORIZAR_PLAN',
      fechaActualizacion: ahora,
    });

    await this.historialService.registrarCambioEstatus(
      solicitud.id,
      solicitud.estatus,
      'PENDIENTE_AUTORIZAR_PLAN',
      `Plan de trabajo elaborado (${plan.entregables.length} tarea(s), <b>${plan.totalHorasEstimadas} h</b> estimadas)`,
      responsableAutor
    );
  }

  async resolverAutorizacionPlanDireccion(
    solicitud: SolicitudDesarrollo,
    datos: {
      autorizado: boolean;
      idUsuario: string;
      nombreUsuario: string;
      posicionFila?: number;
      motivoCancelacion?: string;
      comentarios?: string;
    },
    responsableAutor?: Responsable | null
  ): Promise<EstatusSolicitudDesarrollo> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');
    if (!datos.autorizado && !(datos.motivoCancelacion || '').trim()) {
      throw new Error('El motivo de la cancelación es obligatorio.');
    }

    const ahora = new Date();
    const nuevoEstatus: EstatusSolicitudDesarrollo = datos.autorizado ? 'EN_FILA' : 'CANCELADA';

    if (!datos.autorizado) {
      const decisionCancel: DecisionPlanDireccion = {
        autorizado: false,
        idUsuario: datos.idUsuario,
        nombreUsuario: datos.nombreUsuario,
        fecha: ahora,
        posicionAsignada: null,
        motivoCancelacion: (datos.motivoCancelacion || '').trim(),
        ...(datos.comentarios ? { comentarios: datos.comentarios.trim() } : {}),
      };

      const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
      await updateDoc(docRef, {
        decisionPlanDireccion: this.serializarParaFirestore(decisionCancel),
        estatus: 'CANCELADA',
        ordenBacklog: null,
        fechaActualizacion: ahora,
      });

      await this.historialService.registrarCambioEstatus(
        solicitud.id,
        solicitud.estatus,
        'CANCELADA',
        `Plan no autorizado por Dirección. Motivo: <i>${this.historialService.escapeHtml(
          datos.motivoCancelacion || ''
        )}</i>`,
        responsableAutor
      );
      return 'CANCELADA';
    }

    // Insertar en la posición elegida con la fila a la vista (1-based)
    const colaActual = this.obtenerColaActivaOrdenada().filter((s) => s.id && s.id !== solicitud.id);
    const posClamped = Math.max(
      1,
      Math.min(colaActual.length + 1, Number(datos.posicionFila) || colaActual.length + 1)
    );

    const nuevaCola = [...colaActual];
    nuevaCola.splice(posClamped - 1, 0, solicitud);

    const decisionOk: DecisionPlanDireccion = {
      autorizado: true,
      idUsuario: datos.idUsuario,
      nombreUsuario: datos.nombreUsuario,
      fecha: ahora,
      posicionAsignada: posClamped,
      ...(datos.comentarios ? { comentarios: datos.comentarios.trim() } : {}),
    };

    const batch = writeBatch(this.firestore);
    nuevaCola.forEach((item, index) => {
      if (!item.id) return;
      const ref = doc(this.firestore, `${this.pathName}/${item.id}`);
      if (item.id === solicitud.id) {
        batch.update(ref, {
          decisionPlanDireccion: this.serializarParaFirestore(decisionOk),
          estatus: 'EN_FILA',
          ordenBacklog: index + 1,
          fechaActualizacion: ahora,
        });
      } else {
        batch.update(ref, {
          ordenBacklog: index + 1,
        });
      }
    });
    await batch.commit();

    await this.historialService.registrarCambioEstatus(
      solicitud.id,
      solicitud.estatus,
      'EN_FILA',
      `Plan autorizado por Dirección y colocado en la posición <b>#${posClamped}</b> de la fila`,
      responsableAutor
    );

    return nuevoEstatus;
  }

  // ==================== FASE 2B: EJECUCIÓN, JUNTA DE ENTREGA, CULTURA Y CIERRE ====================

  async iniciarDesarrollo(
    solicitud: SolicitudDesarrollo,
    responsableAutor?: Responsable | null
  ): Promise<void> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');
    if (!solicitud.idProyectoDestino || !solicitud.idTableroDestino) {
      throw new Error('Primero debes definir el proyecto y crear/vincular el tablero de desarrollo.');
    }

    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    await updateDoc(docRef, {
      estatus: 'EN_DESARROLLO',
      fechaActualizacion: new Date(),
    });

    await this.historialService.registrarCambioEstatus(
      solicitud.id,
      solicitud.estatus,
      'EN_DESARROLLO',
      'Inició el desarrollo de entregables en el tablero vinculado',
      responsableAutor
    );
  }

  async agendarJuntaEntrega(
    solicitud: SolicitudDesarrollo,
    datos: { fechaAgendada: Date; notasAgenda?: string },
    responsableAutor?: Responsable | null
  ): Promise<void> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');

    const esReagendada = Boolean(solicitud.juntaEntrega);
    const junta: JuntaEntregaDesarrollo = {
      fechaAgendada: datos.fechaAgendada,
      ...(datos.notasAgenda ? { notasAgenda: datos.notasAgenda.trim() } : {}),
      ...(solicitud.juntaEntrega?.ultimoMotivoRechazo
        ? { ultimoMotivoRechazo: solicitud.juntaEntrega.ultimoMotivoRechazo }
        : {}),
      reagendadaCount: esReagendada ? (solicitud.juntaEntrega?.reagendadaCount || 0) + 1 : 0,
    };

    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    await updateDoc(docRef, {
      juntaEntrega: this.serializarParaFirestore(junta),
      estatus: 'LISTA_PARA_JUNTA_ENTREGA',
      fechaActualizacion: new Date(),
    });

    const accionTxt = esReagendada ? 'Junta de cierre reagendada' : 'Junta de cierre y entrega agendada';
    if (solicitud.estatus !== 'LISTA_PARA_JUNTA_ENTREGA') {
      await this.historialService.registrarCambioEstatus(
        solicitud.id,
        solicitud.estatus,
        'LISTA_PARA_JUNTA_ENTREGA',
        `${accionTxt} para el <b>${datos.fechaAgendada.toLocaleDateString('es-MX')}</b>`,
        responsableAutor
      );
    } else {
      await this.historialService.registrarMovimiento(
        solicitud.id,
        `${accionTxt} para el <b>${datos.fechaAgendada.toLocaleDateString('es-MX')}</b>`,
        responsableAutor
      );
    }
  }

  async evaluarEntregaPorGerencia(
    solicitud: SolicitudDesarrollo,
    datos: {
      aceptada: boolean;
      idUsuario: string;
      nombreUsuario: string;
      comentariosOHallazgos?: string;
    },
    responsableAutor?: Responsable | null
  ): Promise<EstatusSolicitudDesarrollo> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');

    const ahora = new Date();

    if (!datos.aceptada) {
      const hallazgos = (datos.comentariosOHallazgos || '').trim();
      if (!hallazgos) {
        throw new Error('Registra los hallazgos a corregir.');
      }

      const nuevasVueltas = (Number(solicitud.vueltasCorreccion) || 0) + 1;
      const juntaActualizada: JuntaEntregaDesarrollo = {
        fechaAgendada: solicitud.juntaEntrega?.fechaAgendada || ahora,
        ...(solicitud.juntaEntrega?.notasAgenda
          ? { notasAgenda: solicitud.juntaEntrega.notasAgenda }
          : {}),
        ultimoMotivoRechazo: hallazgos,
        reagendadaCount: solicitud.juntaEntrega?.reagendadaCount || 0,
      };

      const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
      await updateDoc(docRef, {
        estatus: 'EN_CORRECCION',
        vueltasCorreccion: nuevasVueltas,
        juntaEntrega: this.serializarParaFirestore(juntaActualizada),
        fechaActualizacion: ahora,
      });

      await this.historialService.registrarCambioEstatus(
        solicitud.id,
        solicitud.estatus,
        'EN_CORRECCION',
        `Vuelta de corrección <b>#${nuevasVueltas}</b>. Hallazgos: <i>${this.historialService.escapeHtml(
          hallazgos
        )}</i>`,
        responsableAutor
      );
      return 'EN_CORRECCION';
    }

    // Conformidad firmada -> libera un lugar de desarrollo para el siguiente en la fila
    const firma: FirmaSolicitudDesarrollo = {
      idUsuario: datos.idUsuario,
      nombreUsuario: datos.nombreUsuario,
      fecha: ahora,
      ...(datos.comentariosOHallazgos ? { comentarios: datos.comentariosOHallazgos.trim() } : {}),
    };

    const requiereCultura = this.requiereCulturaSegunKickoff(solicitud);
    const seguimientoCultura: SeguimientoCulturaDesarrollo | null = requiereCultura
      ? {
          requiereComunicacion: Boolean(solicitud.kickoff?.requiereComunicacion),
          comunicacionCompletada: false,
          fechaComunicacion: null,
          notasComunicacion: '',
          requiereCapacitacion: Boolean(solicitud.kickoff?.requiereCapacitacion),
          capacitacionCompletada: false,
          fechaCapacitacion: null,
          notasCapacitacion: '',
        }
      : solicitud.seguimientoCultura;

    const restantesCola = this.obtenerColaActivaOrdenada().filter(
      (s) => s.id && s.id !== solicitud.id
    );

    const batch = writeBatch(this.firestore);
    const solRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    batch.update(solRef, {
      conformidadEntrega: this.serializarParaFirestore(firma),
      estatus: 'CONFORMIDAD_FIRMADA',
      ordenBacklog: null,
      seguimientoCultura: this.serializarParaFirestore(seguimientoCultura),
      fechaActualizacion: ahora,
    });

    restantesCola.forEach((item, idx) => {
      if (!item.id) return;
      batch.update(doc(this.firestore, `${this.pathName}/${item.id}`), {
        ordenBacklog: idx + 1,
      });
    });

    await batch.commit();

    await this.historialService.registrarCambioEstatus(
      solicitud.id,
      solicitud.estatus,
      'CONFORMIDAD_FIRMADA',
      `Conformidad de entrega firmada por <b>${this.historialService.escapeHtml(
        datos.nombreUsuario
      )}</b> (libera lugar en la fila de desarrollo)`,
      responsableAutor
    );

    return 'CONFORMIDAD_FIRMADA';
  }

  async guardarSeguimientoCultura(
    solicitud: SolicitudDesarrollo,
    seguimiento: SeguimientoCulturaDesarrollo,
    responsableAutor?: Responsable | null
  ): Promise<void> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');

    const ahora = new Date();
    const pasaAEnComunicacion = solicitud.estatus === 'CONFORMIDAD_FIRMADA';
    const nuevoEstatus: EstatusSolicitudDesarrollo = pasaAEnComunicacion
      ? 'EN_COMUNICACION_Y_CAPACITACION'
      : solicitud.estatus;

    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    await updateDoc(docRef, {
      seguimientoCultura: this.serializarParaFirestore(seguimiento),
      estatus: nuevoEstatus,
      fechaActualizacion: ahora,
    });

    const completadas: string[] = [];
    if (seguimiento.requiereComunicacion && seguimiento.comunicacionCompletada) {
      completadas.push('Comunicación completada');
    }
    if (seguimiento.requiereCapacitacion && seguimiento.capacitacionCompletada) {
      completadas.push('Capacitación completada');
    }
    const detalle = completadas.length
      ? completadas.join(' • ')
      : 'Avance de comunicación y capacitación actualizado';

    if (pasaAEnComunicacion) {
      await this.historialService.registrarCambioEstatus(
        solicitud.id,
        solicitud.estatus,
        nuevoEstatus,
        detalle,
        responsableAutor
      );
    } else {
      await this.historialService.registrarMovimiento(
        solicitud.id,
        `Cultura: <b>${this.historialService.escapeHtml(detalle)}</b>`,
        responsableAutor
      );
    }
  }

  async programarLanzamiento(
    solicitud: SolicitudDesarrollo,
    datos: { fechaProgramada: Date; notasAcuerdo?: string },
    responsableAutor?: Responsable | null
  ): Promise<void> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');
    if (this.tieneActividadesCulturaPendientes(solicitud)) {
      throw new Error('Solo se puede fijar la fecha de lanzamiento cuando Cultura termina la comunicación y capacitación.');
    }

    const lanzamiento: LanzamientoDesarrollo = {
      ...(solicitud.lanzamiento || {}),
      fechaProgramada: datos.fechaProgramada,
      ...(datos.notasAcuerdo ? { notasAcuerdo: datos.notasAcuerdo.trim() } : {}),
    };

    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    await updateDoc(docRef, {
      lanzamiento: this.serializarParaFirestore(lanzamiento),
      estatus: 'LANZAMIENTO_PROGRAMADO',
      fechaActualizacion: new Date(),
    });

    await this.historialService.registrarCambioEstatus(
      solicitud.id,
      solicitud.estatus,
      'LANZAMIENTO_PROGRAMADO',
      `Fecha de lanzamiento fijada para el <b>${datos.fechaProgramada.toLocaleDateString('es-MX')}</b>`,
      responsableAutor
    );
  }

  async registrarLanzamiento(
    solicitud: SolicitudDesarrollo,
    responsableAutor?: Responsable | null
  ): Promise<void> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');

    const ahora = new Date();
    const lanzamiento: LanzamientoDesarrollo = {
      fechaProgramada: solicitud.lanzamiento?.fechaProgramada || ahora,
      ...(solicitud.lanzamiento?.notasAcuerdo
        ? { notasAcuerdo: solicitud.lanzamiento.notasAcuerdo }
        : {}),
      fechaLanzamientoReal: ahora,
    };

    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    await updateDoc(docRef, {
      lanzamiento: this.serializarParaFirestore(lanzamiento),
      estatus: 'LANZADO',
      fechaActualizacion: ahora,
    });

    await this.historialService.registrarCambioEstatus(
      solicitud.id,
      solicitud.estatus,
      'LANZADO',
      'Desarrollo lanzado en producción',
      responsableAutor
    );
  }

  async cerrarSolicitudConInventario(
    solicitud: SolicitudDesarrollo,
    notasCierre?: string,
    responsableAutor?: Responsable | null
  ): Promise<void> {
    if (!solicitud.id) throw new Error('Solicitud sin identificador.');

    const ahora = new Date();
    const lanzamiento: LanzamientoDesarrollo = {
      fechaProgramada: solicitud.lanzamiento?.fechaProgramada || ahora,
      fechaLanzamientoReal: solicitud.lanzamiento?.fechaLanzamientoReal || ahora,
      ...(solicitud.lanzamiento?.notasAcuerdo
        ? { notasAcuerdo: solicitud.lanzamiento.notasAcuerdo }
        : {}),
      inventarioActualizado: true,
      ...(notasCierre ? { notasCierre: notasCierre.trim() } : {}),
      fechaCierre: ahora,
    };

    const docRef = doc(this.firestore, `${this.pathName}/${solicitud.id}`);
    await updateDoc(docRef, {
      lanzamiento: this.serializarParaFirestore(lanzamiento),
      estatus: 'CERRADA',
      fechaActualizacion: ahora,
    });

    await this.historialService.registrarCambioEstatus(
      solicitud.id,
      solicitud.estatus,
      'CERRADA',
      'Inventario oficial de sistemas verificado/actualizado y solicitud cerrada',
      responsableAutor
    );
  }

  // ==================== REORDENAMIENTO Y UTILIDADES ====================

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
    const enFila = this.obtenerColaActivaOrdenada();
    const maxOrden = enFila.reduce((max, s, idx) => {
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

    const firmaAlcance = raw.firmaAlcance
      ? {
          ...raw.firmaAlcance,
          fecha: this.normalizarFecha(raw.firmaAlcance.fecha) ?? new Date(),
        }
      : null;

    const planTrabajo: PlanTrabajoDesarrollo | null = raw.planTrabajo
      ? {
          ...raw.planTrabajo,
          fechaInicioEstimada: this.normalizarFecha(raw.planTrabajo.fechaInicioEstimada),
          fechaFinEstimada: this.normalizarFecha(raw.planTrabajo.fechaFinEstimada),
          fechaElaboracion: this.normalizarFecha(raw.planTrabajo.fechaElaboracion) ?? new Date(),
          totalHorasEstimadas: Number(raw.planTrabajo.totalHorasEstimadas) || 0,
          entregables: Array.isArray(raw.planTrabajo.entregables)
            ? raw.planTrabajo.entregables.map((e: any) => ({
                ...e,
                fechaInicio: this.normalizarFecha(e.fechaInicio),
                fechaLimite: this.normalizarFecha(e.fechaLimite),
                horasEstimadas: Number(e.horasEstimadas) || 0,
                porcentaje: Number(e.porcentaje) || 0,
              }))
            : [],
        }
      : null;

    const decisionPlanDireccion = raw.decisionPlanDireccion
      ? {
          ...raw.decisionPlanDireccion,
          fecha: this.normalizarFecha(raw.decisionPlanDireccion.fecha) ?? new Date(),
        }
      : null;

    const juntaEntrega = raw.juntaEntrega
      ? {
          ...raw.juntaEntrega,
          fechaAgendada: this.normalizarFecha(raw.juntaEntrega.fechaAgendada) ?? new Date(),
          reagendadaCount: Number(raw.juntaEntrega.reagendadaCount) || 0,
        }
      : null;

    const conformidadEntrega = raw.conformidadEntrega
      ? {
          ...raw.conformidadEntrega,
          fecha: this.normalizarFecha(raw.conformidadEntrega.fecha) ?? new Date(),
        }
      : null;

    const seguimientoCultura = raw.seguimientoCultura
      ? {
          ...raw.seguimientoCultura,
          requiereComunicacion: Boolean(raw.seguimientoCultura.requiereComunicacion),
          comunicacionCompletada: Boolean(raw.seguimientoCultura.comunicacionCompletada),
          fechaComunicacion: this.normalizarFecha(raw.seguimientoCultura.fechaComunicacion),
          requiereCapacitacion: Boolean(raw.seguimientoCultura.requiereCapacitacion),
          capacitacionCompletada: Boolean(raw.seguimientoCultura.capacitacionCompletada),
          fechaCapacitacion: this.normalizarFecha(raw.seguimientoCultura.fechaCapacitacion),
        }
      : null;

    const lanzamiento = raw.lanzamiento
      ? {
          ...raw.lanzamiento,
          fechaProgramada: this.normalizarFecha(raw.lanzamiento.fechaProgramada),
          fechaLanzamientoReal: this.normalizarFecha(raw.lanzamiento.fechaLanzamientoReal),
          fechaCierre: this.normalizarFecha(raw.lanzamiento.fechaCierre),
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
      firmaAlcance,
      planTrabajo,
      decisionPlanDireccion,
      juntaEntrega,
      conformidadEntrega,
      seguimientoCultura,
      lanzamiento,
      vueltasCorreccion: Number(raw.vueltasCorreccion) || 0,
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
