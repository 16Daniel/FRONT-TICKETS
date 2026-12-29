export type ModuloBitacora = 'TICKETS' | 'TAREAS' | 'DESARROLLOS';
export type TipoBitacora = 'COMENTARIO' | 'SISTEMA' | 'MITIGACION' | 'COMITE';

export interface Bitacora {
  id?: string;
  modulo: ModuloBitacora;
  referenciaId: string; // Ej. ID del ticket o tarea
  tipo: TipoBitacora;
  contenido: string;
  
  // Basado en Responsable
  autor: {
    id: string; // id del Responsable
    nombre: string;
    correo?: string;
    color?: string;
  };
  
  fechaCreacion: any; // Timestamp de Firestore
  
  archivos?: {
    url: string;
    nombre: string;
    tipo: string;
  }[];
  
  usuariosEtiquetados?: string[]; // IDs de Responsables etiquetados
}
