import { useEffect, useState } from "react";

import { t } from "@/lib/i18n";

import { ActionButton } from "./ActionButton";

/** Deleting cannot be undone, so it takes two taps: the first one asks, the second one deletes. */
export function DeleteButton({ label, busy, onDelete }: { label: string; busy?: boolean; onDelete: () => void }) {
  const [armed, setArmed] = useState(false);

  // Left alone, the question goes away, so a later stray tap never deletes.
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <ActionButton
      label={armed ? t("tapAgainToDelete") : label}
      variant={armed ? "destructive" : "quiet"}
      busy={Boolean(busy)}
      onPress={() => {
        if (armed) onDelete();
        else setArmed(true);
      }}
    />
  );
}
