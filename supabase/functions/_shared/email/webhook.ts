// Resend's webhook (ADR 0030): checks that a call really comes from Resend and reads what to do with it. Resend signs
// its webhooks the Svix way: HMAC-SHA256, keyed with the secret after "whsec_" (base64), over "id.timestamp.body",
// sent as "v1,<base64>" (several, space separated, while a secret rotates).

const TOLERANCE_SECONDS = 5 * 60;

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const bin = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function toBase64(bytes: ArrayBuffer): string {
  let bin = "";
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin);
}

function same(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/** The base64 signature of one message, as Resend computes it. */
export async function signWebhook(secret: string, id: string, timestamp: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", fromBase64(secret.replace(/^whsec_/, "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toBase64(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${body}`)));
}

/** True when the call is signed with the secret and recent (within 5 minutes either way). */
export async function verifyWebhook(
  secret: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  body: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  const { id, timestamp, signature } = headers;
  if (!secret || !id || !timestamp || !signature || !/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(nowSeconds - Number(timestamp)) > TOLERANCE_SECONDS) return false;
  let expected: string;
  try {
    expected = await signWebhook(secret, id, timestamp, body);
  } catch {
    return false;
  }
  return signature
    .split(" ")
    .map((part) => part.split(",", 2))
    .some(([version, value]) => version === "v1" && !!value && same(value, expected));
}

export type Suppression = { emails: string[]; reason: "bounced" | "complained"; providerId: string | null };

/**
 * What a webhook event asks: a hard bounce or a complaint suppresses the addresses; anything else (delivered, opened, a
 * bounce Resend calls transient) needs nothing.
 */
export function readEvent(payload: unknown): Suppression | null {
  const event = payload as { type?: string; data?: { email_id?: string; to?: unknown; bounce?: { type?: string } } } | null;
  if (!event || typeof event !== "object" || !event.data) return null;
  const reason = event.type === "email.bounced" ? "bounced" : event.type === "email.complained" ? "complained" : null;
  if (!reason) return null;
  if (reason === "bounced" && /transient/i.test(event.data.bounce?.type ?? "")) return null;
  const to = Array.isArray(event.data.to) ? event.data.to : [event.data.to];
  const emails = to.filter((e): e is string => typeof e === "string" && e.includes("@") && e.length <= 254).slice(0, 50);
  if (!emails.length) return null;
  return { emails, reason, providerId: typeof event.data.email_id === "string" ? event.data.email_id.slice(0, 100) : null };
}
