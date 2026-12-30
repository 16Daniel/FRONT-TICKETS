import { EstatusSolicitudDesarrollo } from '../constants/estatus-solicitud-desarrollo.type';
import { TipoAjusteDesarrollo } from '../constants/tipo-ajuste-desarrollo.type';
import { TipoSolicitudDesarrollo } from '../constants/tipo-solicitud-desarrollo.type';
import { ArchivoEvidenciaDesarrollo } from '../interfaces/archivo-evidencia-desarrollo.interface';
import { DecisionDireccionDesarrollo } from '../interfaces/decision-direccion-desarrollo.interface';
import { DecisionPlanDireccion } from '../interfaces/decision-plan-direccion.interface';
import { FirmaSolicitudDesarrollo } from '../interfaces/firma-solicitud-desarrollo.interface';
import { JuntaEntregaDesarrollo } from '../interfaces/junta-entrega-desarrollo.interface';
import { KickoffSolicitudDesarrollo } from '../interfaces/kickoff-solicitud-desarrollo.interface';
import { LanzamientoDesarrollo } from '../interfaces/lanzamiento-desarrollo.interface';
import { PlanTrabajoDesarrollo } from '../interfaces/plan-trabajo-desarrollo.interface';
import { SeguimientoCulturaDesarrollo } from '../interfaces/seguimiento-cultura-desarrollo.interface';

export class SolicitudDesarrollo {
  id?: string;
  folio: string = '';
  estatus: EstatusSolicitudDesarrollo = 'PENDIENTE_CLASIFICACION';

  // Solicitante (Gerencia / líder funcional)
  idUsuarioSolicitante: string = '';
  nombreSolicitante: string = '';
  idResponsableSolicitante: string = '';
  idAreaSolicitante: string = '';
  idSucursalSolicitante: string = '';

  // Formulario oficial (Recorte 1 BPMN)
  titulo: string = '';
  tipoSolicitud: TipoSolicitudDesarrollo = 'MEJORA';
  idProyectoSugerido: string | null = null;
  ineficiencia: string = '';
  beneficioEsperado: string = '';
  evidencias: ArchivoEvidenciaDesarrollo[] = [];

  // Clasificación inicial (Recorte 2 BPMN - Jefatura TI)
  tipoAjuste: TipoAjusteDesarrollo | null = null;
  idUsuarioClasificador: string | null = null;
  nombreClasificador: string = '';
  fechaClasificacion: Date | null = null;
  comentariosClasificacion: string = '';

  // Evaluación ejecutiva inicial (Recorte 2 BPMN - Dirección General)
  decisionDireccion: DecisionDireccionDesarrollo | null = null;

  // Integración con Catálogo de Proyectos y Tableros de Desarrollo
  idProyectoDestino: string | null = null;
  idTableroDestino: string | null = null;
  creoProyectoNuevo: boolean = false;
  ordenBacklog: number | null = null;

  // Kick-off técnico con Líder funcional y Cultura
  kickoff: KickoffSolicitudDesarrollo | null = null;

  // Firma de alcance y criterios de aceptación (Recorte 3 BPMN - Gerencia solicitante)
  firmaAlcance: FirmaSolicitudDesarrollo | null = null;

  // Plan de trabajo generado desde el Tablero (Recorte 3-4 BPMN - Jefatura TI)
  planTrabajo: PlanTrabajoDesarrollo | null = null;

  // Autorización de Plan y asignación de lugar en fila (Recorte 4 BPMN - Dirección General)
  decisionPlanDireccion: DecisionPlanDireccion | null = null;

  // Ejecución, Junta de Cierre y Vueltas de Corrección (Recortes 5-8 BPMN)
  motivoPausaUrgencia: string = '';
  juntaEntrega: JuntaEntregaDesarrollo | null = null;
  vueltasCorreccion: number = 0;
  conformidadEntrega: FirmaSolicitudDesarrollo | null = null;

  // Cultura: Comunicación y Capacitación (Recorte 10 BPMN)
  seguimientoCultura: SeguimientoCulturaDesarrollo | null = null;

  // Lanzamiento, Inventario Oficial y Cierre (Recorte 9 BPMN)
  lanzamiento: LanzamientoDesarrollo | null = null;

  // Seguimiento y auditoría
  usuariosEtiquetados: string[] = [];
  fechaCreacion: Date = new Date();
  fechaActualizacion: Date | null = null;
  eliminado: boolean = false;

  constructor(init?: Partial<SolicitudDesarrollo>) {
    if (init) {
      Object.assign(this, init);
      this.evidencias = Array.isArray(init.evidencias) ? init.evidencias : [];
      this.usuariosEtiquetados = Array.isArray(init.usuariosEtiquetados)
        ? init.usuariosEtiquetados
        : [];
      this.vueltasCorreccion = Number(init.vueltasCorreccion) || 0;
    }
  }
}
