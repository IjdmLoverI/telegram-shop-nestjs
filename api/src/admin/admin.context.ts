import type { AdminService } from './admin.service.js';
import type { CrmDeliveryType, OrderItemType, VariantType } from './admin.types.js';
import { Batch } from './batch.js';

/** Lives for one GraphQL request. */
export interface AdminContext {
  items: Batch<OrderItemType[]>;
  crm: Batch<CrmDeliveryType>;
  variants: Batch<VariantType[]>;
}

export function adminContext(admin: AdminService): AdminContext {
  return {
    items: new Batch(async (ids) => Map.groupBy(await admin.itemsOf(ids), (item) => item.orderId)),
    crm: new Batch((ids) => admin.crmOf(ids)),
    variants: new Batch(async (ids) =>
      Map.groupBy(await admin.variantsOf(ids), (variant) => variant.productId),
    ),
  };
}
