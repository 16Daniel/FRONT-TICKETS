import { Injectable } from '@angular/core';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  docData,
  Firestore,
  onSnapshot,
  query,
  updateDoc,
  where,
} from '@angular/fire/firestore';
import { BehaviorSubject, map, Observable } from 'rxjs';
import { AmbitoTablero, Tablero } from '../models/tablero.model';

@Injectable({
  providedIn: 'root',
})
export class TablerosService {
  private pathName: string = 'tableros_tareas';

  private _tableros: Tablero[] = [];
  private _tablerosSubject = new BehaviorSubject<Tablero[]>([]);
  public tableros$: Observable<Tablero[]> = this._tablerosSubject.asObservable();

  private _unsubscribe: (() => void) | null = null;
  private _loaded: boolean = false;

  public get tableros(): Tablero[] {
    return this._tableros;
  }

  constructor(private firestore: Firestore) {
    this.initListener();
  }

  public initListener(): void {
    if (this._loaded) return;

    const collectionRef = collection(this.firestore, this.pathName);
    const q = query(collectionRef, where('eliminado', '==', false));

    this._unsubscribe = onSnapshot(q, (querySnapshot) => {
      this._tableros = querySnapshot.docs
        .map((docSnap) =>
          this.normalizarTablero({
            id: docSnap.id,
            ...(docSnap.data() as Omit<Tablero, 'id'>),
          })
        )
        .sort((a, b) => {
          const fechaA = a.fechaCreacion ? new Date(a.fechaCreacion).getTime() : 0;
          const fechaB = b.fechaCreacion ? new Date(b.fechaCreacion).getTime() : 0;
          return fechaB - fechaA;
        });

      this._tablerosSubject.next(this._tableros);
      this._loaded = true;
    });
  }

  async create(tablero: Tablero): Promise<string> {
    const ref = collection(this.firestore, this.pathName);
    const { id, ...data } = {
      ...tablero,
      fechaCreacion: tablero.fechaCreacion ?? new Date(),
      fechaActualizacion: new Date(),
      ambito: tablero.ambito === 'DESARROLLO' ? 'DESARROLLO' : 'GENERAL',
      idProyectoDesarrollo: tablero.idProyectoDesarrollo ?? null,
      idSolicitudDesarrollo: tablero.idSolicitudDesarrollo ?? null,
      archivado: tablero.archivado ?? false,
      eliminado: false,
    };

    const docRef = await addDoc(ref, data);
    return docRef.id;
  }

  async update(tablero: Partial<Tablero>, idTablero: string): Promise<void> {
    const documentRef = doc(this.firestore, `${this.pathName}/${idTablero}`);
    const { id, ...data } = tablero;
    return updateDoc(documentRef, {
      ...data,
      fechaActualizacion: new Date(),
    });
  }

  async delete(idTablero: string): Promise<void> {
    const docRef = doc(this.firestore, `${this.pathName}/${idTablero}`);
    await updateDoc(docRef, {
      eliminado: true,
      fechaActualizacion: new Date(),
    });
  }

  async archivar(idTablero: string, archivado: boolean = true): Promise<void> {
    const docRef = doc(this.firestore, `${this.pathName}/${idTablero}`);
    await updateDoc(docRef, {
      archivado,
      fechaActualizacion: new Date(),
    });
  }

  async agregarResponsable(idTablero: string, idResponsable: string): Promise<void> {
    const docRef = doc(this.firestore, `${this.pathName}/${idTablero}`);
    await updateDoc(docRef, {
      idsResponsables: arrayUnion(idResponsable),
      fechaActualizacion: new Date(),
    });
  }

  async quitarResponsable(idTablero: string, idResponsable: string): Promise<void> {
    const docRef = doc(this.firestore, `${this.pathName}/${idTablero}`);
    await updateDoc(docRef, {
      idsResponsables: arrayRemove(idResponsable),
      fechaActualizacion: new Date(),
    });
  }

  getById(idTablero: string): Observable<Tablero> {
    const documentRef = doc(this.firestore, `${this.pathName}/${idTablero}`);
    return docData(documentRef, { idField: 'id' }).pipe(
      map((t: any) => this.normalizarTablero(t))
    );
  }

  public obtenerTablerosVisibles(
    idResponsable: string,
    incluirArchivados: boolean = false,
    ambito: AmbitoTablero = 'GENERAL'
  ): Tablero[] {
    return this._tableros.filter((t) => {
      if ((t.ambito || 'GENERAL') !== ambito) return false;
      if (!incluirArchivados && t.archivado) return false;
      if (t.visibleGlobal) return true;
      if (t.idResponsableCreador === idResponsable) return true;
      return t.idsResponsables?.includes(idResponsable) ?? false;
    });
  }

  public unsubscribe(): void {
    if (this._unsubscribe) {
      this._unsubscribe();
      this._unsubscribe = null;
      this._loaded = false;
    }
  }

  private normalizarTablero(t: any): Tablero {
    return new Tablero({
      ...t,
      ambito: t?.ambito === 'DESARROLLO' ? 'DESARROLLO' : 'GENERAL',
      idProyectoDesarrollo: t?.idProyectoDesarrollo ?? null,
      idSolicitudDesarrollo: t?.idSolicitudDesarrollo ?? null,
      idsResponsables: Array.isArray(t?.idsResponsables) ? t.idsResponsables : [],
      fechaCreacion: t?.fechaCreacion?.toDate ? t.fechaCreacion.toDate() : t?.fechaCreacion,
      fechaActualizacion: t?.fechaActualizacion?.toDate
        ? t.fechaActualizacion.toDate()
        : t?.fechaActualizacion ?? null,
    });
  }
}
