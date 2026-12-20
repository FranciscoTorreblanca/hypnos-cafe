import { useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";
import { ApiError, getSession, getWebLinks, switchBusiness as switchBusinessOnServer, type GetSessionOutput } from "@/lib/api.gen";

export type AppSession = GetSessionOutput;
export type SessionState =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "error" }
  | { status: "ready"; session: AppSession };

let state: SessionState = { status: "loading" };
const listeners = new Set<() => void>();
const resetters = new Set<() => void>();
let started = false;
let currentUser: string | null = null;

function emit(next: SessionState) {
  state = next;
  for (const notify of listeners) notify();
}

/** Data kept per business registers here, to be dropped when the person or the business changes. */
export function onSessionReset(reset: () => void) {
  resetters.add(reset);
}

function resetData() {
  for (const reset of resetters) reset();
}

/** A server published before sections were per business answers without them: keep what that version showed. */
function complete(session: AppSession): AppSession {
  const partial = session as Partial<AppSession>;
  return { ...session, features: { wifi: false, kitchen: true, delivery: false, ...partial.features }, canUseTill: partial.canUseTill ?? true };
}

export async function loadSession(): Promise<void> {
  try {
    emit({ status: "ready", session: complete(await getSession()) });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await supabase.auth.signOut();
      return;
    }
    emit({ status: "error" });
  }
}

function start() {
  if (started) return;
  started = true;
  supabase.auth.onAuthStateChange((_event, session) => {
    const user = session?.user.id ?? null;
    if (!user) {
      currentUser = null;
      resetData();
      emit({ status: "signedOut" });
      return;
    }
    // A refreshed token for the same person changes nothing on screen.
    if (user === currentUser) return;
    currentUser = user;
    resetData();
    // Outside the auth callback: asking for the token inside it would wait on itself.
    setTimeout(() => void loadSession(), 0);
  });
}

export function useAppSession(): SessionState {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      start();
      return () => {
        listeners.delete(notify);
      };
    },
    () => state,
    () => state,
  );
}

/** The active business at the moment a response arrives, not when its request started. */
export function currentBusinessId(): string | null {
  return state.status === "ready" ? state.session.currentBusinessId : null;
}

export async function switchBusiness(businessId: string): Promise<void> {
  const session = await switchBusinessOnServer({ businessId });
  resetData();
  emit({ status: "ready", session: complete(session) });
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}

/** Emails a link that opens the web app's page for choosing a new password. */
export async function requestPasswordReset(email: string): Promise<void> {
  const links = await getWebLinks();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: links.resetPassword });
  if (error) throw error;
}
