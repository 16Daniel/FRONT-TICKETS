import { Injectable } from '@angular/core';
import {
  addDoc,
  collection,
  doc,
  Firestore,
  onSnapshot,
  query,
  updateDoc,
  where,
} from '@angular/fire/firestore';
import { BehaviorSubject, map, Observable } from 'rxjs';
import { ProyectoDesarrollo } from '../models/proyecto-desarrollo.model';

@Injectable({
  providedIn: 'root',
})
export class ProyectosDesarrolloService {
  private readonly pathName = 'cat_proyectos_desarrollo';

  private _proyectos: ProyectoDesarrollo[] = [];
  private _proyectosSubject = new BehaviorSubject<ProyectoDesarrollo[]>([]);
  public proyectos$: Observable<ProyectoDesarrollo[]> =
    this._proyectosSubject.asObservable();

  public proyectosActivos$: Observable<ProyectoDesarrollo[]> = this.proyectos$.pipe(
    map((lista) => lista.filter((p) => p.activo !== false))
  );

  private _unsubscribe: (() => void) | null = null;
  private _loaded = false;

  public get proyectos(): ProyectoDesarrollo[] {
    return this._proyectos;
  }

  constructor(private firestore: Firestore) {
    this.initListener();
  }

  public initListener(): void {
    if (this._loaded) return;

    const collectionRef = collection(this.firestore, this.pathName);
    const q = query(collectionRef, where('eliminado', '==', false));

    this._unsubscribe = onSnapshot(q, (snapshot) => {
      this._proyectos = snapshot.docs
        .map((docSnap) =>
          this.normalizar({
            id: docSnap.id,
            ...(docSnap.data() as Omit<ProyectoDesarrollo, 'id'>),
          })
        )
        .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));

      this._proyectosSubject.next(this._proyectos);
      this._loaded = true;
    });
  }

  public obtenerPorId(id?: string | null): ProyectoDesarrollo | undefined {
    if (!id) return undefined;
    return this._proyectos.find((p) => p.id === id);
  }

  async create(parcial: Partial<ProyectoDesarrollo>): Promise<string> {
    const ref = collection(this.firestore, this.pathName);
    const base = new ProyectoDesarrollo(parcial);
    const { id, ...payload } = {
      ...base,
      nombre: (base.nombre || '').trim(),
      descripcion: (base.descripcion || '').trim(),
      activo: base.activo ?? true,
      eliminado: false,
      fechaCreacion: base.fechaCreacion ?? new Date(),
      fechaActualizacion: new Date(),
    };
    const docRef = await addDoc(ref, payload);
    return docRef.id;
  }

  async update(parcial: Partial<ProyectoDesarrollo>, idProyecto: string): Promise<void> {
    const docRef = doc(this.firestore, `${this.pathName}/${idProyecto}`);
    const { id, ...rest } = parcial;
    const payload: Record<string, any> = {
      ...rest,
      fechaActualizacion: new Date(),
    };
    if (typeof payload['nombre'] === 'string') {
      payload['nombre'] = payload['nombre'].trim();
    }
    if (typeof payload['descripcion'] === 'string') {
      payload['descripcion'] = payload['descripcion'].trim();
    }
    await updateDoc(docRef, payload);
  }

  async cambiarActivo(idProyecto: string, activo: boolean): Promise<void> {
    const docRef = doc(this.firestore, `${this.pathName}/${idProyecto}`);
    await updateDoc(docRef, {
      activo,
      fechaActualizacion: new Date(),
    });
  }

  async delete(idProyecto: string): Promise<void> {
    const docRef = doc(this.firestore, `${this.pathName}/${idProyecto}`);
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

  private normalizar(raw: any): ProyectoDesarrollo {
    return new ProyectoDesarrollo({
      ...raw,
      activo: raw?.activo !== false,
      eliminado: Boolean(raw?.eliminado),
      fechaCreacion: raw?.fechaCreacion?.toDate
        ? raw.fechaCreacion.toDate()
        : raw?.fechaCreacion
          ? new Date(raw.fechaCreacion)
          : new Date(),
      fechaActualizacion: raw?.fechaActualizacion?.toDate
        ? raw.fechaActualizacion.toDate()
        : raw?.fechaActualizacion
          ? new Date(raw.fechaActualizacion)
          : null,
    });
  }
}
