import { ChangeDetectorRef, Component, type OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { InputNumberModule } from 'primeng/inputnumber';
import { DropdownModule } from 'primeng/dropdown';
import { TooltipModule } from 'primeng/tooltip';

import { CatMarcasDelivery } from '../../models/cat-marcas-delivery.model';
import { ClientesDelivery } from '../../models/clientes-delivery.model';
import { DiccionariodeliveryService } from '../../services/diccionariodelivery.service';

@Component({
  selector: 'app-tab-clientes-delivery',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    DialogModule,
    ConfirmDialogModule,
    ToastModule,
    InputNumberModule,
    DropdownModule,
    TooltipModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './tab-clientes-delivery.html',
  styleUrl: './tab-clientes-delivery.scss',
})
export class TabClientesDelivery implements OnInit {
  clientes: ClientesDelivery[] = [];
  cliente?: ClientesDelivery;
  clienteDialog: boolean = false;
  submitted: boolean = false;
  catmarcas: CatMarcasDelivery[] = [];

  constructor(
    private clientesService: DiccionariodeliveryService,
    private messageService: MessageService,
    private confirmationService: ConfirmationService,
    public cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.cargarClientes();
    this.cargarMarcas();
  }

  cargarMarcas(): void {
    this.clientesService.getMarcasDelivery().subscribe({
      next: (data) => {
        this.catmarcas = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar datos', err);
      },
    });
  }

  cargarClientes(): void {
    this.clientesService.getClientes().subscribe({
      next: (data) => (this.clientes = data),
      error: () =>
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron cargar los clientes',
          life: 3000,
        }),
    });
  }

  openNew(): void {
    this.cliente = { marca: 0, plataforma: '', codcliente: 0, diseñoTicket: '' };
    this.submitted = false;
    this.clienteDialog = true;
  }

  editCliente(cliente: ClientesDelivery): void {
    this.cliente = { ...cliente };
    this.submitted = false;
    this.clienteDialog = true;
  }

  deleteCliente(cliente: ClientesDelivery): void {
    this.confirmationService.confirm({
      key: 'confirmTabClientes',
      message: `¿Estás seguro de que deseas eliminar al cliente con código ${cliente.codcliente}?`,
      header: '¿Eliminar cliente?',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptIcon: 'pi pi-trash',
      rejectIcon: 'pi pi-times',
      acceptButtonStyleClass: 'btn-confirm-accept',
      rejectButtonStyleClass: 'btn-confirm-reject',
      accept: () => {
        if (cliente.id) {
          this.clientesService.eliminarCliente(cliente.id).subscribe({
            next: () => {
              this.clientes = this.clientes.filter((val) => val.id !== cliente.id);
              this.messageService.add({
                severity: 'success',
                summary: 'Correcto',
                detail: 'Cliente eliminado correctamente',
                life: 3000,
              });
            },
            error: () =>
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'No se pudo eliminar el cliente',
                life: 3000,
              }),
          });
        }
      },
    });
  }

  hideDialog(): void {
    this.clienteDialog = false;
    this.submitted = false;
  }

  saveCliente(): void {
    this.submitted = true;

    if (this.cliente && this.cliente.marca && this.cliente.plataforma?.trim() && this.cliente.codcliente) {
      const clienteActual = this.cliente;
      if (clienteActual.id) {
        this.clientesService.updateCliente(clienteActual).subscribe({
          next: () => {
            const index = this.clientes.findIndex((c) => c.id === clienteActual.id);
            if (index >= 0) {
              this.clientes[index] = clienteActual;
              this.clientes = [...this.clientes];
            }
            this.messageService.add({
              severity: 'success',
              summary: 'Correcto',
              detail: 'Cliente actualizado',
              life: 3000,
            });
            this.clienteDialog = false;
          },
          error: () =>
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Error al actualizar cliente',
              life: 3000,
            }),
        });
      } else {
        this.clientesService.agregarCliente(clienteActual).subscribe({
          next: () => {
            this.cargarClientes();
            this.messageService.add({
              severity: 'success',
              summary: 'Correcto',
              detail: 'Cliente registrado con éxito',
              life: 3000,
            });
            this.clienteDialog = false;
          },
          error: () =>
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Error al registrar cliente',
              life: 3000,
            }),
        });
      }
    }
  }

  getNombreMarca(id: number): string {
    return this.catmarcas.find((x) => x.id == id)?.nombre || '-';
  }
}
