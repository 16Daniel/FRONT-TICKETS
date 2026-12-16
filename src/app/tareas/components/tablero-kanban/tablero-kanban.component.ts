import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { TooltipModule } from 'primeng/tooltip';

import { ElementoTablero } from '../../models/elemento-tablero.model';
import { Tablero } from '../../models/tablero.model';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { TarjetaTareaComponent } from '../tarjeta-tarea/tarjeta-tarea.component';

export interface ColumnaKanbanConfig {
  id: string;
  listId: string;
  titulo: string;
  cssClass: string;
  icon: string;
}

@Component({
  selector: 'app-tablero-kanban',
  standalone: true,
  imports: [CommonModule, DragDropModule, TooltipModule, TarjetaTareaComponent],
  templateUrl: './tablero-kanban.component.html',
  styleUrl: './tablero-kanban.component.scss',
})
export class TableroKanbanComponent {
  @Input() toDo: ElementoTablero[] = [];
  @Input() working: ElementoTablero[] = [];
  @Input() check: ElementoTablero[] = [];
  @Input() done: ElementoTablero[] = [];

  @Input() responsablesMap = new Map<string, Responsable>();
  @Input() tablerosMap = new Map<string, Tablero>();
  @Input() mostrarTableroEnTarjeta: boolean = false;
  @Input() permitirCrearRapido: boolean = true;

  @Output() dropItem = new EventEmitter<CdkDragDrop<ElementoTablero[]>>();
  @Output() seleccionarElemento = new EventEmitter<ElementoTablero>();
  @Output() archivarElemento = new EventEmitter<ElementoTablero>();
  @Output() crearEnEstatus = new EventEmitter<string>();

  readonly columnas: ColumnaKanbanConfig[] = [
    { id: '1', listId: 'todoList', titulo: 'TO DO', cssClass: 'col-todo', icon: 'bx-list-ul' },
    { id: '2', listId: 'workingList', titulo: 'WORKING', cssClass: 'col-working', icon: 'bx-loader-circle' },
    { id: '3', listId: 'checkList', titulo: 'CHECK', cssClass: 'col-check', icon: 'bx-check-shield' },
    { id: '4', listId: 'doneList', titulo: 'DONE', cssClass: 'col-done', icon: 'bx-check-double' },
  ];

  readonly dropListIds = ['todoList', 'workingList', 'checkList', 'doneList'];

  obtenerLista(idEstatus: string): ElementoTablero[] {
    switch (idEstatus) {
      case '1':
        return this.toDo;
      case '2':
        return this.working;
      case '3':
        return this.check;
      case '4':
        return this.done;
      default:
        return [];
    }
  }

  obtenerTablero(idTablero: string): Tablero | undefined {
    return this.tablerosMap.get(idTablero);
  }

  onDrop(event: CdkDragDrop<ElementoTablero[]>): void {
    this.dropItem.emit(event);
  }

  trackByElemento(_: number, item: ElementoTablero): string {
    return `${item.tipo}_${item.id}`;
  }
}
