import { Component, Input, Output, EventEmitter, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CalendarModule } from 'primeng/calendar';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextareaModule } from 'primeng/inputtextarea';
import { ButtonModule } from 'primeng/button';
import { FileUploadModule } from 'primeng/fileupload';
import { ImageModule } from 'primeng/image';
import { DevolucionAla } from '../../models/no-conformidad.model';
import { DevolucionesService } from '../../services/devoluciones.service';
import { ProveedorPlaneacion } from '../../models/proveedor-planeacion.model';
import { DropdownModule } from 'primeng/dropdown';
import { MessageService } from 'primeng/api';
import { ToastModule } from "primeng/toast";
import { Sucursal } from '../../../sucursales/models/sucursal.model';
import { Usuario } from '../../../usuarios/models/usuario.model';

@Component({
  selector: 'app-devolucion-form',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, CalendarModule,
    InputTextModule, InputNumberModule, InputTextareaModule,
    ButtonModule, FileUploadModule, ImageModule, DropdownModule,
    ToastModule,FormsModule
],
  templateUrl: './devolucion-form.html',
  styleUrl: './devolucion-form.scss'
})
export class DevolucionFormComponent implements OnInit {
  @Input() devolucion: DevolucionAla | null = null;
  @Output() saveCompleted = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();
  @Input() proveedores: ProveedorPlaneacion[] = [];
  @Input() sucursales: Sucursal[] = [];
  @Input() sucursal: string | undefined = '';
  @Input() catStatus: string[] = [];
  selectedStatus: string = '';
  proveedorSeleccionadoId: number | null = null;
  maxPhotos = 3;
  usuario: Usuario;

  private fb = inject(FormBuilder);
  private devolucionesService = inject(DevolucionesService);

  devForm!: FormGroup;
  selectedFiles: File[] = [];
  existingPhotos: string[] = [];
  isSaving = false;

  constructor(private messageService: MessageService) {
    this.usuario = JSON.parse(localStorage.getItem('rwuserdatatk') || '{}');
  }

  get esSoloLectura(): boolean {
    return this.usuario?.idRol == '2' && this.devolucion != null;
  }

  isInvalid(controlName: string): boolean {
    const control = this.devForm?.get(controlName);
    return Boolean(control && control.invalid && (control.touched || control.dirty));
  }

  ngOnInit(): void {
    this.initForm();
    if (this.devolucion) {
      this.loadFormData(this.devolucion);
    }
    this.actualizarEstadoControles();
  }

  private toDate(value: any): Date | null {
    if (!value) return null;
    if (typeof value?.toDate === 'function') {
      return value.toDate();
    }
    const parsed = new Date(value);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  private initForm(): void {
    this.devForm = this.fb.group({
      fechaReporte: [new Date(), Validators.required],
      proveedor: ['', Validators.required],
      lote: ['', Validators.required],
      fechaEntrega: [null, Validators.required],
      noFacturaRemision: ['', Validators.required],
      cantidadEntregadaKg: [null, [Validators.required, Validators.min(0)]],
      cantidadRechazadaKg: [null, [Validators.required, Validators.min(0)]],
      color: [''],
      textura: [''],
      olor: [''],
      peso: [''],
      corte: [''],
      estatus: [''],
      sucursal: [this.sucursal]
    });
  }

  private loadFormData(data: DevolucionAla): void {
    this.existingPhotos = [...(data.fotosUrl || [])];
    this.devForm.patchValue({
      fechaReporte: this.toDate(data.fechaReporte) || new Date(),
      proveedor: data.proveedor,
      lote: data.lote,
      fechaEntrega: this.toDate(data.fechaEntrega),
      noFacturaRemision: data.noFacturaRemision,
      cantidadEntregadaKg: data.cantidadEntregadaKg,
      cantidadRechazadaKg: data.cantidadRechazadaKg,
      color: data.motivosRechazo?.color || '',
      textura: data.motivosRechazo?.textura || '',
      olor: data.motivosRechazo?.olor || '',
      corte: data.motivosRechazo?.corte || '',
      estatus: data.estatus || '',
      sucursal: data.sucursal || ''
    });
  }

onSelectFiles(event: any): void {
  const files = Array.from<File>(event.files || []);
  const disponibles = this.maxPhotos - (this.existingPhotos.length + this.selectedFiles.length);

  if (disponibles <= 0) {
    this.showMessage('error', 'Error', 'Ya has alcanzado el límite de 3 imágenes.');
    return;
  }

  const archivosAAgregar = files.slice(0, disponibles);

  if (files.length > disponibles) {
    this.showMessage('info', 'Info', `Solo se agregaron ${disponibles} de ${files.length} imágenes (máximo 3).`);
  }

  this.selectedFiles = [...this.selectedFiles, ...archivosAAgregar];

  // Limpia el input para futuras selecciones
  const input = event.originalEvent?.target as HTMLInputElement;
  if (input) input.value = '';
}

showMessage(sev: string, summ: string, det: string) {
    this.messageService.add({ severity: sev, summary: summ, detail: det });
  }

  removeExistingPhoto(index: number) {
    this.existingPhotos.splice(index, 1);
  }

  async onSubmit() {
    if (this.esSoloLectura) return;

    if (this.devForm.invalid) {
      this.devForm.markAllAsTouched();
      this.showMessage('warn', 'Campos requeridos', 'Completa todos los campos obligatorios marcados con *.');
      return;
    }

    this.isSaving = true;
    const formVal = this.devForm.getRawValue();
    const payload: Partial<DevolucionAla> = {
      fechaReporte: formVal.fechaReporte,
      proveedor: formVal.proveedor,
      lote: formVal.lote,
      fechaEntrega: formVal.fechaEntrega,
      noFacturaRemision: formVal.noFacturaRemision,
      cantidadEntregadaKg: formVal.cantidadEntregadaKg,
      cantidadRechazadaKg: formVal.cantidadRechazadaKg,
      motivosRechazo: {
        color: formVal.color,
        textura: formVal.textura,
        olor: formVal.olor,
        corte: formVal.corte
      },
      estatus: formVal.estatus,
      sucursal: formVal.sucursal
    };
    try {
      if (this.devolucion && this.devolucion.id) {
        await this.devolucionesService.updateDevolucion(
          this.devolucion.id, payload, this.selectedFiles, this.existingPhotos
        );
      } else {
        payload.estatus = 'TO DO';
        await this.devolucionesService.createDevolucion(payload as DevolucionAla, this.selectedFiles);
      }
      this.saveCompleted.emit();
    } catch (error) {
      console.error('Error al guardar:', error);
      this.showMessage('error', 'Error', 'No se pudo guardar el reporte de no conformidad.');
    } finally {
      this.isSaving = false;
    }
  }

  private actualizarEstadoControles(): void {
    const esRolComprador = this.usuario?.idRol == '2';

    if (this.esSoloLectura) {
      this.devForm.disable();
      return;
    }

    const estatusControl = this.devForm.get('estatus');
    if (estatusControl) {
      esRolComprador ? estatusControl.disable() : estatusControl.enable();
    }

    const sucursalControl = this.devForm.get('sucursal');
    if (sucursalControl) {
      esRolComprador ? sucursalControl.disable() : sucursalControl.enable();
    }

    const fechareporte = this.devForm.get('fechaReporte');
    if (fechareporte) {
      fechareporte.disable();
    }
  }
}