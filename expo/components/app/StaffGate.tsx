import type { ReactNode } from "react";

import { t } from "@/lib/i18n";
import { loadSession, signOut, useAppSession } from "@/lib/session";

import { ActionButton } from "./ActionButton";
import { Notice } from "./Notice";

/** True when this person can work in the active business right now. */
export function useCanWork(): boolean {
  const state = useAppSession();
  if (state.status !== "ready") return false;
  const { session } = state;
  return Boolean(session.isStaff && session.currentBusinessId && !session.attendanceRequired);
}

/** The working screens, or what stands in the way of them and what to do about it. */
export function StaffGate({ children }: { children: ReactNode }) {
  const state = useAppSession();
  const usable = useCanWork();
  if (state.status !== "ready") return null;
  if (usable) return <>{children}</>;
  const { session } = state;
  const attendance = session.isStaff && session.currentBusinessId && session.attendanceRequired;
  return (
    <Notice title={attendance ? t("attendanceTitle") : t("notStaffTitle")} body={attendance ? t("attendanceBody") : t("notStaffBody")}>
      <ActionButton label={t("retry")} onPress={() => void loadSession()} />
      <ActionButton label={t("signOut")} variant="quiet" onPress={() => void signOut()} />
    </Notice>
  );
}
