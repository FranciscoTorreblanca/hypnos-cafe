import { expect, test } from "bun:test";

import { clockText, paceOf, splitAmounts } from "./kitchen";

test("a dish warns near its limit and is late past it", () => {
  expect(paceOf(30, 300, 60)).toBe("on_time");
  expect(paceOf(250, 300, 60)).toBe("near_limit");
  expect(paceOf(301, 300, 60)).toBe("late");
  expect(paceOf(999, null)).toBe("untimed");
});

test("waits read as clocks", () => {
  expect(clockText(247)).toBe("4:07");
  expect(clockText(3735)).toBe("1:02:15");
});

test("a two-method payment adds up to the check", () => {
  expect(splitAmounts(180, 100)).toEqual({ first: 100, second: 80 });
  expect(splitAmounts(180, 180)).toBeNull();
  expect(splitAmounts(180, 0)).toBeNull();
});
