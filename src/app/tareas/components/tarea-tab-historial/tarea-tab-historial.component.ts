import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
} from '@angular/core';
import { AvatarModule } from 'ngx-avatars';
import { Subscription } from 'rxjs';
import { Bitacora } from '../../../shared/interfaces/bitacora.model';
import { BitacoraService } from '../../../shared/services/bitacora.service';
import { DatesHelperService } from '../../../shared/helpers/dates-helper.service';

@Component({
  selector: 'app-tarea-tab-historial',
  standalone: true,
  imports: [CommonModule, AvatarModule],
  templateUrl: './tarea-tab-historial.component.html',
  styleUrl: './tarea-tab-historial.component.scss',
})
export class TareaTabHistorialComponent implements OnInit, OnChanges, OnDestroy {
  @Input() referenciaId?: string;

  historial: Bitacora[] = [];
  cargando: boolean = false;
  private historialSub?: Subscription;
  private currentId?: string;
  private destroyed = false;

  constructor(
    private bitacoraService: BitacoraService,
    public datesHelper: DatesHelperService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.suscribirHistorial();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['referenciaId'] && this.referenciaId !== this.currentId) {
      this.suscribirHistorial();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.historialSub?.unsubscribe();
  }

  private suscribirHistorial(): void {
    this.historialSub?.unsubscribe();
    this.currentId = this.referenciaId ? String(this.referenciaId).trim() : undefined;

    if (!this.currentId) {
      this.historial = [];
      this.cargando = false;
      return;
    }

    this.cargando = true;
    this.historialSub = this.bitacoraService
      .getBitacoras('TAREAS', this.currentId, 'SISTEMA')
      .subscribe({
        next: (data) => {
          this.historial = data ? data.slice().reverse() : [];
          this.cargando = false;
          if (!this.destroyed) {
            this.cdr.markForCheck();
            this.cdr.detectChanges();
          }
        },
        error: (err) => {
          console.error('Error al obtener historial de tarea:', err);
          this.cargando = false;
          if (!this.destroyed) {
            this.cdr.markForCheck();
          }
        },
      });
  }
}
