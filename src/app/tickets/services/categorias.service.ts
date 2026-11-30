import { Injectable } from '@angular/core';
import {
  addDoc,
  collection,
  collectionData,
  doc,
  Firestore,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { Categoria } from '../models/categoria.model';
import { obtenerIdsUsuariosSoporteNodo } from '../helpers/arbol-categorias.helper';

@Injectable({
  providedIn: 'root',
})

export class CategoriasService {
  pathName: string = 'cat_categorias';

  constructor(private firestore: Firestore) {
  }

  private limpiarCamposNoDeseados(obj: any): void {
    if (!obj || typeof obj !== 'object') return;
    delete obj.slaRes;
    delete obj.slaResp;
    delete obj.estimacion;
    delete obj.impacto;
    delete obj.tiempoAtencion;
    if (Array.isArray(obj.subcategorias)) {
      obj.subcategorias.forEach((s: any) => this.limpiarCamposNoDeseados(s));
    }
  }

  async create(categoria: Categoria): Promise<void> {
    const documentRef = doc(this.firestore, `${this.pathName}/${categoria.id}`);

    const snapshot = await getDoc(documentRef);

    if (snapshot.exists()) {
      throw new Error(`La categoria con id ${categoria.id} ya existe.`);
    }

    const payload = JSON.parse(JSON.stringify(categoria));
    this.limpiarCamposNoDeseados(payload);
    console.log('[CategoriasService] Payload POST create (limpio):', JSON.stringify(payload, null, 2));
    await setDoc(documentRef, payload);
  }

  get(idArea?: string): Observable<Categoria[]> {
    return new Observable<Categoria[]>((observer) => {
      const collectionRef = collection(this.firestore, this.pathName);

      // Arreglo para los filtros
      const constraints = [where('eliminado', '==', false)];
      if (idArea) {
        constraints.push(where('idArea', '==', parseInt(idArea)));
      }

      const q = query(collectionRef, ...constraints);

      const unsubscribe = onSnapshot(
        q,
        (querySnapshot) => {
          const categorias: Categoria[] = querySnapshot.docs.map((doc) => ({
            id: doc.id,
            ...(doc.data() as Omit<Categoria, 'id'>),
          }));

          categorias.sort((a, b) => Number(a.id) - Number(b.id));

          observer.next(categorias);
        },
        (error) => {
          console.error('Error en la suscripción:', error);
          observer.error(error);
        }
      );

      return { unsubscribe };
    });
  }

  async update(categoria: Categoria | any, idCategoria: string): Promise<void> {
    const documentRef = doc(this.firestore, `${this.pathName}/${idCategoria}`);
    const payload = JSON.parse(JSON.stringify(categoria));
    this.limpiarCamposNoDeseados(payload);
    console.log(`[CategoriasService] Payload PUT update (${idCategoria}) (limpio):`, JSON.stringify(payload, null, 2));
    return setDoc(documentRef, payload);
  }

  async delete(idCategoria: string): Promise<void> {
    try {
      const docRef = doc(this.firestore, `${this.pathName}/${idCategoria}`);
      await updateDoc(docRef, {
        eliminado: true,
      });
    } catch (error) {
      console.error('Error al marcar como eliminado:', error);
    }
  }

  getCategoriasprov(idprov: string): Observable<any[]> {
    const vcollection = collection(
      this.firestore,
      'cat_areas/' + idprov + '/cat_categorias'
    );
    return collectionData(vcollection, { idField: 'id' }); // Incluye el ID del documento
  }

  async getCategoria(idprov: string, docId: string): Promise<any> {
    const documentRef = doc(
      this.firestore,
      `/cat_areas/${idprov}/cat_categorias/${docId}`
    ); // Referencia al documento
    const documentSnapshot = await getDoc(documentRef); // Consulta única
    if (documentSnapshot.exists()) {
      return documentSnapshot.data(); // Retorna los datos del documento
    } else {
      throw new Error('Documento no encontrado');
    }
  }

  async obtenerSecuencial(): Promise<number> {
    try {
      const collectionRef = collection(this.firestore, this.pathName);
      const snapshot = await getDocs(collectionRef);
      const count = snapshot.size;
      return count + 1;
    } catch (error) {
      console.error('Error al obtener el count de categorias:', error);
      throw error;
    }
  }

  async quitarUsuarioDeSoporte(idUsuario: string): Promise<void> {
    const uid = String(idUsuario || '').trim();
    if (!uid) return;

    const limpiarEnNodo = (nodo: any): boolean => {
      if (!nodo || typeof nodo !== 'object') return false;
      let modificado = false;

      const idsActuales = obtenerIdsUsuariosSoporteNodo(nodo);
      if (idsActuales.includes(uid)) {
        const restantes = idsActuales.filter((id) => id !== uid);
        delete nodo.idUsuarioSoporte;
        if (restantes.length > 0) {
          nodo.idsUsuariosSoporte = restantes;
        } else {
          delete nodo.idsUsuariosSoporte;
        }
        modificado = true;
      }

      if (Array.isArray(nodo.subcategorias)) {
        for (const sub of nodo.subcategorias) {
          if (limpiarEnNodo(sub)) {
            modificado = true;
          }
        }
      }

      return modificado;
    };

    const collectionRef = collection(this.firestore, this.pathName);
    const snapshot = await getDocs(collectionRef);
    const batch = writeBatch(this.firestore);
    let hayCambios = false;

    for (const d of snapshot.docs) {
      const data = JSON.parse(JSON.stringify(d.data()));
      if (limpiarEnNodo(data)) {
        this.limpiarCamposNoDeseados(data);
        const docRef = doc(this.firestore, `${this.pathName}/${d.id}`);
        batch.set(docRef, data);
        hayCambios = true;
      }
    }

    if (hayCambios) {
      await batch.commit();
    }
  }
}
