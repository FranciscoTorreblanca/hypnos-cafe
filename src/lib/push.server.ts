import type { supabaseAdmin } from "@/integrations/supabase/client.server";

type Admin = typeof supabaseAdmin;

interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  tag?: string;
  data?: Record<string, unknown>;
}

// ── Base64url helpers ──
function b64urlDecode(str: string): Uint8Array {
  const pad = "=".repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function b64urlEncode(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function concat(...bufs: Uint8Array[]): Uint8Array {
  const len = bufs.reduce((s, b) => s + b.length, 0);
  const out = new Uint8Array(len);
  let off = 0;
  for (const b of bufs) { out.set(b, off); off += b.length; }
  return out;
}

async function hmacSha256(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}
async function hkdfExtract(salt: Uint8Array, ikm: Uint8Array) { return hmacSha256(salt, ikm); }
async function hkdfExpand(prk: Uint8Array, info: Uint8Array, len: number) {
  const result = await hmacSha256(prk, concat(info, new Uint8Array([1])));
  return result.slice(0, len);
}

async function createVapidJwt(
  audience: string, subject: string, pubKeyB64: string, privKeyB64: string,
): Promise<string> {
  const rawPriv = b64urlDecode(privKeyB64);
  const rawPub = b64urlDecode(pubKeyB64);
  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", d: b64urlEncode(rawPriv), x: b64urlEncode(rawPub.slice(1, 33)), y: b64urlEncode(rawPub.slice(33, 65)) },
    { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"],
  );
  const now = Math.floor(Date.now() / 1000);
  const hdr = b64urlEncode(new TextEncoder().encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const pay = b64urlEncode(new TextEncoder().encode(JSON.stringify({ aud: audience, exp: now + 43200, sub: subject })));
  const unsigned = `${hdr}.${pay}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(unsigned)));
  return `${unsigned}.${b64urlEncode(sig)}`;
}

async function encryptPayload(p256dhB64: string, authB64: string, payload: Uint8Array): Promise<Uint8Array> {
  const clientPub = b64urlDecode(p256dhB64);
  const clientAuth = b64urlDecode(authB64);
  const serverKP = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const clientKey = await crypto.subtle.importKey("raw", clientPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const sharedSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: clientKey }, serverKP.privateKey, 256));
  const serverPub = new Uint8Array(await crypto.subtle.exportKey("raw", serverKP.publicKey));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const ikmPrk = await hkdfExtract(clientAuth, sharedSecret);
  const ikmInfo = concat(new TextEncoder().encode("WebPush: info\0"), clientPub, serverPub);
  const ikm = await hkdfExpand(ikmPrk, ikmInfo, 32);
  const prk = await hkdfExtract(salt, ikm);
  const cek = await hkdfExpand(prk, new TextEncoder().encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdfExpand(prk, new TextEncoder().encode("Content-Encoding: nonce\0"), 12);
  const aesKey = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const padded = concat(payload, new Uint8Array([2]));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, padded));
  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([serverPub.length]), serverPub, ciphertext);
}

async function sendWebPush(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload, vapidPub: string, vapidPriv: string,
) {
  const body = await encryptPayload(sub.p256dh, sub.auth, new TextEncoder().encode(JSON.stringify(payload)));
  const url = new URL(sub.endpoint);
  const aud = `${url.protocol}//${url.host}`;
  const jwt = await createVapidJwt(aud, "mailto:admin@hypnos.cafe", vapidPub, vapidPriv);
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Encoding": "aes128gcm",
      TTL: "86400",
      Authorization: `vapid t=${jwt}, k=${vapidPub}`,
    },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw Object.assign(new Error(`Push ${res.status}: ${text}`), { statusCode: res.status });
  }
  await res.text();
}

function fmtTime(iso?: string) {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function buildPayload(type: string, data: any): PushPayload {
  switch (type) {
    case "order_paid": {
      const { amount, tip, payment_method, waiter_name, table_number, order_id, paid_at } = data;
      const methodMap: Record<string, string> = { cash: "Efectivo", card: "Tarjeta", split: "Mixto" };
      const method = methodMap[payment_method] || payment_method || "";
      const tipText = Number(tip) > 0 ? ` +$${Number(tip).toFixed(2)} prop.` : "";
      return {
        title: `💰 Orden cobrada · Mesa ${table_number}`,
        body: `$${Number(amount).toFixed(2)} ${method}${tipText} · ${waiter_name} · ${fmtTime(paid_at)}`,
        tag: `order-paid-${order_id}`,
        data: { type, order_id, url: "/order-history" },
      };
    }
    case "order_cancelled": {
      const { table_number, total, reason, waiter_name, order_id, cancelled_at } = data;
      const reasonText = reason ? ` · ${reason}` : "";
      return {
        title: `❌ Orden cancelada · Mesa ${table_number}`,
        body: `$${Number(total).toFixed(2)} · ${waiter_name} · ${fmtTime(cancelled_at)}${reasonText}`,
        tag: `order-cancelled-${order_id}`,
        data: { type, order_id, url: "/order-history" },
      };
    }
    case "low_stock": {
      const { item_name, item_id, inventory_count, threshold, kind, unit } = data;
      const u = kind === "ingredient" ? (unit ?? "") : "unidades";
      return {
        title: kind === "ingredient" ? `📉 Insumo bajo` : `📉 Inventario bajo`,
        body: `"${item_name}" tiene ${inventory_count} ${u} (umbral ${threshold} ${u}). Reabastece pronto.`,
        tag: `low-stock-${item_id}`,
        data: { type, item_id, url: "/stock" },
      };
    }
    case "out_of_stock": {
      const { item_name, item_id, kind } = data;
      return {
        title: kind === "ingredient" ? `⚠️ Insumo agotado` : `⚠️ Producto agotado`,
        body: kind === "ingredient"
          ? `Se terminó el insumo "${item_name}". Reabastece pronto.`
          : `Se vendió la última unidad de "${item_name}". Reabastece o márcalo como no disponible.`,
        tag: `out-of-stock-${item_id}`,
        data: { type, item_id, url: "/stock" },
      };
    }
    case "test": {
      return {
        title: `🔔 Notificación de prueba`,
        body: data?.body || "Si ves esto, las notificaciones funcionan correctamente.",
        tag: `test-${Date.now()}`,
        data: { type, url: "/settings" },
      };
    }
    default:
      return { title: data?.title || "Notificación", body: data?.body || "", tag: type, data: { type } };
  }
}

export interface PushRequest {
  type: string;
  data?: Record<string, unknown> | undefined;
  business_id: string;
  target_user_id?: string | null | undefined;
}
export interface PushResult { ok: true; sent: number; total: number; cleaned: number; message?: string }

const none = (message: string): PushResult => ({ ok: true, sent: 0, total: 0, cleaned: 0, message });

/** Delivers one event to the subscribed devices of a business. Callers must already be verified. */
export async function deliverPush(admin: Admin, req: PushRequest): Promise<PushResult> {
  const vapidPub = process.env["VAPID_PUBLIC_KEY"];
  const vapidPriv = process.env["VAPID_PRIVATE_KEY"];
  if (!vapidPub || !vapidPriv) throw new Error("Push keys are not configured");
  const { type, business_id, target_user_id } = req;

  // Per-business switch (on unless set to "false"). Tests always send.
  if (type !== "test") {
    const { data: setting } = await admin.from("restaurant_settings").select("value")
      .eq("business_id", business_id).eq("key", "push_enabled").maybeSingle();
    if (setting?.value === "false") return none("Push disabled for business");
  }

  // Recipients: one specific member, or every admin of the business.
  let recipientIds: string[];
  if (target_user_id) {
    const { data: m } = await admin.from("business_members").select("user_id")
      .eq("business_id", business_id).eq("user_id", target_user_id).limit(1);
    if (!m?.length) return none("User is not a member of business");
    recipientIds = [target_user_id];
  } else {
    const { data: members } = await admin.from("business_members").select("user_id")
      .eq("business_id", business_id).in("role", ["admin", "business_admin"]);
    recipientIds = [...new Set((members ?? []).map((m) => m.user_id))];
    if (recipientIds.length === 0) return none("No admins for business");
  }

  let subsQuery = admin.from("push_subscriptions").select("endpoint, p256dh, auth, user_id, enabled_events")
    .eq("business_id", business_id).in("user_id", recipientIds);
  // Real events only reach devices that opted in to that event.
  if (type !== "test") subsQuery = subsQuery.contains("enabled_events", [type]);
  const { data: subs } = await subsQuery;
  if (!subs?.length) return none("No subscriptions");

  const payload = buildPayload(type, req.data ?? {});
  const results = await Promise.allSettled(subs.map((s) => sendWebPush(s, payload, vapidPub, vapidPriv)));

  const invalidEndpoints: string[] = [];
  results.forEach((r, i) => {
    if (r.status !== "rejected") return;
    const reason = r.reason as { message?: string; statusCode?: number };
    console.error(`Push failed sub ${i}:`, reason?.message);
    const endpoint = subs[i]?.endpoint;
    if (endpoint && (reason?.statusCode === 410 || reason?.statusCode === 404)) invalidEndpoints.push(endpoint);
  });
  if (invalidEndpoints.length) await admin.from("push_subscriptions").delete().in("endpoint", invalidEndpoints);

  return { ok: true, sent: results.filter((r) => r.status === "fulfilled").length, total: subs.length, cleaned: invalidEndpoints.length };
}
