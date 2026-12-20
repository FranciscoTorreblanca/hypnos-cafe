// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface AddBudgetExpenseInput {
  id: string;
  categoryId: string;
  amount: number;
  source: "cash" | "card" | "other";
  note: string;
  fixedId?: string;
  paidOn?: string;
}
export interface AddBudgetExpenseOutput {
  businessId: string;
  confirmedAt: string;
  cash: number;
  card: number;
  total: number;
  deliveryPending: number;
  month: {
    income: number;
    fixedPlan: number;
    fixedPaid: number;
    variableSpent: number;
    spent: number;
    result: number;
    coverage: number;
  };
  spending: {
    id: string;
    name: string;
    nameEn: string;
    color: string;
    amount: number;
  }[];
  categories: {
    id: string;
    name: string;
    nameEn: string;
    kind: string;
  }[];
  fixed: {
    id: string;
    name: string;
    categoryId: string | null;
    amount: number;
    monthly: number;
    frequency: string;
    source: string;
    nextDue: string | null;
    daysUntilDue: number | null;
    tone: string;
    paid: boolean;
  }[];
}
export function addBudgetExpense(input: AddBudgetExpenseInput): Promise<AddBudgetExpenseOutput> {
  return api.post<AddBudgetExpenseOutput>(`/api/public/budget-expenses`, input);
}

