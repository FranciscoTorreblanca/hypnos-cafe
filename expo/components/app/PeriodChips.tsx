import { ScrollView } from "react-native";

import { t, type TextKey } from "@/lib/i18n";
import type { Period } from "@/lib/periods";
import { space } from "@/lib/theme";

import { Chip } from "./Chip";

const LABEL: Record<Period, TextKey> = { today: "today", yesterday: "yesterday", last7: "last7", last30: "last30", thisMonth: "thisMonth" };

/** The stretch of time a report covers; one row that scrolls sideways when it does not fit. */
export function PeriodChips({ options, value, onChange }: { options: Period[]; value: Period; onChange: (period: Period) => void }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      accessibilityLabel={t("period")}
      contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.stack }}
    >
      {options.map((option) => (
        <Chip key={option} label={t(LABEL[option])} selected={option === value} onPress={() => onChange(option)} />
      ))}
    </ScrollView>
  );
}
