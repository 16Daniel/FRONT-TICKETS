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
import { Ticket } from '../../models/ticket.model';
import { Bitacora } from '../../../shared/interfaces/bitacora.model';
import { BitacoraService } from '../../../shared/services/bitacora.service';
import { DatesHelperService } from '../../../shared/helpers/dates-helper.service';
import { TicketMitigacionGaugeComponent } from '../ticket-mitigacion-gauge/ticket-mitigacion-gauge.component';
import {
  calcularMetricasMitigacion,
  MitigacionMetricas,
} from '../../helpers/mitigacion-tiempo.helper';

@Component({
  selector: 'app-ticket-tab-mitigacion',
  standalone: true,
  imports: [CommonModule, AvatarModule, TicketMitigacionGaugeComponent],
  templateUrl: './ticket-tab-mitigacion.component.html',
  styleUrl: './ticket-tab-mitigacion.component.scss',
})
export class TicketTabMitigacionComponent implements OnInit, OnChanges, OnDestroy {
  @Input() ticket!: Ticket;

  mitigaciones: Bitacora[] = [];
  ultimaMitigacion: Bitacora | null = null;
  metricasMitigacion: MitigacionMetricas;
  private mitigacionSub?: Subscription;
  private currentTicketId?: string;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private destroyed = false;

  constructor(
    private bitacoraService: BitacoraService,
    public datesHelper: DatesHelperService,
    private cdr: ChangeDetectorRef
  ) {
    this.metricasMitigacion = calcularMetricasMitigacion(
      null,
      null,
      (raw) => this.datesHelper.getDate(raw)
    );
  }

  ngOnInit(): void {
    this.suscribirMitigacion();
    this.timerId = setInterval(() => {
      if (!this.destroyed) {
        this.actualizarMetricasMitigacion();
        this.cdr.markForCheck();
      }
    }, 60000);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['ticket']) {
      if (this.ticket?.id !== this.currentTicketId) {
        this.suscribirMitigacion();
      } else {
        this.actualizarMetricasMitigacion();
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

  private actualizarMetricasMitigacion(): void {
    this.metricasMitigacion = calcularMetricasMitigacion(
      this.ultimaMitigacion,
      this.ticket,
      (raw) => this.datesHelper.getDate(raw)
    );
  }

  private suscribirMitigacion(): void {
    this.mitigacionSub?.unsubscribe();
    this.currentTicketId = this.ticket?.id;
    if (!this.currentTicketId) {
      this.mitigaciones = [];
      this.ultimaMitigacion = null;
      this.actualizarMetricasMitigacion();
      return;
    }

    this.mitigacionSub = this.bitacoraService
      .getBitacoras('TICKETS', this.currentTicketId, 'MITIGACION')
      .subscribe((data) => {
        if (data && data.length > 0) {
          this.ultimaMitigacion = data[data.length - 1];
          this.mitigaciones = data.slice().reverse();
        } else {
          this.ultimaMitigacion = null;
          this.mitigaciones = [];
        }
        this.actualizarMetricasMitigacion();
        if (!this.destroyed) {
          this.cdr.markForCheck();
          this.cdr.detectChanges();
        }
      });
  }
}
