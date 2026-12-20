import { ApiError } from "@/lib/api.gen";
import { BackendUnavailableError } from "@/lib/lovable-api";

import { t } from "./i18n";

/** What went wrong, in the person's words; never a status code or a server message. */
export function errorText(error: unknown): string {
  if (error instanceof BackendUnavailableError) return t("errPreview");
  if (error instanceof ApiError) {
    const detail = error.body && typeof error.body === "object" ? String((error.body as { error?: unknown }).error ?? "") : "";
    if (error.status === 403) return t("errForbidden");
    if (detail === "Order is already paid") return t("errPaid");
    if (detail === "Table already has an open order") return t("errTableOpen");
    if (detail === "Menu item unavailable") return t("errUnavailable");
    if (detail === "Till is already open") return t("errTillOpen");
    if (error.status === 409 || error.status === 404 || error.status === 400) return t("errChanged");
  }
  return t("errNetwork");
}
