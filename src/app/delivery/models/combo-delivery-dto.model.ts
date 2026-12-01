import { ArticuloComboDelivery } from './articulo-combo-delivery.model';

export interface ComboDeliveryDTO {
  id?: number;
  idcombo: number;
  nombrecombo: string;
  articulos: ArticuloComboDelivery[];
  idmarca: number;
}
