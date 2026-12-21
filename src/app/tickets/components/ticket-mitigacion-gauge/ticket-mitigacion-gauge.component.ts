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
import { TooltipModule } from 'primeng/tooltip';
import { Subscription } from 'rxjs';
import { Ticket } from '../../models/ticket.model';
import { Bitacora } from '../../../shared/interfaces/bitacora.model';
import { BitacoraService } from '../../../shared/services/bitacora.service';
import { DatesHelperService } from '../../../shared/helpers/dates-helper.service';
import { calcularMetricasMitigacion } from '../../helpers/mitigacion-tiempo.helper';

@Component({
  selector: 'app-ticket-mitigacion-gauge',
  standalone: true,
  imports: [CommonModule, TooltipModule],
  templateUrl: './ticket-mitigacion-gauge.component.html',
  styleUrl: './ticket-mitigacion-gauge.component.scss',
})
export class TicketMitigacionGaugeComponent implements OnInit, OnChanges, OnDestroy {
  @Input() ticket!: Ticket;
  @Input() size: number = 44;
  @Input() mitigacion?: Bitacora | null;

  readonly radio = 30;
  readonly perimetro = 2 * Math.PI * 30;
  offset = 2 * Math.PI * 30;

  colorArco = '#D97706';
  trackColor = '#FDE68A';
  badgeFill = '#FFFBEB';
  badgeStroke = '#FDE68A';
  iconColor = '#D97706';

  porcentaje = 0;
  vencida = false;
  cargando = true;
  tieneDatosMitigacion = false;
  tooltipTexto = '🛡️ Mitigación\nCargando información...';

  private ultimaMitigacion: Bitacora | null = null;
  private hasExternalMitigacion = false;
  private mitigacionSub?: Subscription;
  private currentTicketId?: string;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private destroyed = false;

  constructor(
    private bitacoraService: BitacoraService,
    private datesHelper: DatesHelperService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    if (this.hasExternalMitigacion || this.mitigacion !== undefined) {
      this.aplicarMitigacionExterna();
    } else {
      this.suscribirMitigacionSiCambia();
    }
    this.timerId = setInterval(() => {
      if (!this.destroyed) {
        this.calcularMetricas();
        this.cdr.markForCheck();
      }
    }, 60000);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['mitigacion']) {
      this.hasExternalMitigacion = true;
      this.aplicarMitigacionExterna();
      return;
    }

    if (changes['ticket']) {
      if (this.hasExternalMitigacion) {
        this.calcularMetricas();
        return;
      }
      const nuevoId = this.ticket?.id ? String(this.ticket.id) : undefined;
      if (nuevoId !== this.currentTicketId) {
        this.suscribirMitigacionSiCambia();
      } else {
        this.calcularMetricas();
      }
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.mitigacionSub?.unsubscribe();
  }

  private aplicarMitigacionExterna(): void {
    this.mitigacionSub?.unsubscribe();
    this.ultimaMitigacion = this.mitigacion ?? null;
    this.cargando = false;
    this.calcularMetricas();
  }

  private suscribirMitigacionSiCambia(): void {
    this.mitigacionSub?.unsubscribe();
    this.currentTicketId = this.ticket?.id ? String(this.ticket.id) : undefined;

    if (!this.currentTicketId) {
      this.ultimaMitigacion = null;
      this.cargando = false;
      this.calcularMetricas();
      return;
    }

    this.cargando = true;
    this.calcularMetricas();

    this.mitigacionSub = this.bitacoraService
      .getBitacoras('TICKETS', this.currentTicketId, 'MITIGACION')
      .subscribe({
        next: (data) => {
          this.ultimaMitigacion = data && data.length > 0 ? data[data.length - 1] : null;
          this.cargando = false;
          this.calcularMetricas();
          if (!this.destroyed) {
            this.cdr.markForCheck();
            this.cdr.detectChanges();
          }
        },
        error: (err) => {
          console.error('Error al cargar mitigación en gauge:', err);
          this.ultimaMitigacion = null;
          this.cargando = false;
          this.calcularMetricas();
          if (!this.destroyed) {
            this.cdr.markForCheck();
          }
        },
      });
  }

  calcularMetricas(): void {
    if (this.cargando) {
      this.tieneDatosMitigacion = false;
      this.vencida = false;
      this.porcentaje = 0;
      this.offset = this.perimetro;
      this.aplicarColoresSinFecha();
      this.tooltipTexto = '🛡️ En Mitigación\nCargando fecha propuesta...';
      return;
    }

    const metricas = calcularMetricasMitigacion(
      this.ultimaMitigacion,
      this.ticket,
      (raw) => this.datesHelper.getDate(raw)
    );

    this.tieneDatosMitigacion = metricas.tieneDatosMitigacion;
    this.vencida = metricas.vencida;
    this.porcentaje = metricas.porcentaje;
    this.offset = metricas.tieneDatosMitigacion
      ? this.perimetro * (1 - metricas.progresoVisual)
      : this.perimetro;

    this.colorArco = metricas.colorArco;
    this.trackColor = metricas.trackColor;
    this.badgeFill = metricas.badgeFill;
    this.badgeStroke = metricas.badgeStroke;
    this.iconColor = metricas.iconColor;
    this.tooltipTexto = metricas.tooltipTexto;
  }

  private aplicarColoresSinFecha(): void {
    this.colorArco = '#F59E0B';
    this.trackColor = '#FEF3C7';
    this.badgeFill = '#FFFBEB';
    this.badgeStroke = '#FDE68A';
    this.iconColor = '#D97706';
  }
}
