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

export interface AddTillMovementInput {
  id: string;
  direction: "in" | "out";
  amount: number;
  note: string;
  categoryId?: string;
}
export interface AddTillMovementOutput {
  balance: number;
  canManage: boolean;
  canAdjust: boolean;
  session: {
    id: string;
    openedAt: string;
    openingFloat: number;
    cashSales: number;
    cashIn: number;
    cashOut: number;
    expectedCash: number;
    methods: {
      method: string;
      count: number;
      amount: number;
      tip: number;
    }[];
  } | null;
  movements: {
    id: string;
    type: string;
    amount: number;
    signedAmount: number;
    note: string;
    by: string;
    createdAt: string;
  }[];
  categories: {
    id: string;
    name: string;
    nameEn: string;
  }[];
}
export function addTillMovement(input: AddTillMovementInput): Promise<AddTillMovementOutput> {
  return api.post<AddTillMovementOutput>(`/api/public/till`, input);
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

export interface CloseTillInput {
  sessionId: string;
  counted: number;
  notes?: string;
}
export interface CloseTillOutput {
  sessionId: string;
  expected: number;
  counted: number;
  difference: number;
  closedAt: string;
}
export function closeTill(input: CloseTillInput): Promise<CloseTillOutput> {
  return api.post<CloseTillOutput>(`/api/public/till-close`, input);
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

export interface GetTillOutput {
  balance: number;
  canManage: boolean;
  canAdjust: boolean;
  session: {
    id: string;
    openedAt: string;
    openingFloat: number;
    cashSales: number;
    cashIn: number;
    cashOut: number;
    expectedCash: number;
    methods: {
      method: string;
      count: number;
      amount: number;
      tip: number;
    }[];
  } | null;
  movements: {
    id: string;
    type: string;
    amount: number;
    signedAmount: number;
    note: string;
    by: string;
    createdAt: string;
  }[];
  categories: {
    id: string;
    name: string;
    nameEn: string;
  }[];
}
export function getTill(): Promise<GetTillOutput> {
  return api.get<GetTillOutput>(`/api/public/till`);
}

export interface GetWebLinksOutput {
  resetPassword: string;
}
export function getWebLinks(): Promise<GetWebLinksOutput> {
  return api.get<GetWebLinksOutput>(`/api/public/links`);
}

export interface ListKitchenItemsOutput {
  items: {
    id: string;
    orderId: string;
    tableNumber: number;
    tableLabel: string;
    isDelivery: boolean;
    name: string;
    nameEn: string;
    quantity: number;
    notes: string;
    status: string;
    receivedAt: string;
    startedAt: string | null;
    targetSeconds: number | null;
    warningSeconds: number;
  }[];
  now: string;
}
export function listKitchenItems(): Promise<ListKitchenItemsOutput> {
  return api.get<ListKitchenItemsOutput>(`/api/public/kitchen`);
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

export interface OpenTillInput {
  id: string;
  openingFloat: number;
  notes?: string;
}
export interface OpenTillOutput {
  balance: number;
  canManage: boolean;
  canAdjust: boolean;
  session: {
    id: string;
    openedAt: string;
    openingFloat: number;
    cashSales: number;
    cashIn: number;
    cashOut: number;
    expectedCash: number;
    methods: {
      method: string;
      count: number;
      amount: number;
      tip: number;
    }[];
  } | null;
  movements: {
    id: string;
    type: string;
    amount: number;
    signedAmount: number;
    note: string;
    by: string;
    createdAt: string;
  }[];
  categories: {
    id: string;
    name: string;
    nameEn: string;
  }[];
}
export function openTill(input: OpenTillInput): Promise<OpenTillOutput> {
  return api.post<OpenTillOutput>(`/api/public/till-open`, input);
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

export interface SetKitchenItemStatusInput {
  itemId: string;
  status: "in_progress" | "ready";
}
export interface SetKitchenItemStatusOutput {
  itemId: string;
  status: string;
}
export function setKitchenItemStatus(input: SetKitchenItemStatusInput): Promise<SetKitchenItemStatusOutput> {
  return api.post<SetKitchenItemStatusOutput>(`/api/public/kitchen`, input);
}

export interface SetOrderDiscountInput {
  orderId: string;
  percent: number;
}
export interface SetOrderDiscountOutput {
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
export function setOrderDiscount(input: SetOrderDiscountInput): Promise<SetOrderDiscountOutput> {
  return api.post<SetOrderDiscountOutput>(`/api/public/order-discount`, input);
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
