import { Injectable } from '@angular/core';
import {
  Firestore,
  collection,
  collectionData,
  query,
  where,
  doc,
  writeBatch,
  getDocs,
} from '@angular/fire/firestore';
import { Observable, map } from 'rxjs';
import {
  MensajePendiente,
  TipoOrigenMensaje,
} from '../interfaces/mensajes-pendientes.model';

export interface BandejaMensajesUsuario {
  pendientes: MensajePendiente[];
  leidos: MensajePendiente[];
}

@Injectable({
  providedIn: 'root',
})
export class MensajesPendientesService {
  private collectionRef = collection(this.firestore, 'mensajes-pendientes');

  constructor(private firestore: Firestore) {}

  public async crearMensajesPendientes(
    tipoOrigen: TipoOrigenMensaje,
    idOrigen: string,
    comentario: { idUsuario: string; nombre: string; comentario: string },
    participantes?: { idUsuario: string }[] | null
  ): Promise<void> {
    if (!tipoOrigen || !idOrigen || !participantes?.length) {
      return;
    }

    const destinatarios = new Set<string>();
    for (const p of participantes) {
      const idDestino = p?.idUsuario?.trim();
      if (idDestino && idDestino !== comentario.idUsuario) {
        destinatarios.add(idDestino);
      }
    }

    if (destinatarios.size === 0) {
      return;
    }

    const batch = writeBatch(this.firestore);
    const idComentario = crypto.randomUUID();
    const timestamp = new Date();
    const resumenMensaje = this.limpiarResumenMensaje(comentario.comentario);

    for (const idUsuarioDestino of destinatarios) {
      const docRef = doc(this.collectionRef);
      const nuevo: MensajePendiente = {
        idOrigen,
        tipoOrigen,
        idComentario,
        idUsuarioDestino,
        idUsuarioRemitente: comentario.idUsuario,
        nombreRemitente: comentario.nombre,
        ...(resumenMensaje ? { mensaje: resumenMensaje } : {}),
        timestamp,
        leido: false,
      };
      batch.set(docRef, nuevo);
    }

    await batch.commit();
  }

  obtenerPendientesPorUsuario(idUsuario: string): Observable<MensajePendiente[]> {
    const q = query(
      this.collectionRef,
      where('idUsuarioDestino', '==', idUsuario),
      where('leido', '==', false)
    );
    return collectionData(q, { idField: 'id' }) as Observable<MensajePendiente[]>;
  }

  obtenerBandejaPorUsuario(
    idUsuario: string,
    limiteLeidos: number = 10
  ): Observable<BandejaMensajesUsuario> {
    const q = query(
      this.collectionRef,
      where('idUsuarioDestino', '==', idUsuario)
    );

    return (collectionData(q, { idField: 'id' }) as Observable<MensajePendiente[]>).pipe(
      map((mensajes) => {
        const ordenados = [...mensajes].sort(
          (a, b) => this.obtenerTimestampMs(b.timestamp) - this.obtenerTimestampMs(a.timestamp)
        );

        const pendientes: MensajePendiente[] = [];
        const leidos: MensajePendiente[] = [];

        for (const msg of ordenados) {
          if (!msg.leido) {
            pendientes.push(msg);
          } else if (leidos.length < limiteLeidos) {
            leidos.push(msg);
          }
        }

        return { pendientes, leidos };
      })
    );
  }

  async marcarComoLeidos(
    idOrigen: string,
    tipoOrigen: TipoOrigenMensaje,
    idUsuario: string
  ): Promise<void> {
    if (!idOrigen || !tipoOrigen || !idUsuario) {
      return;
    }

    const q = query(
      this.collectionRef,
      where('idOrigen', '==', idOrigen),
      where('tipoOrigen', '==', tipoOrigen),
      where('idUsuarioDestino', '==', idUsuario),
      where('leido', '==', false)
    );

    const snapshot = await getDocs(q);
    if (snapshot.empty) {
      return;
    }

    const batch = writeBatch(this.firestore);
    snapshot.forEach((docSnap) => {
      batch.update(docSnap.ref, { leido: true });
    });

    await batch.commit();
  }

  private limpiarResumenMensaje(raw?: string): string {
    if (!raw) return '';
    const texto = raw
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return texto.length > 90 ? `${texto.slice(0, 90)}…` : texto;
  }

  private obtenerTimestampMs(ts: any): number {
    if (!ts) return 0;
    if (ts instanceof Date) return isNaN(ts.getTime()) ? 0 : ts.getTime();
    if (typeof ts?.toMillis === 'function') return ts.toMillis();
    if (typeof ts?.toDate === 'function') return ts.toDate().getTime();
    if (typeof ts?.seconds === 'number') return ts.seconds * 1000;
    const parsed = new Date(ts).getTime();
    return isNaN(parsed) ? 0 : parsed;
  }
}
