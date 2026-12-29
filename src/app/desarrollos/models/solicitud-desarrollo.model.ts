import { ArchivoEvidenciaDesarrollo } from '../interfaces/archivo-evidencia-desarrollo.interface';
import { DecisionDireccionDesarrollo } from '../interfaces/decision-direccion-desarrollo.interface';
import { EstatusSolicitudDesarrollo } from '../interfaces/estatus-solicitud-desarrollo.type';
import { KickoffSolicitudDesarrollo } from '../interfaces/kickoff-solicitud-desarrollo.interface';
import { TipoAjusteDesarrollo } from '../interfaces/tipo-ajuste-desarrollo.type';
import { TipoSolicitudDesarrollo } from '../interfaces/tipo-solicitud-desarrollo.type';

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
  esProyectoNuevoPropuesto: boolean = false;
  idProyectoSugerido: string | null = null;
  ineficiencia: string = '';
  beneficioEsperado: string = '';
  evidencias: ArchivoEvidenciaDesarrollo[] = [];

  // Clasificación inicial (Recorte 2 BPMN - Jefatura TI)
  horasEstimadasInicial: number | null = null;
  tipoAjuste: TipoAjusteDesarrollo | null = null;
  idUsuarioClasificador: string | null = null;
  nombreClasificador: string = '';
  fechaClasificacion: Date | null = null;
  comentariosClasificacion: string = '';

  // Evaluación ejecutiva (Recorte 2 BPMN - Dirección General)
  decisionDireccion: DecisionDireccionDesarrollo | null = null;

  // Integración con Catálogo de Proyectos y Tableros de Desarrollo
  idProyectoDestino: string | null = null;
  idTableroDestino: string | null = null;
  creoProyectoNuevo: boolean = false;
  ordenBacklog: number | null = null;

  // Kick-off técnico con Líder funcional y Cultura
  kickoff: KickoffSolicitudDesarrollo | null = null;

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
    }
  }
}
