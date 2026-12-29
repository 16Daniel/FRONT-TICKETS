import { Injectable } from '@angular/core';
import { Timestamp } from '@angular/fire/firestore';
import { Bitacora } from '../../shared/interfaces/bitacora.model';
import { BitacoraService } from '../../shared/services/bitacora.service';
import { Responsable } from '../../usuarios/models/responsable.model';
import { obtenerMetaEstatusSolicitud } from '../constants/estatus-solicitud.constants';
import { EstatusSolicitudDesarrollo } from '../interfaces/estatus-solicitud-desarrollo.type';

@Injectable({
  providedIn: 'root',
})
export class SolicitudHistorialService {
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
      modulo: 'DESARROLLOS',
      referenciaId: idLimpio,
      tipo: 'SISTEMA',
      contenido,
      autor,
      fechaCreacion: Timestamp.now(),
    };

    try {
      await this.bitacoraService.addEntrada(entrada);
    } catch (error) {
      console.error('Error al registrar movimiento en historial de solicitud:', error);
    }
  }

  async registrarCambioEstatus(
    referenciaId: string | undefined,
    estatusAnterior: EstatusSolicitudDesarrollo | string,
    estatusNuevo: EstatusSolicitudDesarrollo | string,
    detalleExtra?: string,
    responsableOverride?: Responsable | null
  ): Promise<void> {
    if (!referenciaId || estatusAnterior === estatusNuevo) return;

    const anterior = this.escapeHtml(obtenerMetaEstatusSolicitud(estatusAnterior).etiqueta);
    const nuevo = this.escapeHtml(obtenerMetaEstatusSolicitud(estatusNuevo).etiqueta);
    const extra = detalleExtra ? ` — ${detalleExtra}` : '';

    await this.registrarMovimiento(
      referenciaId,
      `Estatus cambiado de <b>${anterior}</b> a <b>${nuevo}</b>${extra}`,
      responsableOverride
    );
  }

  public escapeHtml(texto: string): string {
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
