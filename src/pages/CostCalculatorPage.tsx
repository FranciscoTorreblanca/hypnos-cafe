import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/i18n/LanguageContext";
import { useIngredients, Ingredient } from "@/hooks/useIngredients";
import { useMenuItems } from "@/hooks/useMenuItems";
import { useMenuItemIngredients } from "@/hooks/useMenuItemIngredients";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Trash2, Pencil, ExternalLink, Calculator, Upload, Check } from "lucide-react";
import { MenuItemDialog } from "@/components/menu/MenuItemDialog";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { MenuItemFilters, emptyFilters, applyMenuItemFilters, MenuItemFilterState } from "@/components/menu/MenuItemFilters";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MenuItemCostTab, RecipeRow, computeRecipeCost } from "@/components/menu/MenuItemCostTab";
import { Checkbox } from "@/components/ui/checkbox";
import { fetchAllPages } from "@/lib/fetchAllPages";
import {
  calculateQuickCostMetrics,
  QuickCostIngredient,
  suggestPrice,
  sumQuickIngredientCosts,
} from "@/lib/quickCost";

/* ── Ingredient Form Dialog ──────────────────────────────── */
interface IngFormValues {
  name: string; unit: string; presentation_qty: string; presentation_cost: string;
  provider_link: string; notes: string;
}
const emptyIng: IngFormValues = { name: "", unit: "g", presentation_qty: "", presentation_cost: "", provider_link: "", notes: "" };

