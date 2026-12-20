// Pure rules behind the phone app's sales panel and order history. No database access here.

const round2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export const HISTORY_PAGE = 30;
/** The panel answers for any stretch up to 400 days; longer ones belong to the web reports. */
export const MAX_SUMMARY_DAYS = 400;

export function rangeProblem(startIso: string, endIso: string, maxDays: number): "order" | "too_long" | null {
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  if (!(end > start)) return "order";
  return end - start > maxDays * 86_400_000 ? "too_long" : null;
}

interface ReportJson {
  gross_sales?: unknown;
  net_revenue?: unknown;
  tips?: unknown;
  payment_count?: unknown;
  orders?: unknown;
  items_sold?: unknown;
  by_method?: { method?: string; n?: unknown; gross?: unknown; net?: unknown }[] | null;
  items?: { id?: string | null; name?: string | null; name_en?: string | null; qty?: unknown; revenue?: unknown }[] | null;
}

/** What an owner asks first: how much came in, how many tickets, by which method and from which products. */
export function salesSummary(report: ReportJson, topCount = 5) {
  const gross = round2(num(report.gross_sales));
  const payments = num(report.payment_count);
  return {
    grossSales: gross,
    netRevenue: round2(num(report.net_revenue)),
    tips: round2(num(report.tips)),
    payments,
    orders: num(report.orders),
    itemsSold: num(report.items_sold),
    // Per charge, so a split bill counts as the tickets it was charged in.
    averageTicket: payments > 0 ? round2(gross / payments) : 0,
    methods: (report.by_method ?? [])
      .map((m) => ({ method: String(m.method ?? ""), count: num(m.n), gross: round2(num(m.gross)), net: round2(num(m.net)) }))
      .sort((a, b) => b.gross - a.gross || a.method.localeCompare(b.method)),
    topItems: (report.items ?? [])
      .map((i) => ({
        id: String(i.id ?? ""),
        name: i.name ?? "—",
        nameEn: i.name_en || i.name || "—",
        quantity: num(i.qty),
        revenue: round2(num(i.revenue)),
      }))
      .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity || a.id.localeCompare(b.id))
      .slice(0, topCount),
  };
}

/** The next page starts after the rows received; a short page is the last one. */
export function nextOffset(offset: number, received: number, pageSize = HISTORY_PAGE): number | null {
  return received < pageSize ? null : offset + received;
}

export function paymentTotals(payments: { amount: number; tip: number }[]) {
  return { paid: round2(payments.reduce((s, p) => s + p.amount, 0)), tip: round2(payments.reduce((s, p) => s + p.tip, 0)) };
}
