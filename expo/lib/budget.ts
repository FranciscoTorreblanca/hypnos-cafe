import { getBudget, listBudgetDebts, type GetBudgetOutput, type ListBudgetDebtsOutput, type ListBudgetExpensesOutput } from "@/lib/api.gen";

import { t, type TextKey } from "./i18n";
import { applyBusinessBudget } from "./budgetRules";
import { createResource } from "./resource";
import { currentBusinessId, onSessionReset } from "./session";

export { adjustmentPreview, asSource, barShare, costMoney, coverageShare, fromIsoDay, isoDay, paidOnDay, signedMoney, type Source } from "./budgetRules";

export type Budget = GetBudgetOutput;
export type FixedExpense = Budget["fixed"][number];
export type BudgetExpense = ListBudgetExpensesOutput["expenses"][number];

/** The business's balances and month, shared by the Budget screen and its forms. */
export const budgetStore = createResource(getBudget);

export type Debts = ListBudgetDebtsOutput;
export type Debt = Debts["pending"][number];

/** What the business owes its suppliers, shared by the Debts screen and its forms. */
export const debtsStore = createResource(listBudgetDebts);

onSessionReset(() => {
  budgetStore.reset();
  debtsStore.reset();
});

/** Late answers after switching business never put another business's debts on screen. */
export function applyDebts(debts: Debts): boolean {
  return applyBusinessBudget(debts, currentBusinessId(), (value) => debtsStore.mutate(() => value));
}

export function applyBudget(budget: Budget): boolean {
  return applyBusinessBudget(budget, currentBusinessId(), (value) => budgetStore.mutate(() => value));
}

const FREQUENCY: Record<string, TextKey> = {
  daily: "freq_daily",
  weekly: "freq_weekly",
  biweekly: "freq_biweekly",
  monthly: "freq_monthly",
  quarterly: "freq_quarterly",
  yearly: "freq_yearly",
  one_time: "freq_one_time",
};

export function frequencyText(frequency: string): string {
  const key = FREQUENCY[frequency];
  return key ? t(key) : "";
}

const SOURCE: Record<string, TextKey> = { cash: "cash", card: "card", other: "srcOther" };

export function sourceText(source: string): string {
  return t(SOURCE[source] ?? "srcOther");
}

/** When a fixed expense is due, in the words people use for it. */
export function dueText(days: number | null): string {
  if (days === null) return t("noDueDate");
  if (days === 0) return t("dueToday");
  if (days === 1) return t("dueTomorrow");
  if (days > 1) return t("dueIn", { n: days });
  if (days === -1) return t("overdueYesterday");
  return t("overdueBy", { n: -days });
}
