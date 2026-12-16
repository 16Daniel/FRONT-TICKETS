import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CdkDragDrop, DragDropModule, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';

import { ElementoTablero } from '../../models/elemento-tablero.model';
import { Tablero } from '../../models/tablero.model';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { TarjetaTareaComponent } from '../tarjeta-tarea/tarjeta-tarea.component';

export interface EisenhowerCambioEvent {
  elemento: ElementoTablero;
  idEisenhower: string;
  urgente: string;
  importante: string;
}

interface CuadranteConfig {
  id: '1' | '2' | '3' | '4';
  listId: string;
  codigo: string;
  titulo: string;
  subtitulo: string;
  icon: string;
  cssClass: string;
}

@Component({
  selector: 'app-vista-eisenhower',
  standalone: true,
  imports: [CommonModule, DragDropModule, TarjetaTareaComponent],
  templateUrl: './vista-eisenhower.component.html',
  styleUrl: './vista-eisenhower.component.scss',
})
export class VistaEisenhowerComponent implements OnChanges {
  @Input() elementos: ElementoTablero[] = [];
  @Input() responsablesMap = new Map<string, Responsable>();
  @Input() tablerosMap = new Map<string, Tablero>();
  @Input() mostrarTableroEnTarjeta: boolean = false;

  @Output() seleccionarElemento = new EventEmitter<ElementoTablero>();
  @Output() cambiarCuadrante = new EventEmitter<EisenhowerCambioEvent>();

  c1: ElementoTablero[] = [];
  c2: ElementoTablero[] = [];
  c3: ElementoTablero[] = [];
  c4: ElementoTablero[] = [];
  sinClasificar: ElementoTablero[] = [];

  readonly cuadrantes: CuadranteConfig[] = [
    {
      id: '1',
      listId: 'eisenC1',
      codigo: 'C1',
      titulo: 'Urgente e Importante',
      subtitulo: 'Hazlo ya — prioridad crítica',
      icon: 'bx-flame',
      cssClass: 'quad-c1',
    },
    {
      id: '2',
      listId: 'eisenC2',
      codigo: 'C2',
      titulo: 'Importante, No Urgente',
      subtitulo: 'Planifícalo — alto valor',
      icon: 'bx-diamond',
      cssClass: 'quad-c2',
    },
    {
      id: '3',
      listId: 'eisenC3',
      codigo: 'C3',
      titulo: 'Urgente, No Importante',
      subtitulo: 'Delégalo si es posible',
      icon: 'bx-broadcast',
      cssClass: 'quad-c3',
    },
    {
      id: '4',
      listId: 'eisenC4',
      codigo: 'C4',
      titulo: 'Ni Urgente ni Importante',
      subtitulo: 'Puede esperar o eliminarse',
      icon: 'bx-hourglass',
      cssClass: 'quad-c4',
    },
  ];

  readonly dropListIds = ['eisenC1', 'eisenC2', 'eisenC3', 'eisenC4', 'eisenUnclassified'];

  ngOnChanges(): void {
    const pendientes = (this.elementos || []).filter((e) => String(e.idEstatus) !== '4');
    this.c1 = pendientes.filter((e) => e.idEisenhower === '1');
    this.c2 = pendientes.filter((e) => e.idEisenhower === '2');
    this.c3 = pendientes.filter((e) => e.idEisenhower === '3');
    this.c4 = pendientes.filter((e) => e.idEisenhower === '4');
    this.sinClasificar = pendientes.filter(
      (e) => !['1', '2', '3', '4'].includes(String(e.idEisenhower))
    );
  }

  obtenerLista(id: '1' | '2' | '3' | '4'): ElementoTablero[] {
    switch (id) {
      case '1':
        return this.c1;
      case '2':
        return this.c2;
      case '3':
        return this.c3;
      case '4':
        return this.c4;
    }
  }

  obtenerTablero(idTablero: string): Tablero | undefined {
    return this.tablerosMap.get(idTablero);
  }

  onDrop(event: CdkDragDrop<ElementoTablero[]>): void {
    const movido = event.item.data as ElementoTablero;
    if (!movido) return;

    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
      return;
    }

    transferArrayItem(
      event.previousContainer.data,
      event.container.data,
      event.previousIndex,
      event.currentIndex
    );

    const destino = this.mapearDestino(event.container.id);
    movido.idEisenhower = destino.idEisenhower;
    movido.urgente = destino.urgente;
    movido.importante = destino.importante;

    this.cambiarCuadrante.emit({
      elemento: movido,
      ...destino,
    });
  }

  private mapearDestino(listId: string): {
    idEisenhower: string;
    urgente: string;
    importante: string;
  } {
    switch (listId) {
      case 'eisenC1':
        return { idEisenhower: '1', urgente: 'URGENTE', importante: 'IMPORTANTE' };
      case 'eisenC2':
        return { idEisenhower: '2', urgente: 'NO URGENTE', importante: 'IMPORTANTE' };
      case 'eisenC3':
        return { idEisenhower: '3', urgente: 'URGENTE', importante: 'NO IMPORTANTE' };
      case 'eisenC4':
        return { idEisenhower: '4', urgente: 'NO URGENTE', importante: 'NO IMPORTANTE' };
      default:
        return { idEisenhower: '', urgente: '', importante: '' };
    }
  }
}
