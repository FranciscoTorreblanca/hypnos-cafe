import { APP_VERSION } from "@/version";
import { Grid3X3, ChefHat, Menu, CalendarDays, Ticket, Wifi , LineChart} from "lucide-react";
import { useNavigate, useLocation } from "@/lib/router-compat";
import { useLanguage } from "@/i18n/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from "@/components/ui/sheet";
import {
  LayoutDashboard,
  UtensilsCrossed,
  Calculator,
  FileText,
  Receipt,
  Users,
  Settings,
  LogOut,
  BarChart3,
  Heart,
  ScanLine,
  History,
  Package,
  Activity,
  Wallet,
  Fingerprint,
  Clock,
  CalendarClock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanguageToggle } from "@/components/LanguageToggle";
import { BusinessSwitcher } from "@/components/BusinessSwitcher";

export const BottomNav = () => {
  const { t } = useLanguage();
  const { isAdmin, hasRole, hasFeature, currentBusiness, user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);

  const showTables = isAdmin || hasRole("waiter") || hasRole("kitchen");
  const showWifi = !!user && hasFeature("wifi");

  const moreItems = [
    { key: "nav.dashboard" as const, icon: LayoutDashboard, path: "/dashboard", roles: ["admin"], feature: null },
    { key: "nav.tables" as const, icon: Grid3X3, path: "/tables", roles: ["admin", "waiter", "kitchen"], feature: null },
    { key: "nav.menu" as const, icon: UtensilsCrossed, path: "/menu", roles: ["admin"], feature: null },
    { key: "nav.costCalculator" as const, icon: Calculator, path: "/cost-calculator", roles: ["admin"], feature: "cost_calculator" as const },
    { key: "nav.menuGenerator" as const, icon: FileText, path: "/menu-generator", roles: ["admin"], feature: "menu_generator" as const },
    { key: "nav.kitchen" as const, icon: ChefHat, path: "/kitchen", roles: ["admin", "waiter", "kitchen"], feature: "kitchen" as const },
    { key: "nav.wifi" as const, icon: Wifi, path: "/wifi", roles: [], feature: "wifi" as const },
    { key: "nav.billing" as const, icon: Receipt, path: "/billing", roles: ["admin", "billing"], feature: null },
    { key: "nav.tickets" as const, icon: Ticket, path: "/tickets", roles: ["admin", "billing", "waiter"], feature: "tickets" as const },
    { key: "nav.performance" as const, icon: BarChart3, path: "/performance", roles: ["admin"], feature: null },
    { key: "nav.itemHistory" as const, icon: LineChart, path: "/item-history", roles: ["admin"], feature: null },
    { key: "nav.analytics" as const, icon: Activity, path: "/analytics", roles: ["admin"], feature: "analytics" as const },
    { key: "nav.budget" as const, icon: Wallet, path: "/budget", roles: ["admin"], feature: "budget" as const },
    { key: "nav.orderHistory" as const, icon: History, path: "/order-history", roles: ["admin"], feature: null },
    { key: "nav.stock" as const, icon: Package, path: "/stock", roles: ["admin"], feature: "stock" as const },
    { key: "nav.calendar" as const, icon: CalendarDays, path: "/calendar", roles: ["admin", "waiter", "billing"], feature: "calendar" as const },
    { key: "nav.schedule" as const, icon: CalendarClock, path: "/schedule", roles: ["admin", "waiter", "billing", "kitchen"], feature: null },
    { key: "loyalty.admin" as const, icon: Heart, path: "/loyalty-admin", roles: ["admin"], feature: "loyalty" as const },
    { key: "loyalty.scan" as const, icon: ScanLine, path: "/loyalty-scan", roles: ["admin", "waiter"], feature: "loyalty" as const },
    { key: "nav.checkIn" as const, icon: Fingerprint, path: "/check-in", roles: ["admin", "waiter", "billing", "kitchen"], feature: "time_attendance" as const },
    { key: "nav.timeClock" as const, icon: Clock, path: "/time-clock", roles: ["admin"], feature: "time_attendance" as const },
    { key: "nav.users" as const, icon: Users, path: "/users", roles: ["admin"], feature: null },
    { key: "nav.settings" as const, icon: Settings, path: "/settings", roles: ["admin"], feature: null },
  ];

  const visibleMore = moreItems.filter(
    (item) =>
      (item.roles.length === 0 || isAdmin || item.roles.some((r) => hasRole(r as any))) &&
      (!item.feature || hasFeature(item.feature))
  );

  const isActive = (path: string) => location.pathname === path;

  return (
    <>
      <nav className="fixed bottom-0 inset-x-0 z-50 flex items-center justify-around border-t border-border bg-background/95 backdrop-blur h-16 pb-[env(safe-area-inset-bottom)]">
        {showTables && (
          <button
            onClick={() => navigate("/tables")}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 text-xs transition-colors ${
              isActive("/tables") ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <Grid3X3 className="h-5 w-5" />
            <span>{t("nav.tables")}</span>
          </button>
        )}
        {isAdmin && (
          <button
            onClick={() => navigate("/dashboard")}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 text-xs transition-colors ${
              isActive("/dashboard") ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <LayoutDashboard className="h-5 w-5" />
            <span>{t("nav.dashboard")}</span>
          </button>
        )}
        {showWifi && (
          <button
            onClick={() => navigate("/wifi")}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 text-xs transition-colors ${
              isActive("/wifi") ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <Wifi className="h-5 w-5" />
            <span>{t("nav.wifi")}</span>
          </button>
        )}
        {visibleMore.length > 0 && (
          <button
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 text-xs transition-colors ${
              moreOpen ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <Menu className="h-5 w-5" />
            <span>{t("common.more")}</span>
          </button>
        )}
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-[env(safe-area-inset-bottom)] max-h-[70dvh] flex flex-col">
          <SheetHeader className="pb-2 shrink-0">
            <SheetTitle className="text-base">{currentBusiness?.name ?? t("common.more")}</SheetTitle>
            <div className="pt-2"><BusinessSwitcher /></div>
          </SheetHeader>
          <div className="grid gap-1 py-2 overflow-y-auto min-h-0">
            {visibleMore.map((item) => (
              <SheetClose asChild key={item.path}>
                <Button
                  variant={isActive(item.path) ? "secondary" : "ghost"}
                  className="w-full justify-start gap-3 h-11"
                  onClick={() => navigate(item.path)}
                >
                  <item.icon className="h-4 w-4" />
                  {t(item.key)}
                </Button>
              </SheetClose>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-border pt-3 mt-2">
            <div className="flex flex-col">
              <span className="text-xs text-muted-foreground truncate max-w-[160px]">
                {user?.email}
              </span>
              <span className="text-[10px] text-muted-foreground">v{APP_VERSION}</span>
            </div>
            <div className="flex items-center gap-2">
              <LanguageToggle />
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={signOut}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};
