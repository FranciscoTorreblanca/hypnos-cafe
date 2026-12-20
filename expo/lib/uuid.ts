import * as Crypto from "expo-crypto";

/** Ids the phone picks for new orders, lines and payments, so a retried request never repeats one. */
export const uuid = (): string => Crypto.randomUUID();
