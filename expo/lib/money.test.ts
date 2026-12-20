import { expect, test } from "bun:test";

import { money, parseAmount } from "./money";

test("formats pesos with thousands and optional cents", () => {
  expect(money(1240)).toBe("$1,240");
  expect(money(671.6)).toBe("$671.60");
  expect(money(0)).toBe("$0");
});

test("reads amounts typed with a comma or a dot", () => {
  expect(parseAmount("200,50")).toBe(200.5);
  expect(parseAmount(" 500 ")).toBe(500);
  expect(parseAmount("abc")).toBe(0);
});
