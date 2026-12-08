import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { AvatarModule } from 'ngx-avatars';
import { TooltipModule } from 'primeng/tooltip';
import { Ticket } from '../../models/ticket.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { UsuariosService } from '../../../usuarios/services/usuarios.service';
import { ResponsablesService } from '../../../usuarios/services/responsables.service';
import { TicketSlaGaugeComponent } from '../ticket-sla-gauge/ticket-sla-gauge.component';
import { MiniMatrizUrgenciaComponent } from '../mini-matriz-urgencia/mini-matriz-urgencia.component';

export interface InvolucradoDisplay {
  id: string;
  nombreCompleto: string;
  color?: string;
}

@Component({
  selector: 'app-ticket-resumen-kpis',
  standalone: true,
  imports: [
    CommonModule,
    AvatarModule,
    TooltipModule,
    TicketSlaGaugeComponent,
    MiniMatrizUrgenciaComponent,
  ],
  templateUrl: './ticket-resumen-kpis.component.html',
  styleUrl: './ticket-resumen-kpis.component.scss',
})
export class TicketResumenKpisComponent {
  @Input() ticket!: Ticket;
  @Input() categorias: any[] = [];
  @Input() puedeCambiarResponsable: boolean = false;
  @Output() cambiarResponsableClick = new EventEmitter<void>();

  constructor(
    private UsuariosService: UsuariosService,
    private responsablesService: ResponsablesService
  ) {}

  onClickEquipoAsignado(): void {
    if (!this.puedeCambiarResponsable) return;
    this.cambiarResponsableClick.emit();
  }

  get esAreaEspecialista(): boolean {
    return String(this.ticket?.idArea ?? '').trim() === '4';
  }

  getEspecialistasInvolucrados(): Usuario[] {
    if (!this.esAreaEspecialista || !this.ticket) {
      return [];
    }

    const idsSet = new Set<string>();
    if (this.ticket.idResponsable) {
      idsSet.add(String(this.ticket.idResponsable));
    }
    if (Array.isArray(this.ticket.idInvolucrados)) {
      this.ticket.idInvolucrados.forEach((id) => idsSet.add(String(id)));
    }
    if (idsSet.size === 0) return [];

    return this.UsuariosService.usuarios.filter(
      (u) => idsSet.has(String(u.id)) && String(u.idRol) === '7'
    );
  }

  getEspecialistasTooltip(especialistas: Usuario[]): string {
    return especialistas
      .map((u) => {
        const nombre = `${u.nombre || ''} ${u.apellidoP || ''}`.trim() || u.email || String(u.id);
        return u.especialidad ? `${nombre} (${u.especialidad})` : nombre;
      })
      .join(', ');
  }

  getResponsable(): Usuario | undefined {
    if (!this.ticket?.idResponsable) return undefined;
    return this.UsuariosService.usuarios.find(
      (u) => String(u.id) === String(this.ticket.idResponsable)
    );
  }

  getInvolucrados(): InvolucradoDisplay[] {
    const resultado: InvolucradoDisplay[] = [];
    const idsAgregados = new Set<string>();

    if (!this.ticket?.idInvolucrados?.length) return resultado;

    const idsSet = new Set(this.ticket.idInvolucrados.map((id) => String(id)));
    const usuarios = this.UsuariosService.usuarios.filter((u) =>
      idsSet.has(String(u.id))
    );

    for (const u of usuarios) {
      const idStr = String(u.id);
      if (idsAgregados.has(idStr)) continue;
      idsAgregados.add(idStr);
      resultado.push({
        id: `u-${idStr}`,
        nombreCompleto: `${u.nombre || ''} ${u.apellidoP || ''}`.trim() || u.email || idStr,
      });
    }

    return resultado;
  }

  getEtiquetados(): InvolucradoDisplay[] {
    const resultado: InvolucradoDisplay[] = [];
    const idsAgregados = new Set<string>();

    if (!this.ticket?.usuariosEtiquetados?.length) return resultado;

    for (const idEtiquetado of this.ticket.usuariosEtiquetados) {
      const idEtqStr = String(idEtiquetado);
      const resp = this.responsablesService.responsables.find(
        (r) => String(r.id) === idEtqStr || String(r.idUsuario) === idEtqStr
      );

      if (resp) {
        const key = `r-${String(resp.id)}`;
        if (idsAgregados.has(key)) continue;
        idsAgregados.add(key);

        resultado.push({
          id: key,
          nombreCompleto: resp.nombre.trim(),
          color: resp.color,
        });
        continue;
      }

      const usuario = this.UsuariosService.usuarios.find((u) => String(u.id) === idEtqStr);
      if (usuario) {
        const key = `u-${String(usuario.id)}`;
        if (idsAgregados.has(key)) continue;
        idsAgregados.add(key);

        resultado.push({
          id: key,
          nombreCompleto: `${usuario.nombre || ''} ${usuario.apellidoP || ''}`.trim() || usuario.email || idEtqStr,
        });
      }
    }

    return resultado;
  }
}
