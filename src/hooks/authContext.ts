import { createContext } from "react";
import type { User, Session } from "@supabase/supabase-js";

export type AppRole = "admin" | "waiter" | "billing" | "kitchen" | "loyalty_member" | "super_admin";

export type FeatureKey =
  | "tickets" | "calendar" | "loyalty" | "kitchen" | "cost_calculator"
  | "stock" | "budget" | "analytics" | "push_notifications"
  | "mercado_pago" | "menu_generator" | "wifi" | "time_attendance" | "cash_closing"
  | "delivery";

export interface BusinessSummary {
  id: string;
  name: string;
  slug: string;
}

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  roles: AppRole[];
  hasRole: (role: AppRole) => boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isBusinessAdmin: boolean;
  currentBusinessRoles: string[];
  isLoyaltyMember: boolean;
  loyaltyMemberCode: string | null;
  businesses: BusinessSummary[];
  currentBusinessId: string | null;
  currentBusiness: BusinessSummary | null;
  features: Record<FeatureKey, boolean>;
  hasFeature: (key: FeatureKey) => boolean;
  switchBusiness: (id: string) => Promise<void>;
  refreshBusiness: () => Promise<void>;
  signOut: () => Promise<void>;
}

// Keep context identity stable when providers or hooks refresh during development.
export const AuthContext = createContext<AuthContextType | undefined>(undefined);
