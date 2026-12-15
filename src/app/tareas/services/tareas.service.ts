import { Injectable } from '@angular/core';
import {
  addDoc,
  arrayUnion,
  collection,
  collectionData,
  doc,
  docData,
  Firestore,
  query,
  updateDoc,
  where,
} from '@angular/fire/firestore';
import { map, Observable, of } from 'rxjs';
import { ActividadTarea, Subtarea, Tarea, generateSubtareaGUID } from '../models/tarea.model';

@Injectable({
  providedIn: 'root',
})
export class TareasService {
  private pathName: string = 'tareas';

  constructor(private firestore: Firestore) {}

  async create(tarea: Tarea): Promise<string> {
    const ref = collection(this.firestore, this.pathName);
    const { id, ...rest } = this.serializarParaFirestore({
      ...tarea,
      fechaCreacion: tarea.fechaCreacion ?? new Date(),
      eliminado: false,
    });
    const docRef = await addDoc(ref, rest);
    return docRef.id;
  }

  async update(tarea: Partial<Tarea>, idTarea: string): Promise<void> {
    const documentRef = doc(this.firestore, `${this.pathName}/${idTarea}`);
    const { id, ...rest } = this.serializarParaFirestore(tarea);
    return updateDoc(documentRef, rest);
  }

  async agregarUsuariosEtiquetados(idTarea: string, nuevosIds: string[]): Promise<void> {
    if (!idTarea || !nuevosIds?.length) return;
    const documentRef = doc(this.firestore, `${this.pathName}/${idTarea}`);
    return updateDoc(documentRef, {
      usuariosEtiquetados: arrayUnion(...nuevosIds),
    });
  }

  async delete(idTarea: string): Promise<void> {
    const documentRef = doc(this.firestore, `${this.pathName}/${idTarea}`);
    return updateDoc(documentRef, { eliminado: true });
  }

  async archivar(idTarea: string): Promise<void> {
    const documentRef = doc(this.firestore, `${this.pathName}/${idTarea}`);
    return updateDoc(documentRef, {
      idEstatus: '5',
      fechaFin: new Date(),
    });
  }

  async desarchivar(idTarea: string): Promise<void> {
    const documentRef = doc(this.firestore, `${this.pathName}/${idTarea}`);
    return updateDoc(documentRef, {
      idEstatus: '4',
      fechaFin: null,
    });
  }

  getByTablero(idTablero: string): Observable<Tarea[]> {
    if (!idTablero) return of([]);

    const ref = collection(this.firestore, this.pathName);
    const q = query(
      ref,
      where('eliminado', '==', false),
      where('idTablero', '==', idTablero)
    );

    return collectionData(q, { idField: 'id' }).pipe(
      map((tareas: any[]) =>
        tareas
          .filter((t) => ['1', '2', '3', '4'].includes(String(t.idEstatus)))
          .map((t) => this.normalizarTarea(t))
          .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
      )
    );
  }

  getArchivadasByTablero(idTablero: string): Observable<Tarea[]> {
    if (!idTablero) return of([]);

    const ref = collection(this.firestore, this.pathName);
    const q = query(
      ref,
      where('eliminado', '==', false),
      where('idTablero', '==', idTablero)
    );

    return collectionData(q, { idField: 'id' }).pipe(
      map((tareas: any[]) =>
        tareas
          .filter((t) => String(t.idEstatus) === '5')
          .map((t) => this.normalizarTarea(t))
          .sort((a, b) => {
            const fa = a.fechaFin ? new Date(a.fechaFin).getTime() : 0;
            const fb = b.fechaFin ? new Date(b.fechaFin).getTime() : 0;
            return fb - fa;
          })
      )
    );
  }

  getTodasDeTablerosActivos(): Observable<Tarea[]> {
    const ref = collection(this.firestore, this.pathName);
    const q = query(ref, where('eliminado', '==', false));

    return collectionData(q, { idField: 'id' }).pipe(
      map((tareas: any[]) =>
        tareas
          .filter(
            (t) =>
              Boolean(t.idTablero) &&
              ['1', '2', '3', '4'].includes(String(t.idEstatus))
          )
          .map((t) => this.normalizarTarea(t))
      )
    );
  }

  getById(idTarea: string): Observable<Tarea> {
    const documentRef = doc(this.firestore, `${this.pathName}/${idTarea}`);
    return docData(documentRef, { idField: 'id' }).pipe(
      map((t: any) => this.normalizarTarea(t))
    );
  }

  private normalizarFecha(valor: any): Date | null {
    if (!valor) return null;
    if (valor instanceof Date) return isNaN(valor.getTime()) ? null : valor;
    if (typeof valor?.toDate === 'function') return valor.toDate();
    if (typeof valor === 'string') {
      if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        const [y, m, d] = valor.split('-').map(Number);
        return new Date(y, m - 1, d);
      }
      const parsed = new Date(valor);
      return isNaN(parsed.getTime()) ? null : parsed;
    }
    const parsed = new Date(valor);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  private normalizarActividades(actividades: any[]): ActividadTarea[] {
    if (!Array.isArray(actividades)) return [];
    return actividades.map((a) => ({
      id: a.id || generateSubtareaGUID(),
      titulo: a.titulo || '',
      terminado: Boolean(a.terminado),
      idResponsable: a.idResponsable ?? null,
    }));
  }

  private normalizarSubtareas(subtareas: any[]): Subtarea[] {
    if (!Array.isArray(subtareas)) return [];
    return subtareas.map((st) => {
      const legacyInvolucrados = Array.isArray(st.idInvolucrados)
        ? st.idInvolucrados
        : Array.isArray(st.idsResponsables)
          ? st.idsResponsables
          : [];
      const responsable =
        st.idResponsable ?? st.idResponsablePrincipal ?? legacyInvolucrados[0] ?? null;

      return new Subtarea({
        ...st,
        fechaCreacion: this.normalizarFecha(st.fechaCreacion ?? st.fecha) ?? new Date(),
        fechaInicio: this.normalizarFecha(st.fechaInicio),
        fechaFin: this.normalizarFecha(st.fechaFin),
        deathline: this.normalizarFecha(st.deathline),
        idResponsable: responsable,
        idInvolucrados: legacyInvolucrados.filter((id: string) => id && id !== responsable),
        usuariosEtiquetados: Array.isArray(st.usuariosEtiquetados) ? st.usuariosEtiquetados : [],
        actividades: this.normalizarActividades(st.actividades || []),
      });
    });
  }

  private normalizarTarea(t: any): Tarea {
    const legacyInvolucrados = Array.isArray(t.idInvolucrados)
      ? t.idInvolucrados
      : Array.isArray(t.idsResponsables)
        ? t.idsResponsables
        : [];
    const responsable =
      t.idResponsable ?? t.idResponsablePrincipal ?? legacyInvolucrados[0] ?? null;

    return new Tarea({
      ...t,
      idTablero: t.idTablero ?? '',
      fechaCreacion: this.normalizarFecha(t.fechaCreacion ?? t.fecha) ?? new Date(),
      fechaInicio: this.normalizarFecha(t.fechaInicio),
      fechaFin: this.normalizarFecha(t.fechaFin),
      deathline: this.normalizarFecha(t.deathline),
      idResponsable: responsable,
      idInvolucrados: legacyInvolucrados.filter((id: string) => id && id !== responsable),
      usuariosEtiquetados: Array.isArray(t.usuariosEtiquetados) ? t.usuariosEtiquetados : [],
      subtareas: this.normalizarSubtareas(t.subtareas || []),
      actividades: this.normalizarActividades(t.actividades || []),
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
