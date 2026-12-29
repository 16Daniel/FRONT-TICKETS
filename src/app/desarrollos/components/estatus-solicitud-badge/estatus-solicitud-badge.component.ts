import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { obtenerMetaEstatusSolicitud } from '../../constants/estatus-solicitud.constants';
import { EstatusSolicitudDesarrollo } from '../../interfaces/estatus-solicitud-desarrollo.type';
import { EstatusSolicitudMeta } from '../../interfaces/estatus-solicitud-meta.interface';

@Component({
  selector: 'app-estatus-solicitud-badge',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="dev-status-badge"
      [style.color]="meta.color"
      [style.background]="meta.bg"
      [style.border-color]="meta.border">
      <i class="bx" [ngClass]="meta.icono"></i>
      <span>{{ meta.etiqueta }}</span>
    </span>
  `,
  styles: [
    `
      .dev-status-badge {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.28rem 0.65rem;
        border-radius: 999px;
        border: 1px solid transparent;
        font-size: 0.76rem;
        font-weight: 700;
        line-height: 1.2;
        white-space: nowrap;
      }
      .dev-status-badge i {
        font-size: 0.95rem;
      }
    `,
  ],
})
export class EstatusSolicitudBadgeComponent {
  @Input() estatus: EstatusSolicitudDesarrollo | string = 'PENDIENTE_CLASIFICACION';

  get meta(): EstatusSolicitudMeta {
    return obtenerMetaEstatusSolicitud(this.estatus);
  }
}
