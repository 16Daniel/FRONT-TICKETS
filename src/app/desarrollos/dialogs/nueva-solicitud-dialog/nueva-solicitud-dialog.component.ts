import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import Swal from 'sweetalert2';
import { FirebaseStorageService } from '../../../shared/services/firebase-storage.service';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { Usuario } from '../../../usuarios/models/usuario.model';
import { ArchivoEvidenciaDesarrollo } from '../../interfaces/archivo-evidencia-desarrollo.interface';
import { TipoSolicitudDesarrollo } from '../../constants/tipo-solicitud-desarrollo.type';
import { ProyectoDesarrollo } from '../../models/proyecto-desarrollo.model';
import { SolicitudesDesarrolloService } from '../../services/solicitudes-desarrollo.service';

@Component({
  selector: 'app-nueva-solicitud-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, DropdownModule],
  templateUrl: './nueva-solicitud-dialog.component.html',
  styleUrl: './nueva-solicitud-dialog.component.scss',
})
export class NuevaSolicitudDialogComponent {
  @Input() visible = false;
  @Input() proyectosCatalogo: ProyectoDesarrollo[] = [];
  @Input() usuarioActual: Usuario | null = null;
  @Input() responsableActual: Responsable | null = null;

  @Output() closeEvent = new EventEmitter<void>();
  @Output() creada = new EventEmitter<{ id: string; folio: string }>();

  private solicitudesService = inject(SolicitudesDesarrolloService);
  private firebaseStorage = inject(FirebaseStorageService);

  titulo = '';
  tipoSolicitud: TipoSolicitudDesarrollo = 'MEJORA';
  idProyectoSugerido: string | null = null;
  ineficiencia = '';
  beneficioEsperado = '';
  archivosPendientes: File[] = [];
  guardando = false;

  get esSobreProyectoExistente(): boolean {
    return this.tipoSolicitud !== 'PROYECTO_NUEVO';
  }

  seleccionarTipo(tipo: TipoSolicitudDesarrollo): void {
    this.tipoSolicitud = tipo;
    if (tipo === 'PROYECTO_NUEVO') {
      this.idProyectoSugerido = null;
    }
  }

  onArchivosSeleccionados(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
      this.archivosPendientes.push(...Array.from(input.files));
      input.value = '';
    }
  }

  quitarArchivo(index: number): void {
    this.archivosPendientes.splice(index, 1);
  }

  async enviar(form: NgForm): Promise<void> {
    if (this.guardando) return;

    if (form.invalid) {
      Object.values(form.controls).forEach((c) => c.markAsTouched());
      Swal.fire({
        icon: 'warning',
        title: 'Campos incompletos',
        text: 'Completa título, ineficiencia que ataca y beneficio esperado.',
        customClass: { container: 'swal-topmost' },
      });
      return;
    }

    if (this.esSobreProyectoExistente && !this.idProyectoSugerido) {
      Swal.fire({
        icon: 'warning',
        title: 'Selecciona el proyecto',
        text: 'Elige la plataforma/proyecto del catálogo que se impacta o selecciona "Proyecto nuevo".',
        customClass: { container: 'swal-topmost' },
      });
      return;
    }

    this.guardando = true;
    try {
      let evidencias: ArchivoEvidenciaDesarrollo[] = [];
      if (this.archivosPendientes.length > 0) {
        evidencias = await this.firebaseStorage.cargarArchivosDesarrollos(this.archivosPendientes);
      }

      const nombreSolicitante =
        this.responsableActual?.nombre ||
        [this.usuarioActual?.nombre, this.usuarioActual?.apellidoP, this.usuarioActual?.apellidoM]
          .filter(Boolean)
          .join(' ')
          .trim() ||
        this.usuarioActual?.email ||
        'Usuario Solicitante';

      const resultado = await this.solicitudesService.crearSolicitud(
        {
          titulo: this.titulo,
          tipoSolicitud: this.tipoSolicitud,
          idProyectoSugerido: this.esSobreProyectoExistente ? this.idProyectoSugerido : null,
          ineficiencia: this.ineficiencia,
          beneficioEsperado: this.beneficioEsperado,
          evidencias,
          idUsuarioSolicitante: String(this.usuarioActual?.id || ''),
          nombreSolicitante,
          idResponsableSolicitante: String(this.responsableActual?.id || ''),
          idAreaSolicitante: String(this.usuarioActual?.idArea || ''),
          idSucursalSolicitante: String(this.usuarioActual?.idSucursal || ''),
        },
        this.responsableActual
      );

      this.creada.emit(resultado);
      this.closeEvent.emit();
    } catch (error) {
      console.error('Error al registrar solicitud de desarrollo:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo registrar la solicitud. Intenta nuevamente.',
        customClass: { container: 'swal-topmost' },
      });
    } finally {
      this.guardando = false;
    }
  }
}
