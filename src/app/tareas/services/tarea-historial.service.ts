import { Injectable } from '@angular/core';
import { Timestamp } from '@angular/fire/firestore';
import { Bitacora } from '../../shared/interfaces/bitacora.model';
import { BitacoraService } from '../../shared/services/bitacora.service';
import { Responsable } from '../../usuarios/models/responsable.model';
import { EstatusTarea } from '../interfaces/estatus-tarea.interface';

const ESTATUS_FALLBACK: Record<string, string> = {
  '1': 'TO DO',
  '2': 'WORKING',
  '3': 'CHECK',
  '4': 'DONE',
  '5': 'ARCHIVADA',
};

@Injectable({
  providedIn: 'root',
})
export class TareaHistorialService {
  constructor(private bitacoraService: BitacoraService) {}

  async registrarMovimiento(
    referenciaId: string | undefined,
    contenido: string,
    responsableOverride?: Responsable | null
  ): Promise<void> {
    const idLimpio = String(referenciaId ?? '').trim();
    if (!idLimpio || !contenido.trim()) return;

    const autor = this.resolverAutor(responsableOverride);
    const entrada: Bitacora = {
      modulo: 'TAREAS',
      referenciaId: idLimpio,
      tipo: 'SISTEMA',
      contenido,
      autor,
      fechaCreacion: Timestamp.now(),
    };

    try {
      await this.bitacoraService.addEntrada(entrada);
    } catch (error) {
      console.error('Error al registrar movimiento en historial de tarea:', error);
    }
  }

  async registrarCambioEstatus(
    referenciaId: string | undefined,
    idEstatusAnterior: string,
    idEstatusNuevo: string,
    estatusCatalogo: EstatusTarea[] = [],
    responsableOverride?: Responsable | null
  ): Promise<void> {
    if (!referenciaId || String(idEstatusAnterior) === String(idEstatusNuevo)) return;

    const nombreAnterior = this.escapeHtml(
      this.obtenerNombreEstatus(idEstatusAnterior, estatusCatalogo)
    );
    const nombreNuevo = this.escapeHtml(
      this.obtenerNombreEstatus(idEstatusNuevo, estatusCatalogo)
    );

    await this.registrarMovimiento(
      referenciaId,
      `Estatus cambiado de <b>${nombreAnterior}</b> a <b>${nombreNuevo}</b>`,
      responsableOverride
    );
  }

  async registrarCambioEstatusSubtareaEnPadre(
    idTareaPadre: string | undefined,
    tituloSubtarea: string,
    idEstatusAnterior: string,
    idEstatusNuevo: string,
    estatusCatalogo: EstatusTarea[] = [],
    responsableOverride?: Responsable | null
  ): Promise<void> {
    if (!idTareaPadre || String(idEstatusAnterior) === String(idEstatusNuevo)) return;

    const tituloEsc = this.escapeHtml(tituloSubtarea || 'Subtarea');
    const nombreAnterior = this.escapeHtml(
      this.obtenerNombreEstatus(idEstatusAnterior, estatusCatalogo)
    );
    const nombreNuevo = this.escapeHtml(
      this.obtenerNombreEstatus(idEstatusNuevo, estatusCatalogo)
    );

    await this.registrarMovimiento(
      idTareaPadre,
      `Subtarea <b>${tituloEsc}</b> movida de <b>${nombreAnterior}</b> a <b>${nombreNuevo}</b>`,
      responsableOverride
    );
  }

  private obtenerNombreEstatus(idEstatus: string, catalogo: EstatusTarea[]): string {
    const idStr = String(idEstatus || '1');
    const encontrado = (catalogo || []).find((e) => String(e.id) === idStr)?.nombre;
    return encontrado || ESTATUS_FALLBACK[idStr] || idStr;
  }

  private escapeHtml(texto: string): string {
    return String(texto ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private resolverAutor(responsableOverride?: Responsable | null): Bitacora['autor'] {
    if (responsableOverride?.id && responsableOverride?.nombre) {
      return {
        id: String(responsableOverride.id),
        nombre: responsableOverride.nombre,
        correo: responsableOverride.correo,
        color: responsableOverride.color || '#94a3b8',
      };
    }

    try {
      const rawResp = localStorage.getItem('responsable-tareas');
      if (rawResp) {
        const resp = JSON.parse(rawResp) as Responsable;
        if (resp?.id || resp?.nombre) {
          return {
            id: String(resp.id || 'SISTEMA'),
            nombre: resp.nombre || 'Sistema',
            correo: resp.correo,
            color: resp.color || '#94a3b8',
          };
        }
      }
    } catch {
      // Fallback a usuario logueado
    }

    try {
      const rawUser = localStorage.getItem('rwuserdatatk');
      if (rawUser) {
        const user = JSON.parse(rawUser);
        const nombreCompleto = [user?.nombre, user?.apellidoP].filter(Boolean).join(' ').trim();
        if (user?.id || nombreCompleto) {
          return {
            id: String(user.id || 'SISTEMA'),
            nombre: nombreCompleto || user.email || 'Usuario',
            correo: user.email,
            color: '#64748b',
          };
        }
      }
    } catch {
      // Fallback final
    }

    return {
      id: 'SISTEMA',
      nombre: 'Sistema',
      color: '#94a3b8',
    };
  }
}
