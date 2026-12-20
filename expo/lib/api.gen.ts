// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface AddOrderItemsInput {
  orderId: string;
  tableNumber: number;
  /**
   * @minItems 1
   * @maxItems 100
   */
  items: {
    id: string;
    menuItemId: string;
    quantity: number;
    notes?: string;
    /**
     * @maxItems 20
     */
    addonIds?: string[];
  }[];
}
export interface AddOrderItemsOutput {
  order: {
    id: string;
    tableNumber: number;
    parentOrderId: string | null;
    status: string;
    items: {
      id: string;
      menuItemId: string;
      name: string;
      nameEn: string;
      quantity: number;
      unitPrice: number;
      discountPct: number;
      discountAmount: number;
      lineTotal: number;
      notes: string;
      status: string;
      comboGroupId: string | null;
      comboName: string | null;
      comboNameEn: string | null;
      canRemove: boolean;
      createdAt: string;
    }[];
    subtotal: number;
    generalDiscountPct: number;
    generalDiscountAmount: number;
    total: number;
    createdAt: string;
    canAddItems: boolean;
    canSend: boolean;
    canPay: boolean;
    canCancel: boolean;
    canSplit: boolean;
  };
}
export function addOrderItems(input: AddOrderItemsInput): Promise<AddOrderItemsOutput> {
  return api.post<AddOrderItemsOutput>(`/api/public/order-items`, input);
}

export interface CancelOrderInput {
  orderId: string;
  reason: string;
}
export interface CancelOrderOutput {
  orderId: string;
  status: string;
}
export function cancelOrder(input: CancelOrderInput): Promise<CancelOrderOutput> {
  return api.post<CancelOrderOutput>(`/api/public/order-cancel`, input);
}

export interface CreateTableInput {
  name: string;
}
export interface CreateTableOutput {
  number: number;
  label: string;
}
export function createTable(input: CreateTableInput): Promise<CreateTableOutput> {
  return api.post<CreateTableOutput>(`/api/public/tables`, input);
}

