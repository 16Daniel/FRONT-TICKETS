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
    this.suscribirMitigacionSiCambia();
    this.timerId = setInterval(() => {
      if (!this.destroyed) {
        this.calcularMetricas();
        this.cdr.markForCheck();
      }
    }, 60000);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['ticket']) {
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

    if (!this.ultimaMitigacion) {
      this.tieneDatosMitigacion = false;
      this.vencida = false;
      this.porcentaje = 0;
      this.offset = this.perimetro;
      this.aplicarColoresSinFecha();
      this.tooltipTexto = '🛡️ En Mitigación\nSin información de mitigación registrada';
      return;
    }

    const fechaInicio =
      this.extraerFecha(this.ultimaMitigacion.fechaCreacion) ||
      this.extraerFecha(this.ticket?.fechaAtencion) ||
      this.extraerFecha(this.ticket?.fecha);

    const propuesta = this.extraerFechaPropuesta(this.ultimaMitigacion);

    if (!fechaInicio || !propuesta) {
      this.tieneDatosMitigacion = false;
      this.vencida = false;
      this.porcentaje = 0;
      this.offset = this.perimetro;
      this.aplicarColoresSinFecha();
      const inicioTxt = fechaInicio ? `\n📅 Inicio: ${this.formatearFechaHora(fechaInicio)}` : '';
      this.tooltipTexto = `🛡️ En Mitigación${inicioTxt}\nSin fecha propuesta válida`;
      return;
    }

    this.tieneDatosMitigacion = true;
    const ahora = new Date();
    const inicioMs = fechaInicio.getTime();
    const finMs = propuesta.fechaFin.getTime();
    const ahoraMs = ahora.getTime();

    const totalMs = finMs - inicioMs;
    const transcurridoMs = Math.max(0, ahoraMs - inicioMs);

    this.vencida = ahoraMs > finMs;

    if (this.vencida) {
      this.porcentaje = 100;
    } else if (totalMs <= 0) {
      this.porcentaje = 100;
    } else {
      const ratio = transcurridoMs / totalMs;
      this.porcentaje = Math.max(0, Math.min(100, Math.round(ratio * 100)));
    }

    const progresoVisual = this.vencida
      ? 1
      : Math.min(1, Math.max(0.06, this.porcentaje / 100));
    this.offset = this.perimetro * (1 - progresoVisual);

    if (this.vencida) {
      this.colorArco = '#EF4444';
      this.trackColor = '#FEE2E2';
      this.badgeFill = '#FFF1F2';
      this.badgeStroke = '#FECACA';
      this.iconColor = '#EF4444';
    } else if (this.porcentaje >= 70) {
      this.colorArco = '#F59E0B';
      this.trackColor = '#FEF3C7';
      this.badgeFill = '#FFFBEB';
      this.badgeStroke = '#FDE68A';
      this.iconColor = '#D97706';
    } else {
      this.colorArco = '#10B981';
      this.trackColor = '#E2E8F0';
      this.badgeFill = '#FFFBEB';
      this.badgeStroke = '#FDE68A';
      this.iconColor = '#D97706';
    }

    const inicioStr = this.formatearFechaHora(fechaInicio);
    const transcurridoStr = this.formatearDuracion(transcurridoMs);

    if (this.vencida) {
      const vencidoStr = this.formatearDuracion(ahoraMs - finMs);
      this.tooltipTexto =
        `⚠️ MITIGACIÓN VENCIDA\n` +
        `📅 Inicio: ${inicioStr}\n` +
        `🎯 Propuesta: ${propuesta.etiquetaFecha}\n` +
        `⏱️ Vencida hace: ${vencidoStr}`;
    } else {
      const restanteStr = this.formatearDuracion(Math.max(0, finMs - ahoraMs));
      this.tooltipTexto =
        `🛡️ MITIGACIÓN (${this.porcentaje}%)\n` +
        `📅 Inicio: ${inicioStr}\n` +
        `🎯 Propuesta: ${propuesta.etiquetaFecha}\n` +
        `⏳ Restante: ${restanteStr} (Transc.: ${transcurridoStr})`;
    }
  }

  private aplicarColoresSinFecha(): void {
    this.colorArco = '#F59E0B';
    this.trackColor = '#FEF3C7';
    this.badgeFill = '#FFFBEB';
    this.badgeStroke = '#FDE68A';
    this.iconColor = '#D97706';
  }

  private extraerFechaPropuesta(
    mitigacion: Bitacora
  ): { fechaFin: Date; etiquetaFecha: string } | null {
    const rawDirecta =
      (mitigacion as unknown as Record<string, unknown>)['fechaEstimada'] ??
      (mitigacion as unknown as Record<string, unknown>)['fechaPropuesta'];

    if (rawDirecta) {
      const parsedDirecta = this.parsearTextoFechaPropuesta(String(rawDirecta));
      if (parsedDirecta) return parsedDirecta;
    }

    const contenido = String(mitigacion.contenido ?? '');
    if (!contenido) return null;

    const match = contenido.match(
      /Fecha\s*(?:Estimada|Propuesta)(?:<\/[^>]+>)?\s*:\s*(?:<\/[^>]+>\s*)*([^<\r\n]+)/i
    );
    if (!match || !match[1]) return null;

    return this.parsearTextoFechaPropuesta(match[1].trim());
  }

  private parsearTextoFechaPropuesta(
    texto: string
  ): { fechaFin: Date; etiquetaFecha: string } | null {
    const limpio = texto.replace(/&nbsp;/gi, ' ').trim();
    if (!limpio) return null;

    // Formato estándar de <input type="date">: YYYY-MM-DD
    const isoSoloFecha = limpio.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoSoloFecha) {
      const anio = Number(isoSoloFecha[1]);
      const mes = Number(isoSoloFecha[2]);
      const dia = Number(isoSoloFecha[3]);
      const fechaFin = new Date(anio, mes - 1, dia, 23, 59, 59, 999);
      if (!Number.isNaN(fechaFin.getTime())) {
        return {
          fechaFin,
          etiquetaFecha: `${isoSoloFecha[3]}/${isoSoloFecha[2]}/${isoSoloFecha[1]}`,
        };
      }
    }

    // Formato DD/MM/YYYY
    const latamFecha = limpio.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (latamFecha) {
      const dia = Number(latamFecha[1]);
      const mes = Number(latamFecha[2]);
      const anio = Number(latamFecha[3]);
      const fechaFin = new Date(anio, mes - 1, dia, 23, 59, 59, 999);
      if (!Number.isNaN(fechaFin.getTime())) {
        return {
          fechaFin,
          etiquetaFecha: `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${anio}`,
        };
      }
    }

    const fechaGenerica = new Date(limpio);
    if (!Number.isNaN(fechaGenerica.getTime())) {
      return {
        fechaFin: fechaGenerica,
        etiquetaFecha: this.formatearSoloFecha(fechaGenerica),
      };
    }

    return null;
  }

  private extraerFecha(fechaRaw: unknown): Date | null {
    if (!fechaRaw) return null;
    try {
      const candidate = fechaRaw as { toDate?: () => Date };
      if (candidate.toDate && typeof candidate.toDate === 'function') {
        return candidate.toDate();
      }
      const d = this.datesHelper.getDate(fechaRaw);
      return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
    } catch {
      return null;
    }
  }

  private formatearDuracion(ms: number): string {
    const totalMin = Math.max(0, Math.floor(ms / 60000));
    if (totalMin < 60) {
      return `${totalMin}m`;
    }
    const totalHoras = Math.floor(totalMin / 60);
    const minRest = totalMin % 60;
    if (totalHoras < 24) {
      return minRest > 0 ? `${totalHoras}h ${minRest}m` : `${totalHoras}h`;
    }
    const dias = Math.floor(totalHoras / 24);
    const horasRest = totalHoras % 24;
    return horasRest > 0 ? `${dias}d ${horasRest}h` : `${dias}d`;
  }

  private formatearSoloFecha(fecha: Date): string {
    const d = String(fecha.getDate()).padStart(2, '0');
    const m = String(fecha.getMonth() + 1).padStart(2, '0');
    const y = fecha.getFullYear();
    return `${d}/${m}/${y}`;
  }

  private formatearFechaHora(fecha: Date): string {
    const soloFecha = this.formatearSoloFecha(fecha);
    let horas = fecha.getHours();
    const minutos = String(fecha.getMinutes()).padStart(2, '0');
    const ampm = horas >= 12 ? 'PM' : 'AM';
    horas = horas % 12 || 12;
    return `${soloFecha} ${String(horas).padStart(2, '0')}:${minutos} ${ampm}`;
  }
}
