import { z } from "zod/v4";

// Shapes the phone app reads for Budget. Installed builds depend on them: add fields, never rename or remove.

export const BudgetSchema = z.object({
  businessId: z.string(),
  confirmedAt: z.string(),
  cash: z.number(),
  card: z.number(),
  total: z.number(),
  // Delivery sales not paid out yet; never part of `card` or `total`.
  deliveryPending: z.number(),
  month: z.object({
    income: z.number(),
    fixedPlan: z.number(),
    fixedPaid: z.number(),
    variableSpent: z.number(),
    spent: z.number(),
    result: z.number(),
    // Income divided by fixed plan plus variable spend; 0 when there are no costs yet.
    coverage: z.number(),
  }),
  // This month's spend per category, largest first.
  spending: z.array(z.object({ id: z.string(), name: z.string(), nameEn: z.string(), color: z.string(), amount: z.number() })),
  // Categories an expense can be filed under.
  categories: z.array(z.object({ id: z.string(), name: z.string(), nameEn: z.string(), kind: z.string() })),
  // Active fixed expenses, the ones still owed first.
  fixed: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      categoryId: z.string().nullable(),
      amount: z.number(),
      monthly: z.number(),
      // daily, weekly, biweekly, monthly, quarterly, yearly or one_time; kept open for new ones.
      frequency: z.string(),
      // cash, card or other.
      source: z.string(),
      nextDue: z.string().nullable(),
      daysUntilDue: z.number().nullable(),
      // none, overdue, soon, upcoming or ok.
      tone: z.string(),
      paid: z.boolean(),
    }),
  ),
});

export const BudgetExpenseSchema = z.object({
  id: z.string(),
  amount: z.number(),
  source: z.string(),
  note: z.string(),
  paidAt: z.string(),
  categoryName: z.string(),
  categoryNameEn: z.string(),
  fixed: z.boolean(),
});

export const BudgetDebtSchema = z.object({
  id: z.string(),
  provider: z.string(),
  description: z.string(),
  amount: z.number(),
  paid: z.number(),
  // What is still owed; 0 once settled.
  outstanding: z.number(),
  // Calendar days, YYYY-MM-DD.
  issuedOn: z.string(),
  dueOn: z.string().nullable(),
  daysUntilDue: z.number().nullable(),
  // settled, overdue, soon or pending; kept open for new ones.
  tone: z.string(),
  // cash, card or other.
  source: z.string(),
  notes: z.string(),
  settled: z.boolean(),
});

export const BudgetDebtsSchema = z.object({
  businessId: z.string(),
  // Owed in all, and the part of it already past its due date; both cover every pending debt.
  total: z.number(),
  overdue: z.number(),
  // Every pending debt, the most urgent first.
  pending: z.array(BudgetDebtSchema),
  // The most recently settled ones.
  settled: z.array(BudgetDebtSchema),
});
