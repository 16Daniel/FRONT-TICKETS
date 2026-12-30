import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import Swal from 'sweetalert2';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { EstatusSolicitudBadgeComponent } from '../../components/estatus-solicitud-badge/estatus-solicitud-badge.component';
import { EstatusSolicitudDesarrollo } from '../../constants/estatus-solicitud-desarrollo.type';
import { SolicitudDesarrollo } from '../../models/solicitud-desarrollo.model';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-autorizar-plan-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    DropdownModule,
    EstatusSolicitudBadgeComponent,
  ],
  templateUrl: './autorizar-plan-dialog.component.html',
  styleUrl: './autorizar-plan-dialog.component.scss',
})
export class AutorizarPlanDialogComponent implements OnInit {
  @Input() visible = false;
  @Input() solicitud: SolicitudDesarrollo | null = null;
  @Input() colaActiva: SolicitudDesarrollo[] = [];
  @Input() usuarioActual: Usuario | null = null;
  @Input() responsableActual: Responsable | null = null;

  @Output() closeEvent = new EventEmitter<void>();
  @Output() resuelto = new EventEmitter<EstatusSolicitudDesarrollo>();

  private solicitudesService = inject(SolicitudesDesarrolloService);

  autorizado = true;
  posicionSeleccionada = 1;
  motivoCancelacion = '';
  comentarios = '';
  guardando = false;

  get colaSinActual(): SolicitudDesarrollo[] {
    return (this.colaActiva || []).filter((s) => s.id !== this.solicitud?.id);
  }

  get opcionesPosicion(): { label: string; value: number }[] {
    const lista = this.colaSinActual;
    const total = lista.length + 1;
    const opts: { label: string; value: number }[] = [];

    for (let i = 1; i <= total; i++) {
      let etiqueta = `Posición #${i}`;
      if (i === 1) {
        etiqueta += ' (Al inicio de la fila)';
      } else if (i === total) {
        etiqueta += ' (Al final de la fila)';
      } else {
        const desplazado = lista[i - 1];
        etiqueta += desplazado ? ` (Antes de ${desplazado.folio})` : ' (En medio)';
      }
      opts.push({ label: etiqueta, value: i });
    }
    return opts;
  }

  ngOnInit(): void {
    this.posicionSeleccionada = this.colaSinActual.length + 1;
  }

  colocarRapido(modo: 'INICIO' | 'MEDIO' | 'FINAL'): void {
    const total = this.colaSinActual.length + 1;
    if (modo === 'INICIO') {
      this.posicionSeleccionada = 1;
    } else if (modo === 'FINAL') {
      this.posicionSeleccionada = total;
    } else {
      this.posicionSeleccionada = Math.max(1, Math.ceil(total / 2));
    }
  }

  async confirmar(): Promise<void> {
    if (!this.solicitud || this.guardando) return;
    if (!this.autorizado && !this.motivoCancelacion.trim()) return;

    this.guardando = true;
    try {
      const nombreUsuario =
        this.responsableActual?.nombre ||
        [this.usuarioActual?.nombre, this.usuarioActual?.apellidoP].filter(Boolean).join(' ').trim() ||
        'Dirección General';

      const nuevoEstatus = await this.solicitudesService.resolverAutorizacionPlanDireccion(
        this.solicitud,
        {
          autorizado: this.autorizado,
          idUsuario: String(this.usuarioActual?.id || this.responsableActual?.id || ''),
          nombreUsuario,
          posicionFila: this.posicionSeleccionada,
          motivoCancelacion: this.autorizado ? undefined : this.motivoCancelacion,
          comentarios: this.comentarios,
        },
        this.responsableActual
      );

      this.resuelto.emit(nuevoEstatus);
      this.closeEvent.emit();
    } catch (error) {
      console.error('Error al resolver autorización del plan:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo registrar la decisión del plan de trabajo.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardando = false;
    }
  }
}
