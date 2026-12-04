import { ChangeDetectorRef, Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { MultiSelectModule } from 'primeng/multiselect';
import Swal from 'sweetalert2';

import { ModalVisorVariasImagenesComponent } from '../../../shared/dialogs/modal-visor-varias-imagenes/modal-visor-varias-imagenes.component';
import { FormatCommentPipe } from '../../../shared/pipes/format-comment.pipe';
import { Area } from '../../../areas/models/area.model';
import { SucursalesService } from '../../../sucursales/services/sucursales.service';
import { TareasService } from '../../services/tareas.service';
import { StatusTaskService } from '../../services/status-task.service';
import { LabelsTasksService } from '../../services/labels-tasks.service';
import { AreasService } from '../../../areas/services/areas.service';
import { ResponsablesService } from '../../../usuarios/services/responsables.service';
import { EnviarCorreoRequest, MailService } from '../../../shared/services/mail.service';
import { Tarea } from '../../interfaces/tarea.interface';
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { EstatusTarea } from '../../interfaces/estatus-tarea.interface';
import { EstatusEisenhower } from '../../interfaces/estatus-eisenhower.interface';
import { EtiquetaTarea } from '../../interfaces/etiqueta-tarea.interface';
import { Responsable } from '../../../usuarios/models/responsable.model';
import { AvatarModule } from 'ngx-avatars';
import { SubirImgsTareasDialogComponent } from '../subir-imgs-tareas-dialog/subir-imgs-tareas-dialog.component';
import { AvataresResponsablesTareaComponent } from "../../components/avatares-responsables-tarea/avatares-responsables-tarea.component";
import { ContenedorSubtareasComponent } from '../../components/contenedor-subtareas/contenedor-subtareas.component';
import { CajaComentariosTareaComponent } from '../../components/caja-comentarios-tarea/caja-comentarios-tarea.component';
import { ChecksPrioridadEinsehowerComponent } from '../../components/checks-prioridad-eisenhower/checks-prioridad-eisenhower.component';

@Component({
  selector: 'app-detalle-tarea-dialog',
  standalone: true,
  imports: [
    DialogModule,
    FormsModule,
    DropdownModule,
    CommonModule,
    TooltipModule,
    ToastModule,
    ModalVisorVariasImagenesComponent,
    SubirImgsTareasDialogComponent,
    CajaComentariosTareaComponent,
    ChecksPrioridadEinsehowerComponent,
    ContenedorSubtareasComponent,
    FormatCommentPipe,
    MultiSelectModule,
    AvatarModule,
    AvataresResponsablesTareaComponent
  ],
  templateUrl: './detalle-tarea-dialog.component.html',
  styleUrl: './detalle-tarea-dialog.component.scss'
})
export class DetalleTareaDialogComponent implements OnInit {
  @Input() mostrarModal: boolean = false;
  @Input() tarea!: Tarea;
  @Input() proyectos: Tarea[] = [];
  @Output() closeEvent = new EventEmitter<boolean>();

  tareaSeleccionada: Tarea = new Tarea;
  abrirModalDetalle: boolean = false;
  sucursales: Sucursal[] = [];
  sucursalesMap = new Map<string, string>();
  mostrarModalVisorImagen: boolean = false;
  mostrarModalSubirImagen: boolean = false;
  imagenes: string[] = [];
  estatusTeras: EstatusTarea[] = [];
  catalogoEstatus: EstatusEisenhower[] = []
  mostrarSubtareas: boolean = false;
  nuevaSubtarea: string = '';
  etiquetas: EtiquetaTarea[] = [];
  areas: Area[] = [];
  editandoDescripcion = false;
  descripcionEditada = '';
  responsables: Responsable[] = [];
  areasMap: Record<string, string> = {};

  idsResponsablesAuxEmail: string[] = [];
  responsableTarea!: Responsable;

  mostrarPanelTareasAsociadas = false;
  mostrarPanelProyectos = false;

  tareasRelacionadas: Tarea[] = [];

  private cdr = inject(ChangeDetectorRef);
  private branchesService = inject(SucursalesService);
  private tareasService = inject(TareasService);
  private messageService = inject(MessageService);
  private statusTaskService = inject(StatusTaskService);
  private labelsTasksService = inject(LabelsTasksService);
  private areasService = inject(AreasService);
  private responsablesService = inject(ResponsablesService);
  private mailService = inject(MailService);

  ngOnInit(): void {
    this.obtenerTareasRelacionadas();
    this.responsableTarea = JSON.parse(localStorage.getItem('responsable-tareas')!);

    this.obtenerSucursales();
    this.statusTaskService.estatus$.subscribe(estatus => this.estatusTeras = estatus);

    this.mostrarSubtareas = this.tarea?.subtareas?.length! > 0;

    this.labelsTasksService.etiquetas$.subscribe(et => {
      this.etiquetas = et;
      this.etiquetas = this.labelsTasksService.filtrarPorSucursal(this.tarea.idSucursal);

    });

    this.responsablesService.responsables$.subscribe(responsables => {
      this.responsables = responsables;
      this.responsables = this.responsablesService.filtrarPorSucursal(this.tarea.idSucursal);
    });

    this.areasService.areas$.subscribe(areas => {
      this.areasMap = {};
      areas.forEach(a => {
        this.areasMap[a.id] = a.nombre;
      });
    });

    this.idsResponsablesAuxEmail = this.tarea.idsResponsables;
  }

  onHide = () => this.closeEvent.emit(false);

  obtenerSucursalResponsable(responsable: Responsable): string {
    return this.sucursalesMap.get(this.responsablesService.obtenerIdSucursal(responsable)) || '';
  }

  async enviar(form: NgForm) {
    if (form.form.status == 'INVALID') {
      Object.values(form.controls).forEach((control) => {
        control.markAsTouched();
      });

      return;
    }

    if (this.tarea.idsResponsables.length == 0) this.tarea.visibleGlobal = true;

    await this.tareasService.update(this.tarea, this.tarea.id!);
    this.showMessage('success', 'Success', 'Enviado correctamente');

    this.tarea.idsResponsables.forEach((idResponsable: string) => {
      if (!this.idsResponsablesAuxEmail.find(x => x == idResponsable)) {
        const responasble = this.responsables.find(x => x.id == idResponsable);

        if (responasble?.correo) {
          this.enviarCorreo(responasble);
          this.idsResponsablesAuxEmail.push(idResponsable);
        }
      }
    });
  }

  obtenerSucursales() {
    this.branchesService.get().subscribe({
      next: (data) => {
        this.sucursales = data;

        this.sucursalesMap.clear();
        data.forEach(s =>
          this.sucursalesMap.set(s.id!, s.nombre)
        );

        this.cdr.detectChanges();
      }
    });
  }

  showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  async onEliminarImagen(event: any) {
    const url = event.url;

    if (!this.tarea || !this.tarea.evidenciaUrls) return;

    this.tarea.evidenciaUrls = this.tarea.evidenciaUrls.filter(u => u !== url);

    await this.tareasService.update(this.tarea, this.tarea.id!);
  }

  abrirModalImagenes() {
    this.imagenes = this.tarea.evidenciaUrls;
    this.mostrarModalVisorImagen = true;
  }

  recibirPrioridad(event: any) {
    this.tarea.urgente = event.urgente;
    this.tarea.importante = event.importante;
    this.tarea.idEisenhower = event.idEisenhower;
  }

  agregarSubtarea(texto: string) {
    this.tarea.subtareas = this.tarea.subtareas || [];
    this.tarea.subtareas.push({
      titulo: texto,
      terminado: false
    });

    this.guardarCambios();
  }

  getProgressColor(porcentaje: number) {
    if (porcentaje < 40) return 'bg-danger';
    if (porcentaje < 70) return 'bg-warning';
    return 'bg-success';
  }

  abrirVisor(index: number) {
    const file = this.tarea.evidenciaUrls[index];

    if (this.esImagen(file)) {
      this.imagenes = this.tarea.evidenciaUrls.filter(f => this.esImagen(f));
      this.mostrarModalVisorImagen = true;
    } else {
      window.open(file, '_blank');
    }
  }

  async eliminarTarea(tarea: Tarea) {
    const result = await Swal.fire({
      title: '¿Eliminar tarea?',
      text: 'Esta acción no se puede deshacer.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33',
      cancelButtonColor: '#6c757d',
      customClass: {
        container: 'swal-topmost'
      }
    });

    if (!result.isConfirmed) return;

    tarea.eliminado = true;
    this.onHide();
    try {
      await this.tareasService.update(tarea, tarea.id!);
      this.showMessage('success', 'Eliminada', 'La tarea fue eliminada correctamente');
    } catch (error) {
      this.showMessage('error', 'Error', 'No se pudo eliminar la tarea');
    }
  }

  async toggleSubtareas() {

    // Si están visibles y existen subtareas → preguntar
    if (
      this.mostrarSubtareas &&
      this.tarea.subtareas &&
      this.tarea.subtareas.length > 0
    ) {

      const result = await Swal.fire({
        title: '¿Eliminar subtareas?',
        text: 'Esta tarea tiene subtareas. ¿Deseas eliminarlas?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'No, conservar',
        confirmButtonColor: '#d33',
        cancelButtonColor: '#6c757d',
        customClass: {
          container: 'swal-topmost'
        }
      });

      // Si cancela → solo ocultar
      if (!result.isConfirmed) {
        this.mostrarSubtareas = false;
        return;
      }

      // Si confirma → eliminar subtareas
      this.tarea.subtareas = [];
      this.mostrarSubtareas = false;
      return;
    }

    // Mostrar subtareas normalmente
    this.mostrarSubtareas = !this.mostrarSubtareas;

    // Inicializar arreglo si no existe
    if (!this.tarea.subtareas) {
      this.tarea.subtareas = [];
    }
  }

  editarDescripcion() {
    this.editandoDescripcion = true;
    this.descripcionEditada = this.tarea.descripcion || '';
  }

  cancelarEdicionDescripcion() {
    this.editandoDescripcion = false;
    this.descripcionEditada = '';
  }

  guardarDescripcion() {
    this.tarea.descripcion = this.descripcionEditada;
    this.editandoDescripcion = false;

    this.guardarCambios();
  }

  enviarCorreo(responsable: Responsable) {

    const request: EnviarCorreoRequest = {
      titulo: `Nueva tarea asignada: ${this.tarea.titulo}`,
      body: this.generarBodyCorreo(responsable),
      destinatario: responsable.correo
    };

    this.mailService.enviarCorreo(request).subscribe({
      next: res => {
        this.showMessage('success', 'Success', 'Email enviado');
        console.log('Correo enviado correctamente', res);
      },
      error: err => {
        console.error('Error al enviar correo', err);
      }
    });
  }

  private generarBodyCorreo(responsable: Responsable): string {
    return `
    <div style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; color: #333; line-height: 1.4;">

      <h3 style="color: #2c3e50; margin-bottom: 8px;">
        📌 Nueva tarea asignada
      </h3>

      <p style="margin: 0 0 8px 0;">
        Hola <strong>${responsable.nombre}</strong>,
      </p>

      <p style="margin: 0 0 12px 0;">
        Se te ha asignado una nueva tarea:
      </p>

      <div style="padding: 10px 12px; background-color: #f8f9fa; border-radius: 6px;">

        <p style="margin: 4px 0;">
          <strong>Título:</strong> ${this.tarea.titulo}
        </p>

        <p style="margin: 4px 0;">
          <strong>Descripción:</strong> ${this.tarea.descripcion || 'Sin descripción'}
        </p>

        <p style="margin: 4px 0;">
          <strong>Sucursal:</strong> ${this.sucursales.find(x => x.id == this.tarea.idSucursal)?.nombre || 'N/A'}
        </p>

        <p style="margin: 4px 0;">
          <strong>Fecha creación:</strong>
          ${this.tarea.fecha ? new Date(this.tarea.fecha).toLocaleDateString() : 'N/A'}
        </p>

        ${this.tarea.deathline
        ? `
              <p style="margin: 4px 0; color: #c0392b;">
                <strong>Fecha límite:</strong>
                ${new Date(this.tarea.deathline).toLocaleDateString()}
              </p>
            `
        : ''
      }

      </div>

      <p style="margin-top: 14px;">
        Por favor ingresa al sistema para revisar la tarea y darle seguimiento.
      </p>

      <hr style="margin: 16px 0;" />

      <p style="font-size: 12px; color: #777; margin: 0;">
        Este correo fue generado automáticamente por el sistema de tickets.
      </p>

    </div>
  `;
  }

  getResponsablesDeTarea(tarea: Tarea) {
    return this.responsables.filter(r =>
      tarea.idsResponsables?.includes(r.id!)
    );
  }

  onSeleccionarLider(responsable: Responsable) {
    if (this.tarea.idResponsablePrincipal == responsable.id) {
      this.tarea.idResponsablePrincipal = null;
    }
    else {
      this.tarea.idResponsablePrincipal = responsable.id;
    }

    this.guardarCambios();
  }

  async guardarCambios() {
    await this.tareasService.update(this.tarea, this.tarea.id!);
    this.showMessage('success', 'Success', 'Enviado correctamente');
  }

  cambiarVisibilidad() {
    this.tarea.visibleGlobal = !this.tarea.visibleGlobal;
    this.guardarCambios();
  }

  convertirAProyecto() {
    this.tarea.esProyecto = true;
    this.guardarCambios();
  }

  convertirATarea() {
    this.tarea.esProyecto = false;
    this.guardarCambios();
  }

  tareaAsignadaAMi() {
    return this.tarea.idsResponsables?.includes(this.responsableTarea.id!) ?? false;
  }

  seleccionarProyecto(proyecto: Tarea) {
    if (this.tarea.idProyectoRelacionado == proyecto.id) {
      this.tarea.idProyectoRelacionado = null;
      this.guardarCambios();
      return;
    }

    this.tarea.idProyectoRelacionado = proyecto.id!;
    this.guardarCambios();
  }

  get misProyectos(): Tarea[] {
    if (!this.responsableTarea.id) return [];

    return this.proyectos
      .filter(t =>
        Array.isArray(t.idsResponsables) &&
        t.idsResponsables.includes(this.responsableTarea.id!)
      )
      .sort((a, b) => {
        if (!this.tarea?.idProyectoRelacionado) return 0;

        if (a.id === this.tarea.idProyectoRelacionado) return -1;
        if (b.id === this.tarea.idProyectoRelacionado) return 1;

        return 0;
      });
  }

  obtenerTareasRelacionadas() {
    this.tareasService.getAll()
      .subscribe(tareas => this.tareasRelacionadas = tareas
        .filter((x: Tarea) => x.idProyectoRelacionado == this.tarea.id));
  }

  seleccionarTarea(tarea: Tarea) {
    this.tareaSeleccionada = tarea;
    this.abrirModalDetalle = true;
  }

  abrirProyecto(proyecto: Tarea) {
    this.tareaSeleccionada = proyecto;
    this.abrirModalDetalle = true;
  }

  esImagen(url: string) {
    const nombre = this.getNombreArchivo(url);
    return /\.(jpg|jpeg|png|webp|gif)$/.test(nombre);
  }

  esPdf(url: string) {
    return this.getNombreArchivo(url).endsWith('.pdf');
  }

  esWord(url: string) {
    return this.getNombreArchivo(url).match(/\.(doc|docx)$/);
  }

  esExcel(url: string) {
    return this.getNombreArchivo(url).match(/\.(xls|xlsx)$/);
  }

  esPpt(url: string) {
    return this.getNombreArchivo(url).match(/\.(ppt|pptx)$/);
  }

  getNombreArchivo(url: string): string {
    const nombreCompleto = url.split('/').pop()?.split('?')[0] || '';
    const limpio = decodeURIComponent(nombreCompleto);
    return limpio.toLowerCase();
  }
}
