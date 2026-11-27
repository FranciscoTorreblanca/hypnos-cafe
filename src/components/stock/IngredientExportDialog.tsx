import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { buildUsageReport } from "@/lib/ingredientUsage";
import { Ingredient } from "@/hooks/useIngredients";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Download, Loader2 } from "lucide-react";

const day = (d: Date) => d.toISOString().slice(0, 10);

export const IngredientExportDialog = ({ ingredients, es }: { ingredients: Ingredient[]; es: boolean }) => {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(day(new Date(Date.now() - 30 * 864e5)));
  const [to, setTo] = useState(day(new Date()));
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const businessId = (ingredients[0] as any)?.business_id;
      if (!businessId) throw new Error(es ? "Sin insumos" : "No ingredients");
      const start = new Date(`${from}T00:00:00`).toISOString();
      const end = new Date(`${to}T23:59:59.999`).toISOString();
      const [recipes, sold, movements] = await Promise.all([
        fetchAllPages<any>((a, b) => supabase.from("menu_item_ingredients")
          .select("menu_item_id, ingredient_id, source_menu_item_id, quantity").eq("business_id", businessId).order("id").range(a, b)),
        fetchAllPages<any>((a, b) => supabase.from("order_items")
          .select("menu_item_id, quantity, orders!inner(status)").eq("business_id", businessId)
          .neq("orders.status", "cancelled").gte("created_at", start).lte("created_at", end).order("id").range(a, b)),
        fetchAllPages<any>((a, b) => supabase.from("ingredient_stock_movements" as any)
          .select("ingredient_id, delta, kind").eq("business_id", businessId)
          .gte("created_at", start).lte("created_at", end).order("id").range(a, b) as any),
      ]);
      const rows = buildUsageReport(ingredients as any, recipes, sold, movements);
      const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const n = (v: number) => (Math.round(v * 100) / 100).toFixed(2);
      const headers = es
        ? ["Prioridad", "Insumo", "Unidad", "Recetas que lo usan", "Productos vendidos", "Entradas (reabasto)", "Salidas (recetas + 5% merma)", "Ajustes", "Existencia actual", "Costo de salidas", "% del consumo"]
        : ["Priority", "Ingredient", "Unit", "Recipes using it", "Products sold", "Entries (restock)", "Exits (recipes + 5% waste)", "Adjustments", "Current stock", "Exit cost", "% of usage"];
      const csv = [
        esc(`${es ? "Periodo" : "Period"}: ${from} → ${to}`),
        headers.map(esc).join(","),
        ...rows.map((r) => [r.rank, r.name, r.unit, r.recipes, r.unitsSold, n(r.entries), n(r.exits), n(r.adjustments),
          r.stock === null ? (es ? "Sin control" : "Not tracked") : n(r.stock), n(r.exitCost), n(r.sharePct)].map(esc).join(",")),
      ].join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
      a.download = `insumos_entradas_salidas_${from}_${to}.csv`;
      a.click();
      setOpen(false);
    } catch (e: any) {
      toast({ title: "Error", description: e?.message ?? String(e), variant: "destructive" });
    } finally { setBusy(false); }
  };

  const runCatalog = async () => {
    setBusy(true);
    try {
      const businessId = (ingredients[0] as any)?.business_id;
      if (!businessId) throw new Error(es ? "Sin insumos" : "No ingredients");
      const [recipes, items] = await Promise.all([
        fetchAllPages<any>((a, b) => supabase.from("menu_item_ingredients")
          .select("menu_item_id, ingredient_id, quantity").eq("business_id", businessId).not("ingredient_id", "is", null).order("id").range(a, b)),
        fetchAllPages<any>((a, b) => supabase.from("menu_items").select("id, name").eq("business_id", businessId).order("id").range(a, b)),
      ]);
      const itemName = new Map(items.map((i: any) => [i.id, i.name]));
      const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const n = (v: any) => (Math.round(Number(v || 0) * 100) / 100).toFixed(2);
      const headers = es
        ? ["Insumo", "Unidad", "Existencia", "Presentación", "Costo presentación", "Costo por unidad", "Proveedor", "Notas", "Receta (producto)", "Cantidad en receta", "Costo en receta"]
        : ["Ingredient", "Unit", "Stock", "Pack size", "Pack cost", "Unit cost", "Provider", "Notes", "Recipe (product)", "Qty in recipe", "Recipe cost"];
      const lines: string[] = [];
      for (const i of [...ingredients].sort((a, b) => a.name.localeCompare(b.name))) {
        const base = [i.name, i.unit, (i as any).stock_qty === null ? (es ? "Sin control" : "Not tracked") : n((i as any).stock_qty),
          n(i.presentation_qty), n(i.presentation_cost), n(i.unit_cost), i.provider_link, i.notes];
        const uses = recipes.filter((r: any) => r.ingredient_id === i.id)
          .sort((a: any, b: any) => String(itemName.get(a.menu_item_id) ?? "").localeCompare(String(itemName.get(b.menu_item_id) ?? "")));
        if (!uses.length) lines.push([...base, es ? "(sin recetas)" : "(no recipes)", "", ""].map(esc).join(","));
        for (const r of uses) lines.push([...base, itemName.get(r.menu_item_id) ?? "—", n(r.quantity), n(Number(r.quantity) * Number(i.unit_cost || 0))].map(esc).join(","));
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["\uFEFF" + [headers.map(esc).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8;" }));
      a.download = `insumos_recetas_${day(new Date())}.csv`;
      a.click();
      setOpen(false);
    } catch (e: any) {
      toast({ title: "Error", description: e?.message ?? String(e), variant: "destructive" });
    } finally { setBusy(false); }
  };

  return (
    <>
      <Button variant="outline" size="sm" className="gap-1 h-9" onClick={() => setOpen(true)}>
        <Download className="h-4 w-4" />{es ? "Exportar" : "Export"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{es ? "Exportar insumos" : "Export ingredients"}</DialogTitle></DialogHeader>
          <div className="space-y-2 rounded-md border p-3">
            <p className="text-sm font-medium">{es ? "Insumos y recetas" : "Ingredients & recipes"}</p>
            <p className="text-xs text-muted-foreground">
              {es ? "Lo que tenemos (existencia, presentación, costo, proveedor) y en qué receta se usa cada insumo y cuánto."
                  : "What we have (stock, pack, cost, provider) and which recipe uses each ingredient and how much."}
            </p>
            <Button variant="secondary" onClick={runCatalog} disabled={busy} className="gap-1 w-full">
              <Download className="h-4 w-4" />{es ? "Descargar insumos y recetas" : "Download ingredients & recipes"}
            </Button>
          </div>
          <p className="text-sm font-medium pt-2">{es ? "Entradas y salidas por periodo" : "Entries & exits by period"}</p>
          <p className="text-xs text-muted-foreground">
            {es ? "Calcula cuánto de cada insumo salió por las recetas vendidas (+5% merma) y cuánto entró por reabastos, ordenado por costo para priorizar."
                : "Computes how much of each ingredient left through sold recipes (+5% waste) and how much came in from restocks, ranked by cost to prioritize."}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label>{es ? "Desde" : "From"}</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div className="space-y-1"><Label>{es ? "Hasta" : "To"}</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button onClick={run} disabled={busy || !from || !to || from > to} className="gap-1">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{es ? "Descargar entradas y salidas" : "Download entries & exits"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