export interface AddOrderItemsInput {
  orderId: string;
  tableNumber: number;
  /**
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
  /**
   * @maxItems 30
   */
  combos?: {
    groupId: string;
    comboId: string;
    /**
     * @maxItems 20
     */
    choices: {
      groupId: string;
      menuItemId: string;
    }[];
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
      canDiscount: boolean;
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

export interface AdjustBudgetBalanceInput {
  id: string;
  source: "cash" | "card";
  target: number;
  note: string;
}
export interface AdjustBudgetBalanceOutput {
  businessId: string;
  confirmedAt: string;
  cash: number;
  card: number;
  total: number;
  deliveryPending: number;
  month: {
    income: number;
    fixedPlan: number;
    fixedPaid: number;
    variableSpent: number;
    spent: number;
    result: number;
    coverage: number;
  };
  spending: {
    id: string;
    name: string;
    nameEn: string;
    color: string;
    amount: number;
  }[];
  categories: {
    id: string;
    name: string;
    nameEn: string;
    kind: string;
  }[];
  fixed: {
    id: string;
    name: string;
    categoryId: string | null;
    amount: number;
    monthly: number;
    frequency: string;
    source: string;
    nextDue: string | null;
    daysUntilDue: number | null;
    tone: string;
    paid: boolean;
  }[];
}
export function adjustBudgetBalance(input: AdjustBudgetBalanceInput): Promise<AdjustBudgetBalanceOutput> {
  return api.post<AdjustBudgetBalanceOutput>(`/api/public/budget-adjust`, input);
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
  denominations?: {
    [k: string]: number | undefined;
  };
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

export interface CreateDeliveryOrderInput {
  id: string;
  platformId: string;
  externalRef: string;
}
export interface CreateDeliveryOrderOutput {
  platforms: {
    id: string;
    name: string;
    commissionPct: number;
  }[];
  orders: {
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
        canDiscount: boolean;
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
    platformId: string | null;
    platformName: string;
    externalRef: string;
    deliveryStatus: string;
    commissionPct: number;
    commission: number;
    net: number;
    canAddItems: boolean;
    canMarkReady: boolean;
    canDeliver: boolean;
  }[];
}
export function createDeliveryOrder(input: CreateDeliveryOrderInput): Promise<CreateDeliveryOrderOutput> {
  return api.post<CreateDeliveryOrderOutput>(`/api/public/delivery`, input);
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

export interface DeleteBudgetDebtInput {
  id: string;
}
export interface DeleteBudgetDebtOutput {
  businessId: string;
  total: number;
  overdue: number;
  pending: {
    id: string;
    provider: string;
    description: string;
    amount: number;
    paid: number;
    outstanding: number;
    issuedOn: string;
    dueOn: string | null;
    daysUntilDue: number | null;
    tone: string;
    source: string;
    notes: string;
    settled: boolean;
  }[];
  settled: {
    id: string;
    provider: string;
    description: string;
    amount: number;
    paid: number;
    outstanding: number;
    issuedOn: string;
    dueOn: string | null;
    daysUntilDue: number | null;
    tone: string;
    source: string;
    notes: string;
    settled: boolean;
  }[];
}
export function deleteBudgetDebt(input: DeleteBudgetDebtInput): Promise<DeleteBudgetDebtOutput> {
  return api.delete<DeleteBudgetDebtOutput>(`/api/public/budget-debts` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface DeleteBudgetExpenseInput {
  id: string;
}
export interface DeleteBudgetExpenseOutput {
  businessId: string;
  confirmedAt: string;
  cash: number;
  card: number;
  total: number;
  deliveryPending: number;
  month: {
    income: number;
    fixedPlan: number;
    fixedPaid: number;
    variableSpent: number;
    spent: number;
    result: number;
    coverage: number;
  };
  spending: {
    id: string;
    name: string;
    nameEn: string;
    color: string;
    amount: number;
  }[];
  categories: {
    id: string;
    name: string;
    nameEn: string;
    kind: string;
  }[];
  fixed: {
    id: string;
    name: string;
    categoryId: string | null;
    amount: number;
    monthly: number;
    frequency: string;
    source: string;
    nextDue: string | null;
    daysUntilDue: number | null;
    tone: string;
    paid: boolean;
  }[];
}
export function deleteBudgetExpense(input: DeleteBudgetExpenseInput): Promise<DeleteBudgetExpenseOutput> {
  return api.delete<DeleteBudgetExpenseOutput>(`/api/public/budget-expenses` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface DeleteBudgetFixedInput {
  id: string;
}
export interface DeleteBudgetFixedOutput {
  businessId: string;
  confirmedAt: string;
  cash: number;
  card: number;
  total: number;
  deliveryPending: number;
  month: {
    income: number;
    fixedPlan: number;
    fixedPaid: number;
    variableSpent: number;
    spent: number;
    result: number;
    coverage: number;
  };
  spending: {
    id: string;
    name: string;
    nameEn: string;
    color: string;
    amount: number;
  }[];
  categories: {
    id: string;
    name: string;
    nameEn: string;
    kind: string;
  }[];
  fixed: {
    id: string;
    name: string;
    categoryId: string | null;
    amount: number;
    monthly: number;
    frequency: string;
    source: string;
    nextDue: string | null;
    daysUntilDue: number | null;
    tone: string;
    paid: boolean;
  }[];
}
export function deleteBudgetFixed(input: DeleteBudgetFixedInput): Promise<DeleteBudgetFixedOutput> {
  return api.delete<DeleteBudgetFixedOutput>(`/api/public/budget-fixed` + "?input=" + encodeURIComponent(JSON.stringify(input)));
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

export interface GetBudgetOutput {
  businessId: string;
  confirmedAt: string;
  cash: number;
  card: number;
  total: number;
  deliveryPending: number;
  month: {
    income: number;
    fixedPlan: number;
    fixedPaid: number;
    variableSpent: number;
    spent: number;
    result: number;
    coverage: number;
  };
  spending: {
    id: string;
    name: string;
    nameEn: string;
    color: string;
    amount: number;
  }[];
  categories: {
    id: string;
    name: string;
    nameEn: string;
    kind: string;
  }[];
  fixed: {
    id: string;
    name: string;
    categoryId: string | null;
    amount: number;
    monthly: number;
    frequency: string;
    source: string;
    nextDue: string | null;
    daysUntilDue: number | null;
    tone: string;
    paid: boolean;
  }[];
}
export function getBudget(): Promise<GetBudgetOutput> {
  return api.get<GetBudgetOutput>(`/api/public/budget`);
}

export interface GetDashboardOutput {
  timeZone: string;
  days: {
    date: string;
    sales: number;
    tips: number;
    charges: number;
    events: string[];
  }[];
  room: {
    tablesOccupied: number;
    tablesTotal: number;
    pending: number;
    inProgress: number;
    ready: number;
    served: number;
  };
}
export function getDashboard(): Promise<GetDashboardOutput> {
  return api.get<GetDashboardOutput>(`/api/public/dashboard`);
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
    platformPrices: {
      platformId: string;
      price: number;
      isAvailable: boolean;
    }[];
  }[];
  combos: {
    id: string;
    name: string;
    nameEn: string;
    price: number;
    items: {
      menuItemId: string;
      name: string;
      nameEn: string;
      quantity: number;
    }[];
    groups: {
      id: string;
      label: string;
      labelEn: string;
      options: {
        menuItemId: string;
        name: string;
        nameEn: string;
        isAvailable: boolean;
      }[];
    }[];
  }[];
}
export function getMenu(): Promise<GetMenuOutput> {
  return api.get<GetMenuOutput>(`/api/public/menu`);
}

export interface GetSalesSummaryInput {
  start: string;
  end: string;
}
export interface GetSalesSummaryOutput {
  grossSales: number;
  netRevenue: number;
  tips: number;
  payments: number;
  orders: number;
  itemsSold: number;
  averageTicket: number;
  methods: {
    method: string;
    count: number;
    gross: number;
    net: number;
  }[];
  topItems: {
    id: string;
    name: string;
    nameEn: string;
    quantity: number;
    revenue: number;
  }[];
}
export function getSalesSummary(input: GetSalesSummaryInput): Promise<GetSalesSummaryOutput> {
  return api.get<GetSalesSummaryOutput>(`/api/public/summary` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetScheduleInput {
  from: string;
  days?: number;
}
export interface GetScheduleOutput {
  linked: boolean;
  days: {
    date: string;
    closed: boolean;
    open: string;
    close: string;
    shifts: {
      id: string;
      name: string;
      mine: boolean;
      start: string;
      end: string;
      notes: string;
      opens: boolean;
      closes: boolean;
      exception: boolean;
    }[];
  }[];
}
export function getSchedule(input: GetScheduleInput): Promise<GetScheduleOutput> {
  return api.get<GetScheduleOutput>(`/api/public/schedule` + "?input=" + encodeURIComponent(JSON.stringify(input)));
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
  features: {
    wifi: boolean;
    kitchen: boolean;
    delivery: boolean;
  };
  canUseTill: boolean;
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

export interface GetWifiOutput {
  businessName: string;
  ssid: string;
  password: string;
}
export function getWifi(): Promise<GetWifiOutput> {
  return api.get<GetWifiOutput>(`/api/public/wifi`);
}

export interface ListBudgetDebtsOutput {
  businessId: string;
  total: number;
  overdue: number;
  pending: {
    id: string;
    provider: string;
    description: string;
    amount: number;
    paid: number;
    outstanding: number;
    issuedOn: string;
    dueOn: string | null;
    daysUntilDue: number | null;
    tone: string;
    source: string;
    notes: string;
    settled: boolean;
  }[];
  settled: {
    id: string;
    provider: string;
    description: string;
    amount: number;
    paid: number;
    outstanding: number;
    issuedOn: string;
    dueOn: string | null;
    daysUntilDue: number | null;
    tone: string;
    source: string;
    notes: string;
    settled: boolean;
  }[];
}
export function listBudgetDebts(): Promise<ListBudgetDebtsOutput> {
  return api.get<ListBudgetDebtsOutput>(`/api/public/budget-debts`);
}

export interface ListBudgetExpensesInput {
  offset?: number;
}
export interface ListBudgetExpensesOutput {
  expenses: {
    id: string;
    amount: number;
    source: string;
    note: string;
    paidAt: string;
    categoryName: string;
    categoryNameEn: string;
    fixed: boolean;
  }[];
  nextOffset: number | null;
}
export function listBudgetExpenses(input: ListBudgetExpensesInput = {}): Promise<ListBudgetExpensesOutput> {
  return api.get<ListBudgetExpensesOutput>(`/api/public/budget-expenses` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListDeliveryOrdersOutput {
  platforms: {
    id: string;
    name: string;
    commissionPct: number;
  }[];
  orders: {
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
        canDiscount: boolean;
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
    platformId: string | null;
    platformName: string;
    externalRef: string;
    deliveryStatus: string;
    commissionPct: number;
    commission: number;
    net: number;
    canAddItems: boolean;
    canMarkReady: boolean;
    canDeliver: boolean;
  }[];
}
export function listDeliveryOrders(): Promise<ListDeliveryOrdersOutput> {
  return api.get<ListDeliveryOrdersOutput>(`/api/public/delivery`);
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

export interface ListOrderHistoryInput {
  from: string;
  to: string;
  offset?: number;
}
export interface ListOrderHistoryOutput {
  orders: {
    id: string;
    tableNumber: number;
    tableLabel: string;
    status: string;
    isDelivery: boolean;
    isSubOrder: boolean;
    subtotal: number;
    discount: number;
    total: number;
    paid: number;
    tip: number;
    createdAt: string;
    waiter: string;
    cancelReason: string;
    items: {
      id: string;
      name: string;
      nameEn: string;
      quantity: number;
      lineTotal: number;
      notes: string;
    }[];
    payments: {
      id: string;
      method: string;
      amount: number;
      tip: number;
      createdAt: string;
    }[];
  }[];
  nextOffset: number | null;
}
export function listOrderHistory(input: ListOrderHistoryInput): Promise<ListOrderHistoryOutput> {
  return api.get<ListOrderHistoryOutput>(`/api/public/order-history` + "?input=" + encodeURIComponent(JSON.stringify(input)));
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
        canDiscount: boolean;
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
        canDiscount: boolean;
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

export interface ListTillSessionsOutput {
  sessions: {
    id: string;
    openedAt: string;
    closedAt: string;
    openingFloat: number;
    cashSales: number;
    cashIn: number;
    cashOut: number;
    expected: number;
    counted: number;
    difference: number;
    notes: string;
    closedBy: string;
    methods: {
      method: string;
      count: number;
      amount: number;
      tip: number;
    }[];
  }[];
}
export function listTillSessions(): Promise<ListTillSessionsOutput> {
  return api.get<ListTillSessionsOutput>(`/api/public/till-sessions`);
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

export interface PayBudgetDebtInput {
  id: string;
  debtId: string;
  amount: number;
  source: "cash" | "card" | "other";
  asExpense: boolean;
}
export interface PayBudgetDebtOutput {
  debts: {
    businessId: string;
    total: number;
    overdue: number;
    pending: {
      id: string;
      provider: string;
      description: string;
      amount: number;
      paid: number;
      outstanding: number;
      issuedOn: string;
      dueOn: string | null;
      daysUntilDue: number | null;
      tone: string;
      source: string;
      notes: string;
      settled: boolean;
    }[];
    settled: {
      id: string;
      provider: string;
      description: string;
      amount: number;
      paid: number;
      outstanding: number;
      issuedOn: string;
      dueOn: string | null;
      daysUntilDue: number | null;
      tone: string;
      source: string;
      notes: string;
      settled: boolean;
    }[];
  };
  budget: {
    businessId: string;
    confirmedAt: string;
    cash: number;
    card: number;
    total: number;
    deliveryPending: number;
    month: {
      income: number;
      fixedPlan: number;
      fixedPaid: number;
      variableSpent: number;
      spent: number;
      result: number;
      coverage: number;
    };
    spending: {
      id: string;
      name: string;
      nameEn: string;
      color: string;
      amount: number;
    }[];
    categories: {
      id: string;
      name: string;
      nameEn: string;
      kind: string;
    }[];
    fixed: {
      id: string;
      name: string;
      categoryId: string | null;
      amount: number;
      monthly: number;
      frequency: string;
      source: string;
      nextDue: string | null;
      daysUntilDue: number | null;
      tone: string;
      paid: boolean;
    }[];
  };
}
export function payBudgetDebt(input: PayBudgetDebtInput): Promise<PayBudgetDebtOutput> {
  return api.post<PayBudgetDebtOutput>(`/api/public/budget-debt-pay`, input);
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
      canDiscount: boolean;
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

export interface ReorderTablesInput {
  /**
   * @maxItems 500
   */
  numbers: number[];
}
export interface ReorderTablesOutput {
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
        canDiscount: boolean;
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
        canDiscount: boolean;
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
export function reorderTables(input: ReorderTablesInput): Promise<ReorderTablesOutput> {
  return api.put<ReorderTablesOutput>(`/api/public/tables`, input);
}

export interface SaveBudgetDebtInput {
  id: string;
  provider: string;
  description: string;
  amount: number;
  dueOn?: string | null;
  source: "cash" | "card" | "other";
  notes: string;
}
export interface SaveBudgetDebtOutput {
  businessId: string;
  total: number;
  overdue: number;
  pending: {
    id: string;
    provider: string;
    description: string;
    amount: number;
    paid: number;
    outstanding: number;
    issuedOn: string;
    dueOn: string | null;
    daysUntilDue: number | null;
    tone: string;
    source: string;
    notes: string;
    settled: boolean;
  }[];
  settled: {
    id: string;
    provider: string;
    description: string;
    amount: number;
    paid: number;
    outstanding: number;
    issuedOn: string;
    dueOn: string | null;
    daysUntilDue: number | null;
    tone: string;
    source: string;
    notes: string;
    settled: boolean;
  }[];
}
export function saveBudgetDebt(input: SaveBudgetDebtInput): Promise<SaveBudgetDebtOutput> {
  return api.post<SaveBudgetDebtOutput>(`/api/public/budget-debts`, input);
}

export interface SaveBudgetFixedInput {
  id: string;
  name: string;
  amount: number;
  frequency: "daily" | "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly" | "one_time";
  source: "cash" | "card" | "other";
  categoryId?: string | null;
  nextDue?: string | null;
}
export interface SaveBudgetFixedOutput {
  businessId: string;
  confirmedAt: string;
  cash: number;
  card: number;
  total: number;
  deliveryPending: number;
  month: {
    income: number;
    fixedPlan: number;
    fixedPaid: number;
    variableSpent: number;
    spent: number;
    result: number;
    coverage: number;
  };
  spending: {
    id: string;
    name: string;
    nameEn: string;
    color: string;
    amount: number;
  }[];
  categories: {
    id: string;
    name: string;
    nameEn: string;
    kind: string;
  }[];
  fixed: {
    id: string;
    name: string;
    categoryId: string | null;
    amount: number;
    monthly: number;
    frequency: string;
    source: string;
    nextDue: string | null;
    daysUntilDue: number | null;
    tone: string;
    paid: boolean;
  }[];
}
export function saveBudgetFixed(input: SaveBudgetFixedInput): Promise<SaveBudgetFixedOutput> {
  return api.post<SaveBudgetFixedOutput>(`/api/public/budget-fixed`, input);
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
      canDiscount: boolean;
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

export interface SetDeliveryStatusInput {
  orderId: string;
  status: "ready" | "delivered";
  paymentId?: string;
}
export interface SetDeliveryStatusOutput {
  platforms: {
    id: string;
    name: string;
    commissionPct: number;
  }[];
  orders: {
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
        canDiscount: boolean;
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
    platformId: string | null;
    platformName: string;
    externalRef: string;
    deliveryStatus: string;
    commissionPct: number;
    commission: number;
    net: number;
    canAddItems: boolean;
    canMarkReady: boolean;
    canDeliver: boolean;
  }[];
}
export function setDeliveryStatus(input: SetDeliveryStatusInput): Promise<SetDeliveryStatusOutput> {
  return api.post<SetDeliveryStatusOutput>(`/api/public/delivery-status`, input);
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
  amount?: number;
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
      canDiscount: boolean;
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

export interface SetOrderItemDiscountInput {
  orderId: string;
  itemId: string;
  percent: number;
  amount: number;
}
export interface SetOrderItemDiscountOutput {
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
      canDiscount: boolean;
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
export function setOrderItemDiscount(input: SetOrderItemDiscountInput): Promise<SetOrderItemDiscountOutput> {
  return api.post<SetOrderItemDiscountOutput>(`/api/public/order-item-discount`, input);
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
      canDiscount: boolean;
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
      canDiscount: boolean;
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
  features: {
    wifi: boolean;
    kitchen: boolean;
    delivery: boolean;
  };
  canUseTill: boolean;
}
export function switchBusiness(input: SwitchBusinessInput): Promise<SwitchBusinessOutput> {
  return api.post<SwitchBusinessOutput>(`/api/public/session`, input);
}

export interface TransferBudgetBalanceInput {
  id: string;
  from: "cash" | "card";
  amount: number;
  note: string;
}
export interface TransferBudgetBalanceOutput {
  businessId: string;
  confirmedAt: string;
  cash: number;
  card: number;
  total: number;
  deliveryPending: number;
  month: {
    income: number;
    fixedPlan: number;
    fixedPaid: number;
    variableSpent: number;
    spent: number;
    result: number;
    coverage: number;
  };
  spending: {
    id: string;
    name: string;
    nameEn: string;
    color: string;
    amount: number;
  }[];
  categories: {
    id: string;
    name: string;
    nameEn: string;
    kind: string;
  }[];
  fixed: {
    id: string;
    name: string;
    categoryId: string | null;
    amount: number;
    monthly: number;
    frequency: string;
    source: string;
    nextDue: string | null;
    daysUntilDue: number | null;
    tone: string;
    paid: boolean;
  }[];
}
export function transferBudgetBalance(input: TransferBudgetBalanceInput): Promise<TransferBudgetBalanceOutput> {
  return api.post<TransferBudgetBalanceOutput>(`/api/public/budget-transfer`, input);
}