const IngredientFormDialog = ({
  open, onOpenChange, initial, onSave,
}: {
  open: boolean; onOpenChange: (v: boolean) => void;
  initial?: Ingredient | null | undefined;
  onSave: (v: Partial<Ingredient> & { name: string }) => void;
}) => {
  const getInitialForm = (): IngFormValues => {
    if (initial) return {
      name: initial.name, unit: initial.unit,
      presentation_qty: String(initial.presentation_qty),
      presentation_cost: String(initial.presentation_cost),
      provider_link: initial.provider_link, notes: initial.notes,
    };
    return emptyIng;
  };
  const [form, setForm] = useState<IngFormValues>(getInitialForm);
  const set = (k: keyof IngFormValues, v: string) => setForm((p) => ({ ...p, [k]: v }));

  // Reset on open change
  useEffect(() => {
    if (open) setForm(getInitialForm());
  }, [open, initial]);

  const unitCost = (() => {
    const qty = Number(form.presentation_qty);
    const cost = Number(form.presentation_cost);
    if (qty > 0 && cost > 0) return cost / qty;
    return null;
  })();

  const handleSave = () => {
    if (!form.name.trim()) return;
    onSave({
      ...(initial ? { id: initial.id } : {}),
      name: form.name.trim(), unit: form.unit,
      presentation_qty: Number(form.presentation_qty) || 1,
      presentation_cost: Number(form.presentation_cost) || 0,
      provider_link: form.provider_link, notes: form.notes,
    });
    onOpenChange(false);
    setForm(emptyIng);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{initial ? "Editar ingrediente" : "Agregar ingrediente"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Nombre</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label>Unidad</Label>
              <Input value={form.unit} onChange={(e) => set("unit", e.target.value)} placeholder="g, ml, pz" />
            </div>
            <div>
              <Label>Presentación ({form.unit || "u"})</Label>
              <Input type="number" step="any" value={form.presentation_qty} onChange={(e) => set("presentation_qty", e.target.value)} placeholder="500" />
            </div>
            <div>
              <Label>Costo presentación</Label>
              <Input type="number" step="0.01" value={form.presentation_cost} onChange={(e) => set("presentation_cost", e.target.value)} placeholder="$248" />
            </div>
          </div>
          {unitCost !== null && (
            <p className="text-sm text-muted-foreground bg-muted rounded-md px-3 py-2">
              Costo por {form.unit}: <span className="font-semibold text-foreground">${unitCost.toFixed(4)}</span>
            </p>
          )}
          <div>
            <Label>Link de compra (opcional)</Label>
            <Input value={form.provider_link} onChange={(e) => set("provider_link", e.target.value)} placeholder="https://..." />
          </div>
          <div>
            <Label>Notas / Proveedor (opcional)</Label>
            <Textarea rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Proveedor, ubicación, etc." />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={!form.name.trim()}>Guardar</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

/* ── Main Page ───────────────────────────────────────────── */
const CostCalculatorPage = () => {
  const { t } = useLanguage();
  const { isAdmin } = useAuth();
  const { data: ingredients = [], upsert, remove, removeMany, bulkImport } = useIngredients();
  const { data: menuItems = [], upsert: upsertMenuItem } = useMenuItems();
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const { toast } = useToast();

  // Quick, ad-hoc ingredient costing. These rows intentionally stay local.
  const [quickIngredients, setQuickIngredients] = useState<QuickCostIngredient[]>([
    { id: "quick-1", name: "", cost: "" },
  ]);
  const [simplePrice, setSimplePrice] = useState("");
  const quickTotal = useMemo(() => sumQuickIngredientCosts(quickIngredients), [quickIngredients]);
  const quickRealCost = quickTotal * 1.05;
  const quickSuggestedPrice = suggestPrice(quickTotal);
  const suggestedMetrics = useMemo(
    () => calculateQuickCostMetrics(quickSuggestedPrice, quickTotal),
    [quickSuggestedPrice, quickTotal],
  );
  const customMetrics = useMemo(
    () => calculateQuickCostMetrics(Number(simplePrice), quickTotal),
    [simplePrice, quickTotal],
  );

  const updateQuickIngredient = (id: string, patch: Partial<QuickCostIngredient>) => {
    setQuickIngredients((rows) => rows.map((row) => row.id === id ? { ...row, ...patch } : row));
  };
  const addQuickIngredient = () => {
    setQuickIngredients((rows) => [
      ...rows,
      { id: `quick-${Date.now()}-${rows.length}`, name: "", cost: "" },
    ]);
  };

  // Ingredient dialog
  const [ingDialogOpen, setIngDialogOpen] = useState(false);
  const [editingIng, setEditingIng] = useState<Ingredient | null>(null);
  const [selectedIngredientIds, setSelectedIngredientIds] = useState<Set<string>>(new Set());

  // Recipe builder
  const [selectedItemId, setSelectedItemId] = useState<string>("");
  const [newItemDialogOpen, setNewItemDialogOpen] = useState(false);
  const [recipeRows, setRecipeRows] = useState<RecipeRow[]>([]);
  const { data: existingRecipe = [], saveAll } = useMenuItemIngredients(selectedItemId || undefined);

  // Ingredient usage map across all recipes
  const { data: allRecipeRows = [] } = useQuery({
    queryKey: ["menu_item_ingredients", "all"],
    queryFn: async () => {
      const data = await fetchAllPages((from, to) => supabase
        .from("menu_item_ingredients")
        .select("id, ingredient_id, menu_item_id")
        .order("menu_item_id")
        .order("id")
        .range(from, to));
      return data as { ingredient_id: string | null; menu_item_id: string }[];
    },
  });
  const ingredientUsage = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const r of allRecipeRows) {
      if (!r.ingredient_id) continue;
      if (!map.has(r.ingredient_id)) map.set(r.ingredient_id, new Set());
      map.get(r.ingredient_id)!.add(r.menu_item_id);
    }
    return map;
  }, [allRecipeRows]);
  const itemNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const it of menuItems) m.set(it.id, it.name);
    return m;
  }, [menuItems]);
  const [showOnlyUnused, setShowOnlyUnused] = useState(false);
  const filteredIngredients = useMemo(() => {
    if (!showOnlyUnused) return ingredients;
    return ingredients.filter((i) => (ingredientUsage.get(i.id)?.size ?? 0) === 0);
  }, [ingredients, ingredientUsage, showOnlyUnused]);
  const unusedCount = useMemo(
    () => ingredients.filter((i) => (ingredientUsage.get(i.id)?.size ?? 0) === 0).length,
    [ingredients, ingredientUsage]
  );

  // Picker filters (for selecting which item to cost)
  const [pickerFilters, setPickerFilters] = useState<MenuItemFilterState>(emptyFilters);
  const filteredPickerItems = useMemo(
    () => applyMenuItemFilters(menuItems, pickerFilters, (m) => m.name),
    [menuItems, pickerFilters]
  );

  const handleSelectItem = (id: string) => {
    setSelectedItemId(id);
  };

  // Sync existing recipe into local state when data arrives
  useEffect(() => {
    if (selectedItemId && existingRecipe.length > 0) {
      setRecipeRows(existingRecipe.map((r) => ({
        ingredient_id: r.ingredient_id ?? "",
        source_menu_item_id: r.source_menu_item_id ?? "",
        quantity: String(r.quantity),
      })));
    } else if (selectedItemId) {
      setRecipeRows([]);
    }
  }, [existingRecipe, selectedItemId]);

  const recipeCost = useMemo(
    () => computeRecipeCost(recipeRows, ingredients, menuItems),
    [recipeRows, ingredients, menuItems]
  );

  const selectedItem = menuItems.find((i) => i.id === selectedItemId);
  const currentPrice = selectedItem?.price ?? 0;

  const handleSaveIngredient = (values: Partial<Ingredient> & { name: string }) => {
    upsert.mutate(values, {
      onSuccess: () => {
        toast({ title: "Ingrediente guardado" });
        setEditingIng(null);
      },
    });
  };

  const toggleIngredientSelection = (id: string, checked: boolean) => {
    setSelectedIngredientIds((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleVisibleIngredients = (checked: boolean) => {
    setSelectedIngredientIds((current) => {
      const next = new Set(current);
      for (const ingredient of filteredIngredients) {
        if (checked) next.add(ingredient.id);
        else next.delete(ingredient.id);
      }
      return next;
    });
  };

  const handleDeleteSelected = () => {
    const selected = ingredients.filter((ingredient) => selectedIngredientIds.has(ingredient.id));
    if (selected.length === 0) return;

    const used = selected.filter((ingredient) => (ingredientUsage.get(ingredient.id)?.size ?? 0) > 0);
    if (used.length > 0) {
      toast({
        title: "No se pueden eliminar ingredientes en uso",
        description: `${used.map((ingredient) => ingredient.name).join(", ")}. Retíralos primero de sus recetas.`,
        variant: "destructive",
      });
      return;
    }

    if (!confirm(`¿Eliminar ${selected.length} ${selected.length === 1 ? "ingrediente" : "ingredientes"}?`)) return;
    removeMany.mutate(selected.map((ingredient) => ingredient.id), {
      onSuccess: () => {
        toast({ title: `${selected.length} ${selected.length === 1 ? "ingrediente eliminado" : "ingredientes eliminados"}` });
        setSelectedIngredientIds(new Set());
      },
      onError: (error) => {
        toast({ title: "No se pudieron eliminar", description: error.message, variant: "destructive" });
      },
    });
  };

  const parseCsvCost = (val: string) => {
    if (!val) return 0;
    return Number(val.replace(/[$,"]/g, "")) || 0;
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      if (!text) return;
      const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) { toast({ title: "CSV vacío", variant: "destructive" }); return; }

      // Parse header
      const headers = (lines[0] ?? "").split(",").map((h) => h.trim().toLowerCase());
      const iName = headers.findIndex((h) => h.includes("ingrediente"));
      const iAlmacen = headers.findIndex((h) => h.includes("almacen"));
      const iUnit = headers.findIndex((h) => h.includes("unidad") || h === "unidad");
      const iCosto = headers.findIndex((h) => h === "costo");
      const iUrl = headers.findIndex((h) => h.includes("url"));

      if (iName < 0) { toast({ title: "Columna 'Ingredientes' no encontrada", variant: "destructive" }); return; }

      // Parse rows - handle commas inside quotes
      const parseRow = (line: string): string[] => {
        const result: string[] = [];
        let current = "";
        let inQuotes = false;
        for (const ch of line) {
          if (ch === '"') { inQuotes = !inQuotes; current += ch; }
          else if (ch === "," && !inQuotes) { result.push(current.trim()); current = ""; }
          else { current += ch; }
        }
        result.push(current.trim());
        return result;
      };

      const items: Array<Partial<Ingredient> & { name: string }> = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = parseRow(lines[i] ?? "");
        const name = cols[iName]?.trim();
        if (!name) continue;
        const presentation_qty = iAlmacen >= 0 ? (Number(cols[iAlmacen]) || 1) : 1;
        const unit = iUnit >= 0 ? (cols[iUnit] || "g") : "g";
        const presentation_cost = iCosto >= 0 ? parseCsvCost(cols[iCosto] ?? "") : 0;
        const provider_link = iUrl >= 0 ? (cols[iUrl] || "") : "";
        items.push({ name, unit, presentation_qty, presentation_cost, provider_link });
      }

      if (items.length === 0) { toast({ title: "No se encontraron ingredientes", variant: "destructive" }); return; }

      setImporting(true);
      setImportProgress(0);
      bulkImport.mutate(items, {
        onSuccess: () => {
          toast({ title: `${items.length} ingredientes importados` });
          setImporting(false);
          setImportProgress(100);
        },
        onError: (err: any) => {
          toast({ title: "Error al importar", description: err.message, variant: "destructive" });
          setImporting(false);
        },
      });
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleSaveRecipe = () => {
    if (!selectedItemId) return;
    const valid = recipeRows.filter((r) => (r.ingredient_id || r.source_menu_item_id) && Number(r.quantity) > 0);
    saveAll.mutate(
      {
        itemId: selectedItemId,
        ingredients: valid.map((r) => ({
          ingredient_id: r.ingredient_id || null,
          source_menu_item_id: r.source_menu_item_id || null,
          quantity: Number(r.quantity),
        })),
      },
      {
        onSuccess: () => {
          upsertMenuItem.mutate(
            { id: selectedItemId, name: selectedItem!.name, cost: Number(recipeCost.toFixed(2)) },
            { onSuccess: () => toast({ title: "Receta y costo guardados" }) }
          );
        },
      }
    );
  };

  const handleApplyPrice = (price: number) => {
    if (!selectedItemId || !selectedItem) return;
    upsertMenuItem.mutate(
      { id: selectedItemId, name: selectedItem.name, price },
      { onSuccess: () => toast({ title: `Precio actualizado a $${price}` }) }
    );
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t("nav.costCalculator")}</h1>

      <Tabs defaultValue="recipe">
        <TabsList>
          <TabsTrigger value="recipe"><Calculator className="h-4 w-4 mr-1" />Recetas y precios</TabsTrigger>
          <TabsTrigger value="ingredients">Ingredientes</TabsTrigger>
          <TabsTrigger value="simple">Cálculo rápido</TabsTrigger>
        </TabsList>

        {/* ── RECIPE BUILDER ─────────────────────────── */}
        <TabsContent value="recipe" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Costear platillo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label>Selecciona un platillo del menú</Label>
                  <Button variant="outline" size="sm" className="shrink-0" onClick={() => setNewItemDialogOpen(true)}>
                    <Plus className="h-3.5 w-3.5 mr-1" />Nuevo
                  </Button>
                </div>
                <MenuItemFilters value={pickerFilters} onChange={setPickerFilters} compact />
                <ScrollArea className="h-56 rounded-md border">
                  <div className="divide-y">
                    {filteredPickerItems.map((mi) => {
                      const isSelected = mi.id === selectedItemId;
                      return (
                        <button
                          key={mi.id}
                          type="button"
                          onClick={() => handleSelectItem(mi.id)}
                          className={cn(
                            "flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-muted/60 transition-colors",
                            isSelected && "bg-primary/10"
                          )}
                        >
                          <span className="flex items-center gap-2 truncate">
                            {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                            <span className="truncate">{mi.name}</span>
                          </span>
                          <span className="font-mono text-xs text-muted-foreground shrink-0">
                            ${Number(mi.price).toFixed(0)} · costo ${Number(mi.cost).toFixed(2)}
                          </span>
                        </button>
                      );
                    })}
                    {filteredPickerItems.length === 0 && (
                      <p className="text-center text-xs text-muted-foreground py-6">Sin resultados</p>
                    )}
                  </div>
                </ScrollArea>
              </div>
              <MenuItemDialog
                open={newItemDialogOpen}
                onOpenChange={setNewItemDialogOpen}
                item={null}
                onSave={(values) => {
                  upsertMenuItem.mutate(values, {
                    onSuccess: () => toast({ title: "Platillo creado" }),
                  });
                }}
              />

              {selectedItemId && (
                <div className="space-y-2 border-t pt-4">
                  <Label className="text-sm">
                    Ingredientes de la receta — {selectedItem?.name}
                  </Label>
                  <MenuItemCostTab
                    selectedItemId={selectedItemId}
                    rows={recipeRows}
                    onRowsChange={setRecipeRows}
                    currentPrice={currentPrice}
                    onSaveRecipe={handleSaveRecipe}
                    onApplyPrice={handleApplyPrice}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── INGREDIENTS ────────────────────────────── */}
        <TabsContent value="ingredients" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Ingredientes</CardTitle>
              {isAdmin && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={importing} onClick={() => document.getElementById("csv-import")?.click()}>
                    <Upload className="h-4 w-4 mr-1" />{importing ? "Importando..." : "Importar CSV"}
                  </Button>
                  <input id="csv-import" type="file" accept=".csv" className="hidden" onChange={handleImportCsv} />
                  <Button size="sm" onClick={() => { setEditingIng(null); setIngDialogOpen(true); }}>
                    <Plus className="h-4 w-4 mr-1" />Agregar
                  </Button>
                </div>
              )}
            </CardHeader>
            {importing && (
              <div className="px-6 pb-2">
                <Progress value={importProgress} className="h-2" />
                <p className="text-xs text-muted-foreground mt-1">Importando ingredientes...</p>
              </div>
            )}
            <CardContent>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm text-muted-foreground">
                    {ingredients.length} ingredientes · <span className={unusedCount > 0 ? "text-destructive font-medium" : ""}>{unusedCount} sin uso</span>
                  </p>
                  {isAdmin && selectedIngredientIds.size > 0 && (
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={removeMany.isPending}
                      onClick={handleDeleteSelected}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                      {removeMany.isPending ? "Eliminando..." : `Eliminar seleccionados (${selectedIngredientIds.size})`}
                    </Button>
                  )}
                </div>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <Switch checked={showOnlyUnused} onCheckedChange={setShowOnlyUnused} />
                  Solo sin uso
                </label>
              </div>
              <TooltipProvider delayDuration={150}>
                <Table>
                  <TableHeader>
                    <TableRow>
                      {isAdmin && (
                        <TableHead className="w-10">
                          <Checkbox
                            aria-label="Seleccionar todos los ingredientes visibles"
                            checked={filteredIngredients.length > 0 && filteredIngredients.every((ingredient) => selectedIngredientIds.has(ingredient.id))
                              ? true
                              : filteredIngredients.some((ingredient) => selectedIngredientIds.has(ingredient.id))
                                ? "indeterminate"
                                : false}
                            onCheckedChange={(checked) => toggleVisibleIngredients(checked === true)}
                          />
                        </TableHead>
                      )}
                      <TableHead>Nombre</TableHead>
                      <TableHead>Presentación</TableHead>
                      <TableHead>Costo/unidad</TableHead>
                      <TableHead>Uso en recetas</TableHead>
                      <TableHead>Proveedor</TableHead>
                      <TableHead className="w-20"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredIngredients.map((ing) => {
                      const usedIn = ingredientUsage.get(ing.id);
                      const usedCount = usedIn?.size ?? 0;
                      const usedNames = usedIn ? Array.from(usedIn).map((id) => itemNameById.get(id) ?? "—") : [];
                      return (
                        <TableRow key={ing.id} data-state={selectedIngredientIds.has(ing.id) ? "selected" : undefined}>
                          {isAdmin && (
                            <TableCell>
                              <Checkbox
                                aria-label={`Seleccionar ${ing.name}`}
                                checked={selectedIngredientIds.has(ing.id)}
                                onCheckedChange={(checked) => toggleIngredientSelection(ing.id, checked === true)}
                              />
                            </TableCell>
                          )}
                          <TableCell className="font-medium">{ing.name}</TableCell>
                          <TableCell className="text-sm">
                            {Number(ing.presentation_qty)} {ing.unit} — ${Number(ing.presentation_cost).toFixed(2)}
                          </TableCell>
                          <TableCell className="font-mono text-sm">${Number(ing.unit_cost).toFixed(4)}/{ing.unit}</TableCell>
                          <TableCell>
                            {usedCount === 0 ? (
                              <Badge variant="outline" className="text-muted-foreground">Sin uso</Badge>
                            ) : (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge variant="secondary" className="cursor-help">
                                    {usedCount} {usedCount === 1 ? "receta" : "recetas"}
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-xs">
                                  <ul className="text-xs space-y-0.5">
                                    {usedNames.map((n, i) => <li key={i}>• {n}</li>)}
                                  </ul>
                                </TooltipContent>
                              </Tooltip>
                            )}
                          </TableCell>
                          <TableCell className="text-sm">
                            <span className="text-muted-foreground">{ing.notes}</span>
                            {ing.provider_link && (
                              <a href={ing.provider_link} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex text-primary hover:underline">
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </TableCell>
                          <TableCell>
                            {isAdmin && (
                              <div className="flex gap-1">
                                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditingIng(ing); setIngDialogOpen(true); }}>
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                {usedCount > 0 ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span>
                                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive opacity-40" disabled>
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent>Usado en {usedCount} {usedCount === 1 ? "receta" : "recetas"}</TooltipContent>
                                  </Tooltip>
                                ) : (
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 text-destructive"
                                    onClick={() => {
                                      if (confirm(`¿Eliminar "${ing.name}"?`)) remove.mutate(ing.id);
                                    }}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {filteredIngredients.length === 0 && (
                      <TableRow><TableCell colSpan={isAdmin ? 7 : 6} className="text-center text-muted-foreground py-8">{t("common.noResults")}</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </TooltipProvider>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── QUICK AD-HOC COSTING ───────────────────── */}
        <TabsContent value="simple" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cálculo rápido por ingredientes</CardTitle>
              <p className="text-sm text-muted-foreground">
                Escribe ingredientes y costos libres, sin guardarlos en el catálogo ni asociarlos a una receta.
              </p>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <div className="grid grid-cols-[minmax(0,1fr)_110px_36px] gap-2 px-1 text-xs font-medium text-muted-foreground sm:grid-cols-[minmax(0,1fr)_160px_36px]">
                  <span>Ingrediente</span>
                  <span>Costo (MXN)</span>
                  <span />
                </div>
                {quickIngredients.map((ingredient, index) => (
                  <div
                    key={ingredient.id}
                    className="grid grid-cols-[minmax(0,1fr)_110px_36px] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_160px_36px]"
                  >
                    <Input
                      aria-label={`Nombre del ingrediente ${index + 1}`}
                      placeholder={`Ingrediente ${index + 1}`}
                      value={ingredient.name}
                      onChange={(event) => updateQuickIngredient(ingredient.id, { name: event.target.value })}
                    />
                    <Input
                      aria-label={`Costo del ingrediente ${index + 1}`}
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={ingredient.cost}
                      onChange={(event) => updateQuickIngredient(ingredient.id, { cost: event.target.value })}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-9 w-9 text-destructive"
                      aria-label={`Quitar ingrediente ${index + 1}`}
                      disabled={quickIngredients.length === 1}
                      onClick={() => setQuickIngredients((rows) => rows.filter((row) => row.id !== ingredient.id))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={addQuickIngredient}>
                  <Plus className="h-4 w-4 mr-1" />Agregar ingrediente
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-lg border bg-muted/40 p-4 text-center">
                <div>
                  <p className="text-xs text-muted-foreground">Costo total</p>
                  <p className="text-lg font-semibold">${quickTotal.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">+ 5% merma</p>
                  <p className="text-lg font-semibold">${quickRealCost.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Precio sugerido</p>
                  <p className="text-2xl font-bold text-primary">${quickSuggestedPrice}</p>
                  <p className="text-[10px] text-muted-foreground">×3 + 5% tarjeta</p>
                </div>
              </div>

              {quickTotal > 0 && suggestedMetrics && (
                <div className="space-y-4 border-t pt-4">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="quick-custom-price">Comparar con otro precio (opcional)</Label>
                      <Input
                        id="quick-custom-price"
                        className="w-44"
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        placeholder="Precio de venta"
                        value={simplePrice}
                        onChange={(event) => setSimplePrice(event.target.value)}
                      />
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={() => setSimplePrice(String(quickSuggestedPrice))}>
                      Usar precio sugerido
                    </Button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-lg border p-4 space-y-3">
                      <div>
                        <p className="text-sm text-muted-foreground">Con precio sugerido</p>
                        <p className="text-xl font-semibold">${quickSuggestedPrice.toFixed(2)}</p>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center text-sm">
                        <div><p className="text-xs text-muted-foreground">Ganancia</p><p className="font-semibold">${suggestedMetrics.profit.toFixed(2)}</p></div>
                        <div><p className="text-xs text-muted-foreground">Margen</p><p className="font-semibold text-primary">{suggestedMetrics.margin.toFixed(1)}%</p></div>
                        <div><p className="text-xs text-muted-foreground">Food cost</p><p className="font-semibold">{suggestedMetrics.foodCost.toFixed(1)}%</p></div>
                      </div>
                    </div>

                    {customMetrics && (
                      <div className="rounded-lg border p-4 space-y-3">
                        <div>
                          <p className="text-sm text-muted-foreground">Con tu precio</p>
                          <p className="text-xl font-semibold">${customMetrics.price.toFixed(2)}</p>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-center text-sm">
                          <div><p className="text-xs text-muted-foreground">Ganancia</p><p className={cn("font-semibold", customMetrics.profit < 0 && "text-destructive")}>${customMetrics.profit.toFixed(2)}</p></div>
                          <div><p className="text-xs text-muted-foreground">Margen</p><p className={cn("font-semibold", customMetrics.margin < 0 ? "text-destructive" : "text-primary")}>{customMetrics.margin.toFixed(1)}%</p></div>
                          <div><p className="text-xs text-muted-foreground">Food cost</p><p className="font-semibold">{customMetrics.foodCost.toFixed(1)}%</p></div>
                        </div>
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">La ganancia y el margen consideran el costo con merma. El precio sugerido además incluye la tarifa de tarjeta.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <IngredientFormDialog
        open={ingDialogOpen}
        onOpenChange={setIngDialogOpen}
        initial={editingIng}
        onSave={handleSaveIngredient}
      />

    </div>
  );
};

export default CostCalculatorPage;
