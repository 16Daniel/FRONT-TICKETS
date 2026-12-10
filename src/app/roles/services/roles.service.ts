import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, map } from 'rxjs';
import {
  collection,
  collectionData,
  deleteDoc,
  doc,
  Firestore,
  getDocs,
  onSnapshot,
  setDoc,
  Unsubscribe,
} from '@angular/fire/firestore';
import { Rol } from '../models/rol.model';
import {
  evaluarPermisoParaArea,
  normalizarRolFirestore,
  normalizarRutaInicio,
  sanearReglasAreaPorPermiso,
} from '../constants/catalogo-permisos.constants';

@Injectable({
  providedIn: 'root',
})
export class RolesService implements OnDestroy {
  pathName: string = 'cat_roles';

  private _roles: Rol[] = [];
  private _rolesMap = new Map<string, Rol>();
  private _rolesSubject = new BehaviorSubject<Rol[]>([]);
  public roles$: Observable<Rol[]> = this._rolesSubject.asObservable();

  private _loaded = false;
  private _unsubscribeRoles: Unsubscribe | null = null;
  private _loadPromise: Promise<void> | null = null;
  private _loadResolve: (() => void) | null = null;

  public get roles(): Rol[] {
    return this._roles;
  }

  public get loaded(): boolean {
    return this._loaded;
  }

  constructor(
    private firestore: Firestore,
    private http: HttpClient,
    private ngZone: NgZone
  ) {
    this.initListener();
  }

  ngOnDestroy(): void {
    if (this._unsubscribeRoles) {
      this._unsubscribeRoles();
      this._unsubscribeRoles = null;
    }
  }