export interface DeleteTableInput {
  number: number;
}
export interface DeleteTableOutput {
  number: number;
}
export function deleteTable(input: DeleteTableInput): Promise<DeleteTableOutput> {
  return api.delete<DeleteTableOutput>(`/api/public/tables` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetMenuOutput {
  categories: {
    id: string;
    name: string;
    nameEn: string;
  }[];
  items: {
    id: string;
    categoryId: string | null;
    name: string;
    nameEn: string;
    price: number;
    promoPrice: number | null;
    isAvailable: boolean;
    addons: {
      id: string;
      name: string;
      nameEn: string;
      extraPrice: number;
    }[];
  }[];
}
export function getMenu(): Promise<GetMenuOutput> {
  return api.get<GetMenuOutput>(`/api/public/menu`);
}

export interface GetSessionOutput {
  userId: string;
  email: string;
  fullName: string;
  isAdmin: boolean;
  isStaff: boolean;
  businesses: {
    id: string;
    name: string;
  }[];
  currentBusinessId: string | null;
  attendanceRequired: boolean;
}
export function getSession(): Promise<GetSessionOutput> {
  return api.get<GetSessionOutput>(`/api/public/session`);
}

export interface ListTablesOutput {
  tables: {
    number: number;
    label: string;
    order: {
      id: string;
      tableNumber: number;
      parentOrderId: string | null;
      status: string;
      items: {
        id: string;
        menuItemId: string;
        name: string;
        nameEn: string;
        quantity: number;
        unitPrice: number;
        discountPct: number;
        discountAmount: number;
        lineTotal: number;
        notes: string;
        status: string;
        comboGroupId: string | null;
        comboName: string | null;
        comboNameEn: string | null;
        canRemove: boolean;
        createdAt: string;
      }[];
      subtotal: number;
      generalDiscountPct: number;
      generalDiscountAmount: number;
      total: number;
      createdAt: string;
      canAddItems: boolean;
      canSend: boolean;
      canPay: boolean;
      canCancel: boolean;
      canSplit: boolean;
    } | null;
    subOrders: {
      id: string;
      tableNumber: number;
      parentOrderId: string | null;
      status: string;
      items: {
        id: string;
        menuItemId: string;
        name: string;
        nameEn: string;
        quantity: number;
        unitPrice: number;
        discountPct: number;
        discountAmount: number;
        lineTotal: number;
        notes: string;
        status: string;
        comboGroupId: string | null;
        comboName: string | null;
        comboNameEn: string | null;
        canRemove: boolean;
        createdAt: string;
      }[];
      subtotal: number;
      generalDiscountPct: number;
      generalDiscountAmount: number;
      total: number;
      createdAt: string;
      canAddItems: boolean;
      canSend: boolean;
      canPay: boolean;
      canCancel: boolean;
      canSplit: boolean;
    }[];
  }[];
}
export function listTables(): Promise<ListTablesOutput> {
  return api.get<ListTablesOutput>(`/api/public/tables`);
}

export interface PayOrderInput {
  orderId: string;
  /**
   * @minItems 1
   * @maxItems 6
   */
  parts: {
    id: string;
    method: "cash" | "card" | "transfer";
    amount: number;
    tip: number;
    reference?: string;
  }[];
}
export interface PayOrderOutput {
  orderId: string;
  status: string;
  charged: number;
  tip: number;
}
export function payOrder(input: PayOrderInput): Promise<PayOrderOutput> {
  return api.post<PayOrderOutput>(`/api/public/order-pay`, input);
}

export interface RemoveOrderItemInput {
  orderId: string;
  itemId: string;
}
export interface RemoveOrderItemOutput {
  order: {
    id: string;
    tableNumber: number;
    parentOrderId: string | null;
    status: string;
    items: {
      id: string;
      menuItemId: string;
      name: string;
      nameEn: string;
      quantity: number;
      unitPrice: number;
      discountPct: number;
      discountAmount: number;
      lineTotal: number;
      notes: string;
      status: string;
      comboGroupId: string | null;
      comboName: string | null;
      comboNameEn: string | null;
      canRemove: boolean;
      createdAt: string;
    }[];
    subtotal: number;
    generalDiscountPct: number;
    generalDiscountAmount: number;
    total: number;
    createdAt: string;
    canAddItems: boolean;
    canSend: boolean;
    canPay: boolean;
    canCancel: boolean;
    canSplit: boolean;
  };
}
export function removeOrderItem(input: RemoveOrderItemInput): Promise<RemoveOrderItemOutput> {
  return api.delete<RemoveOrderItemOutput>(`/api/public/order-items` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface SendOrderToKitchenInput {
  orderId: string;
}
export interface SendOrderToKitchenOutput {
  order: {
    id: string;
    tableNumber: number;
    parentOrderId: string | null;
    status: string;
    items: {
      id: string;
      menuItemId: string;
      name: string;
      nameEn: string;
      quantity: number;
      unitPrice: number;
      discountPct: number;
      discountAmount: number;
      lineTotal: number;
      notes: string;
      status: string;
      comboGroupId: string | null;
      comboName: string | null;
      comboNameEn: string | null;
      canRemove: boolean;
      createdAt: string;
    }[];
    subtotal: number;
    generalDiscountPct: number;
    generalDiscountAmount: number;
    total: number;
    createdAt: string;
    canAddItems: boolean;
    canSend: boolean;
    canPay: boolean;
    canCancel: boolean;
    canSplit: boolean;
  };
}
export function sendOrderToKitchen(input: SendOrderToKitchenInput): Promise<SendOrderToKitchenOutput> {
  return api.post<SendOrderToKitchenOutput>(`/api/public/order-send`, input);
}

export interface SplitOrderInput {
  orderId: string;
  newOrderId: string;
  /**
   * @minItems 1
   * @maxItems 200
   */
  selections: {
    itemId: string;
    qty: number;
  }[];
}
export interface SplitOrderOutput {
  order: {
    id: string;
    tableNumber: number;
    parentOrderId: string | null;
    status: string;
    items: {
      id: string;
      menuItemId: string;
      name: string;
      nameEn: string;
      quantity: number;
      unitPrice: number;
      discountPct: number;
      discountAmount: number;
      lineTotal: number;
      notes: string;
      status: string;
      comboGroupId: string | null;
      comboName: string | null;
      comboNameEn: string | null;
      canRemove: boolean;
      createdAt: string;
    }[];
    subtotal: number;
    generalDiscountPct: number;
    generalDiscountAmount: number;
    total: number;
    createdAt: string;
    canAddItems: boolean;
    canSend: boolean;
    canPay: boolean;
    canCancel: boolean;
    canSplit: boolean;
  };
  subOrder: {
    id: string;
    tableNumber: number;
    parentOrderId: string | null;
    status: string;
    items: {
      id: string;
      menuItemId: string;
      name: string;
      nameEn: string;
      quantity: number;
      unitPrice: number;
      discountPct: number;
      discountAmount: number;
      lineTotal: number;
      notes: string;
      status: string;
      comboGroupId: string | null;
      comboName: string | null;
      comboNameEn: string | null;
      canRemove: boolean;
      createdAt: string;
    }[];
    subtotal: number;
    generalDiscountPct: number;
    generalDiscountAmount: number;
    total: number;
    createdAt: string;
    canAddItems: boolean;
    canSend: boolean;
    canPay: boolean;
    canCancel: boolean;
    canSplit: boolean;
  };
}
export function splitOrder(input: SplitOrderInput): Promise<SplitOrderOutput> {
  return api.post<SplitOrderOutput>(`/api/public/order-split`, input);
}

export interface SwitchBusinessInput {
  businessId: string;
}
export interface SwitchBusinessOutput {
  userId: string;
  email: string;
  fullName: string;
  isAdmin: boolean;
  isStaff: boolean;
  businesses: {
    id: string;
    name: string;
  }[];
  currentBusinessId: string | null;
  attendanceRequired: boolean;
}
export function switchBusiness(input: SwitchBusinessInput): Promise<SwitchBusinessOutput> {
  return api.post<SwitchBusinessOutput>(`/api/public/session`, input);
}
