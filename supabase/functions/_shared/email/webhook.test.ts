// node --test supabase/functions/_shared/email/webhook.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { readEvent, signWebhook, verifyWebhook } from "./webhook.ts";

const secret = "whsec_" + Buffer.from("a test secret of thirty-two bytes").toString("base64");
const body = JSON.stringify({ type: "email.bounced", data: { email_id: "re_1", to: ["gone@example.com"], bounce: { type: "Permanent" } } });
const now = 1_800_000_000;

test("a call signed with the secret and recent is accepted", async () => {
  const sig = await signWebhook(secret, "msg_1", String(now), body);
  assert.equal(await verifyWebhook(secret, { id: "msg_1", timestamp: String(now), signature: `v1,${sig}` }, body, now), true);
  // While a secret rotates, Resend sends several signatures.
  assert.equal(await verifyWebhook(secret, { id: "msg_1", timestamp: String(now), signature: `v1,bm90IGl0 v1,${sig}` }, body, now), true);
});

test("a forged, changed, old or unsigned call is refused", async () => {
  const sig = await signWebhook(secret, "msg_1", String(now), body);
  const other = "whsec_" + Buffer.from("another secret entirely, 32 byte").toString("base64");
  assert.equal(await verifyWebhook(other, { id: "msg_1", timestamp: String(now), signature: `v1,${sig}` }, body, now), false, "another secret");
  assert.equal(await verifyWebhook(secret, { id: "msg_1", timestamp: String(now), signature: `v1,${sig}` }, body + " ", now), false, "a changed body");
  assert.equal(await verifyWebhook(secret, { id: "msg_2", timestamp: String(now), signature: `v1,${sig}` }, body, now), false, "another id");
  assert.equal(await verifyWebhook(secret, { id: "msg_1", timestamp: String(now), signature: `v1,${sig}` }, body, now + 600), false, "too old");
  assert.equal(await verifyWebhook(secret, { id: "msg_1", timestamp: String(now), signature: `v2,${sig}` }, body, now), false, "another scheme");
  assert.equal(await verifyWebhook(secret, { id: "msg_1", timestamp: String(now), signature: null }, body, now), false, "unsigned");
  assert.equal(await verifyWebhook("", { id: "msg_1", timestamp: String(now), signature: `v1,${sig}` }, body, now), false, "no secret set");
});

test("hard bounces and complaints suppress; everything else is ignored", () => {
  assert.deepEqual(readEvent(JSON.parse(body)), { emails: ["gone@example.com"], reason: "bounced", providerId: "re_1" });
  assert.deepEqual(readEvent({ type: "email.complained", data: { email_id: "re_2", to: ["a@b.co"] } }), { emails: ["a@b.co"], reason: "complained", providerId: "re_2" });
  assert.equal(readEvent({ type: "email.bounced", data: { to: ["a@b.co"], bounce: { type: "Transient" } } }), null);
  assert.equal(readEvent({ type: "email.delivered", data: { to: ["a@b.co"] } }), null);
  assert.equal(readEvent({ type: "email.bounced", data: { to: [] } }), null);
  assert.equal(readEvent(null), null);
});
