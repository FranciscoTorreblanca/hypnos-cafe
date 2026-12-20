import { expect, test } from "bun:test";

import { maskPassword, shareText, wifiPayload } from "./wifi";

test("a protected network carries its password, with the characters the format reserves escaped", () => {
  expect(wifiPayload("Hypnos Cafe", "cafe;2026")).toBe("WIFI:T:WPA;S:Hypnos Cafe;P:cafe\\;2026;;");
});

test("a network without password is announced as open", () => {
  expect(wifiPayload("Hypnos", "")).toBe("WIFI:T:nopass;S:Hypnos;P:;;");
});

test("the hidden password never grows past twelve dots", () => {
  expect(maskPassword("abc")).toBe("•••");
  expect(maskPassword("a".repeat(40))).toHaveLength(12);
});

test("the shared text leaves the password line out of an open network", () => {
  expect(shareText("Hola", "Red", "Hypnos", "Contraseña", "")).toBe("Hola\nRed: Hypnos");
  expect(shareText("Hola", "Red", "Hypnos", "Contraseña", "x1")).toBe("Hola\nRed: Hypnos\nContraseña: x1");
});