  private ordenarRoles(roles: Rol[]): Rol[] {
    return [...roles].sort((a, b) => {
      const numA = parseInt(a.id, 10);
      const numB = parseInt(b.id, 10);
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA - numB;
      }
      return (a.nombre || '').localeCompare(b.nombre || '');
    });
  }

  public initListener(): void {
    if (this._unsubscribeRoles) return;

    if (!this._loaded && !this._loadPromise) {
      this._loadPromise = new Promise<void>((resolve) => {
        this._loadResolve = resolve;
        setTimeout(() => {
          this._loaded = true;
          resolve();
        }, 3000);
      });
    }

    const rolesCollection = collection(this.firestore, this.pathName);
    this._unsubscribeRoles = onSnapshot(
      rolesCollection,
      (snapshot) => {
        const roles = this.ordenarRoles(
          snapshot.docs.map((d) =>
            normalizarRolFirestore({
              id: d.id,
              ...(d.data() as Omit<Rol, 'id'>),
            })
          )
        );

        this._roles = roles;
        this._rolesMap = new Map(roles.map((r) => [String(r.id), r]));
        this._loaded = true;

        if (this._loadResolve) {
          this._loadResolve();
          this._loadResolve = null;
        }

        this.ngZone.run(() => {
          this._rolesSubject.next(this._roles);
        });
      },
      (error) => {
        console.error('[RolesService] Error al escuchar cat_roles:', error);
        this._loaded = true;
        if (this._loadResolve) {
          this._loadResolve();
          this._loadResolve = null;
        }
      }
    );
  }

  public async ensureLoaded(): Promise<void> {
    this.initListener();
    if (this._loaded) return;
    if (this._loadPromise) {
      await this._loadPromise;
    }
  }

  public tienePermisoParaArea(
    idRol: string | number | null | undefined,
    permiso: string,
    idAreaUsuario?: string | number | null
  ): boolean {
    const rolId = String(idRol ?? '').trim();
    if (!rolId) return false;

    const rol = this._rolesMap.get(rolId);
    if (!rol) return false;

    const permisosSet = new Set<string>(Array.isArray(rol.permisos) ? rol.permisos : []);
    return evaluarPermisoParaArea(
      permiso,
      permisosSet,
      rol.reglasAreaPorPermiso,
      idAreaUsuario
    );
  }

  public obtenerRolesConPermiso(
    permiso: string,
    idArea?: string | number | null
  ): string[] {
    return this._roles
      .filter((rol) => this.tienePermisoParaArea(rol.id, permiso, idArea))
      .map((rol) => String(rol.id));
  }

  /**
   * Obtiene los roles directamente desde Firestore (única fuente de la verdad).
   */
  get(): Observable<Rol[]> {
    const rolesCollection = collection(this.firestore, this.pathName);
    return (collectionData(rolesCollection, { idField: 'id' }) as Observable<Rol[]>).pipe(
      map((roles) =>
        this.ordenarRoles((roles || []).map((rol) => normalizarRolFirestore(rol)))
      )
    );
  }

  /**
   * Crea un nuevo rol en Firestore con su configuración y permisos de menú
   */
  async create(rol: Partial<Rol>): Promise<string> {
    const coll = collection(this.firestore, this.pathName);
    const snap = await getDocs(coll);
    let maxId = 0;
    snap.docs.forEach((d) => {
      const num = parseInt(d.id, 10);
      if (!isNaN(num) && num > maxId) maxId = num;
    });
    const nextId = (maxId + 1).toString();
    const docRef = doc(this.firestore, `${this.pathName}/${nextId}`);

    const payload = this.construirPayloadRol(rol, nextId);
    await setDoc(docRef, payload);
    return nextId;
  }

  /**
   * Actualiza un rol existente en Firestore guardando su configuración, permisos y reglas por área
   */
  async update(rol: Partial<Rol>, idRol: string | number): Promise<void> {
    const idStr = String(idRol);
    const docRef = doc(this.firestore, `${this.pathName}/${idStr}`);
    const payload = this.construirPayloadRol(rol, idStr);
    // Se usa mergeFields en lugar de merge: true para reemplazar el mapa reglasAreaPorPermiso completo
    // y permitir eliminar reglas de área previamente guardadas.
    await setDoc(docRef, payload, {
      mergeFields: ['id', 'nombre', 'descripcion', 'rutaInicio', 'permisos', 'reglasAreaPorPermiso'],
    });
  }

  /**
   * Elimina un rol de Firestore
   */
  async delete(idRol: string | number): Promise<void> {
    const docRef = doc(this.firestore, `${this.pathName}/${idRol}`);
    await deleteDoc(docRef);
  }

  private construirPayloadRol(rol: Partial<Rol>, id: string): Record<string, any> {
    const permisos = Array.isArray(rol.permisos) ? [...new Set(rol.permisos)] : [];
    const reglasAreaPorPermiso = sanearReglasAreaPorPermiso(rol.reglasAreaPorPermiso, permisos);

    return {
      id,
      nombre: (rol.nombre || '').trim().toUpperCase(),
      descripcion: (rol.descripcion || '').trim(),
      rutaInicio: normalizarRutaInicio(rol.rutaInicio),
      permisos,
      reglasAreaPorPermiso,
    };
  }

  async postMasivo(data: any[]): Promise<void> {
    try {
      const rolesCollection = collection(this.firestore, this.pathName);
      for (const item of data) {
        const normalizado = normalizarRolFirestore({
          id: item.id.toString(),
          nombre: item.nombre,
          descripcion: item.descripcion,
          rutaInicio: item.rutaInicio,
          permisos: item.permisos,
          reglasAreaPorPermiso: item.reglasAreaPorPermiso,
        });
        await setDoc(
          doc(rolesCollection, item.id.toString()),
          this.construirPayloadRol(normalizado, item.id.toString()),
          {
            mergeFields: [
              'id',
              'nombre',
              'descripcion',
              'rutaInicio',
              'permisos',
              'reglasAreaPorPermiso',
            ],
          }
        );
      }
    } catch (error) {
      console.error('Error al guardar los documentos:', error);
      throw error;
    }
  }

  private loadJson(): Observable<any> {
    return this.http.get('/assets/catalogs/roles.json');
  }
}
