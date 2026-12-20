// What a phone's camera reads from the WiFi code. No react-native here, so it runs under `bun test`.

const escape = (value: string) => value.replace(/([\\;,:"])/g, "\\$1");

/** The text of a WiFi QR code; a network without a password is announced as open. */
export function wifiPayload(ssid: string, password: string): string {
  return `WIFI:T:${password ? "WPA" : "nopass"};S:${escape(ssid)};P:${escape(password)};;`;
}

/** The password as dots, never longer than a line. */
export function maskPassword(password: string): string {
  return "•".repeat(Math.min(password.length, 12));
}

export function shareText(intro: string, networkLabel: string, ssid: string, passwordLabel: string, password: string): string {
  return [intro, `${networkLabel}: ${ssid}`, password ? `${passwordLabel}: ${password}` : ""].filter(Boolean).join("\n");
}
