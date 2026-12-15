// The logic of sending push notifications, kept free of Deno and network calls so Node can test it
// (node --test supabase/functions/_shared). The Edge Function in ../send-push/index.ts only wires it up.
// Design: docs/decisions/0010-push-notifications.md.

export type Locale = "en" | "fr";
export type Kind =
  | "subscription_approved"
  | "subscription_rejected"
  | "subscription_revoked"
  | "subscription_restored"
  | "school_notice"
  | "bus_near_stop"
  | "crew_assigned"
  | "installment_paid"
  | "installment_rejected"
  | "installment_due"
  | "payment_completed"
  | "payment_failed"
  | "refund_completed"
  | "refund_failed"
  | "refund_declined"
  | "trip_still_running"
  | "trip_started"
  | "bus_at_stop"
  | "bus_left_stop"
  | "bus_at_campus"
  | "trip_at_campus"
  | "trip_auto_ended"
  | "trip_home_started"
  | "bus_left_campus"
  | "bus_near_home";

const KINDS: readonly Kind[] = [
  "subscription_approved",
  "subscription_rejected",
  "subscription_revoked",
  "subscription_restored",
  "school_notice",
  "bus_near_stop",
  "crew_assigned",
  "installment_paid",
  "installment_rejected",
  "installment_due",
  "payment_completed",
  "payment_failed",
  "refund_completed",
  "refund_failed",
  "refund_declined",
  "trip_still_running",
  "trip_started",
  "bus_at_stop",
  "bus_left_stop",
  "bus_at_campus",
  "trip_at_campus",
  "trip_auto_ended",
  "trip_home_started",
  "bus_left_campus",
  "bus_near_home",
];

/** One claimed notification, as claim_notifications returns it. */
export type Claimed = {
  id: number;
  kind: string;
  ref_id: string | null;
  tokens: { token: string; platform: string; locale: string }[];
};

// The wording lives here, not in the database: the database says what happened, this says how to put it.
// Nothing personal goes in: no names, no reasons. The app shows the details after it opens.
const TEXT: Record<Kind, Record<Locale, { title: string; body: string }>> = {
  subscription_approved: {
    en: { title: "You are subscribed", body: "Your subscription was approved. Open BusIn to show your boarding code." },
    fr: { title: "Vous êtes abonné", body: "Votre abonnement a été approuvé. Ouvrez BusIn pour afficher votre code d’embarquement." },
  },
  subscription_rejected: {
    en: { title: "Request not approved", body: "Your school has decided on your subscription. Open BusIn to see why." },
    fr: { title: "Demande non approuvée", body: "Votre école a statué sur votre abonnement. Ouvrez BusIn pour en connaître la raison." },
  },
  // An approved subscription was taken back by the school. The reason is shown in the app, not here.
  subscription_revoked: {
    en: { title: "Subscription revoked", body: "Your school revoked your bus subscription. Open BusIn to see why." },
    fr: { title: "Abonnement révoqué", body: "Votre école a révoqué votre abonnement au bus. Ouvrez BusIn pour en connaître la raison." },
  },
  // A revoked subscription given back by the school: good news of its own, not a new approval.
  subscription_restored: {
    en: { title: "Subscription restored", body: "Your school gave your bus subscription back. Open BusIn to show your boarding code." },
    fr: { title: "Abonnement rétabli", body: "Votre école vous a rendu votre abonnement au bus. Ouvrez BusIn pour afficher votre code d’embarquement." },
  },
  // A change from the school (for now: the dates of a semester the student is subscribed to). Always sent.
  school_notice: {
    en: { title: "News from your school", body: "Your school changed something about your bus service. Open BusIn to see what." },
    fr: { title: "Du nouveau de votre école", body: "Votre école a modifié quelque chose sur votre service de bus. Ouvrez BusIn pour voir quoi." },
  },
  // The bus is a few minutes from the student's stop (they chose how many). No stop, bus or time in the text.
  bus_near_stop: {
    en: { title: "Your bus is almost here", body: "It is a few minutes from your stop. Open BusIn to follow it." },
    fr: { title: "Votre bus arrive", body: "Il est à quelques minutes de votre arrêt. Ouvrez BusIn pour le suivre." },
  },
  // A staff member was put on a trip's crew by a colleague who started it in the field (ADR 0020). No names, no bus.
  crew_assigned: {
    en: { title: "You were added to a trip", body: "A colleague started a trip with you on board. Open BusIn Ops to see it." },
    fr: { title: "Vous avez été ajouté à un trajet", body: "Un collègue a démarré un trajet avec vous à bord. Ouvrez BusIn Ops pour le voir." },
  },
  // Installments (ADR 0022). No amount or part number in the text: the app shows them.
  installment_paid: {
    en: { title: "Payment received", body: "Your school marked a part of your subscription as paid. Open BusIn to see what is left." },
    fr: { title: "Paiement reçu", body: "Votre école a marqué une tranche de votre abonnement comme payée. Ouvrez BusIn pour voir ce qui reste." },
  },
  installment_rejected: {
    en: { title: "Payment proof not accepted", body: "Your school could not accept a payment proof. Open BusIn to see why and send it again." },
    fr: { title: "Preuve de paiement refusée", body: "Votre école n’a pas pu accepter une preuve de paiement. Ouvrez BusIn pour savoir pourquoi et la renvoyer." },
  },
  installment_due: {
    en: { title: "A payment is due soon", body: "A part of your bus subscription is due soon. Open BusIn to send your proof." },
    fr: { title: "Un paiement arrive à échéance", body: "Une tranche de votre abonnement au bus arrive bientôt à échéance. Ouvrez BusIn pour envoyer votre preuve." },
  },
  // Mobile money (ADR 0029). No amount, number or operator in the text: the app shows the receipt.
  payment_completed: {
    en: { title: "Payment received", body: "Your mobile money payment went through. Open BusIn to see your receipt." },
    fr: { title: "Paiement reçu", body: "Votre paiement mobile money a abouti. Ouvrez BusIn pour voir votre reçu." },
  },
  payment_failed: {
    en: { title: "Payment not completed", body: "Your mobile money payment did not go through and nothing was taken. Open BusIn to try again." },
    fr: { title: "Paiement non abouti", body: "Votre paiement mobile money n’a pas abouti et rien n’a été prélevé. Ouvrez BusIn pour réessayer." },
  },
  refund_completed: {
    en: { title: "Refund sent", body: "A refund was sent to your mobile money account. Open BusIn to see the details." },
    fr: { title: "Remboursement envoyé", body: "Un remboursement a été envoyé sur votre compte mobile money. Ouvrez BusIn pour voir le détail." },
  },
  refund_declined: {
    en: { title: "Refund not approved", body: "Your school has decided on your refund request. Open BusIn to see why." },
    fr: { title: "Remboursement non accordé", body: "Votre école a statué sur votre demande de remboursement. Ouvrez BusIn pour en connaître la raison." },
  },
  refund_failed: {
    en: { title: "Refund delayed", body: "Your refund could not be sent yet. BusIn will try again; open the app to see where it stands." },
    fr: { title: "Remboursement retardé", body: "Votre remboursement n’a pas encore pu être envoyé. BusIn va réessayer ; ouvrez l’application pour suivre." },
  },
  // A trip the person runs looks forgotten (silent for 30 minutes, or 3 hours long). Sent to the ops app with an End
  // trip button (see ACTIONS).
  // The trip ended by itself (issue #575): an hour after the second reminder, or 15 minutes at the campus.
  trip_auto_ended: {
    en: { title: "Your trip was ended", body: "BusIn ended your trip automatically, so the bus no longer shows as running. If you are still on the road, start a new trip." },
    fr: { title: "Votre trajet a été terminé", body: "BusIn a terminé votre trajet automatiquement : le bus n'apparaît plus en route. Si vous êtes encore sur la route, commencez un nouveau trajet." },
  },
  trip_still_running: {
    en: { title: "Is your trip over?", body: "Your trip is still running. If it is over, end it so students see the bus has stopped." },
    fr: { title: "Votre trajet est-il terminé ?", body: "Votre trajet est toujours en cours. S'il est terminé, arrêtez-le pour que les étudiants voient que le bus s'est arrêté." },
  },  // Stop alerts (issue #557). Generic on purpose: no stop, bus or time goes through Firebase; the app shows them.
  trip_started: {
    en: { title: "Your bus is on its way", body: "A bus to school has started its trip. Open BusIn to follow it." },
    fr: { title: "Votre bus est en route", body: "Un bus vers l'école a commencé son trajet. Ouvrez BusIn pour le suivre." },
  },
  bus_at_stop: {
    en: { title: "The bus is at your stop", body: "Your bus has reached your stop. Head there now if you are not on it yet." },
    fr: { title: "Le bus est à votre arrêt", body: "Votre bus est arrivé à votre arrêt. Allez-y maintenant si vous n'y êtes pas encore." },
  },
  bus_left_stop: {
    en: { title: "The bus has left your stop", body: "Your bus has left your stop. Open BusIn to see where it is." },
    fr: { title: "Le bus a quitté votre arrêt", body: "Votre bus a quitté votre arrêt. Ouvrez BusIn pour voir où il est." },
  },
  bus_at_campus: {
    en: { title: "Welcome to campus", body: "Your bus has arrived on campus. Have a good day." },
    fr: { title: "Bienvenue sur le campus", body: "Votre bus est arrivé sur le campus. Bonne journée." },
  },
  // The trip home (issue #578): to those not on a bus yet, then to those on board.
  trip_home_started: {
    en: { title: "A bus home is leaving soon", body: "A bus leaving school has started its trip. Head there now if you want to take it." },
    fr: { title: "Un bus du retour va partir", body: "Un bus au départ de l'école a commencé son trajet. Allez-y maintenant si vous voulez le prendre." },
  },
  bus_left_campus: {
    en: { title: "The bus has left school", body: "A bus home has just left the campus. Open BusIn to see where it is." },
    fr: { title: "Le bus a quitté l'école", body: "Un bus du retour vient de quitter le campus. Ouvrez BusIn pour voir où il est." },
  },
  bus_near_home: {
    en: { title: "Your stop is coming up", body: "Your bus is a few minutes from your stop. Get ready to get off." },
    fr: { title: "Votre arrêt approche", body: "Votre bus est à quelques minutes de votre arrêt. Préparez-vous à descendre." },
  },
  // To the crew, with an End trip button (see ACTIONS).
  trip_at_campus: {
    en: { title: "You are at the campus", body: "Your trip has reached the campus. If everyone is off, end the trip." },
    fr: { title: "Vous êtes au campus", body: "Votre trajet est arrivé au campus. Si tout le monde est descendu, terminez le trajet." },
  },

};

/**
 * A button some notifications carry, by kind. Android shows a button only on a notification the app draws itself, so
 * these kinds go to Android phones as a data message (title, body and the button's words in it) that the app shows
 * with the button; elsewhere they are ordinary notifications.
 */
const ACTIONS: Partial<Record<Kind, Record<Locale, string>>> = {
  trip_still_running: { en: "End trip", fr: "Terminer le trajet" },
  trip_at_campus: { en: "End trip", fr: "Terminer le trajet" },
};

export function isKind(value: string): value is Kind {
  return (KINDS as readonly string[]).includes(value);
}

export function asLocale(value: string): Locale {
  return value === "fr" ? "fr" : "en";
}

/** What students hear about a bus: a tap opens My bus. */
const BUS_KINDS: readonly Kind[] = [
  "bus_near_stop", "trip_started", "bus_at_stop", "bus_left_stop", "bus_at_campus", "trip_home_started", "bus_left_campus", "bus_near_home",
];

/** Where a tapped web notification opens the student web app (ADR 0021), as the app's push routes. */
export function webRoute(kind: Kind): string {
  if (BUS_KINDS.includes(kind)) return "/app/bus";
  if (kind === "crew_assigned") return "/app";
  return "/app/subscription";
}

/**
 * The FCM HTTP v1 request body for one device. A browser (platform "web", the student web app) gets a webpush message:
 * the app's icon, and the page to open when tapped, on the site at `webBase` (https only; without it the tap opens the
 * service worker's default). Phones get the Android and Apple blocks.
 */
export function buildMessage(token: string, kind: Kind, refId: string | null, locale: Locale, platform = "android", webBase?: string) {
  const text = TEXT[kind][locale];
  const data = { kind, ...(refId ? { ref_id: refId } : {}) };
  if (platform === "web") {
    const base = webBase && /^https:\/\/[^/\s]+$/.test(webBase) ? webBase : null;
    return {
      message: {
        token,
        notification: { title: text.title, body: text.body },
        data,
        webpush: {
          notification: base ? { icon: `${base}/app-icons/icon-192.png`, badge: `${base}/app-icons/badge-96.png` } : {},
          ...(base ? { fcm_options: { link: `${base}${webRoute(kind)}` } } : {}),
        },
      },
    };
  }
  const action = ACTIONS[kind]?.[locale];
  if (action && platform === "android") {
    return {
      message: {
        token,
        // No notification block: the app draws it, with the button. High priority so it wakes the app to do so.
        data: { ...data, title: text.title, body: text.body, action },
        android: { priority: "HIGH" },
      },
    };
  }
  return {
    message: {
      token,
      notification: { title: text.title, body: text.body },
      // Only ids: the app looks the details up itself, signed in as the student.
      data,
      android: { priority: "HIGH", notification: { channel_id: "busin_updates" } },
      apns: { payload: { aps: { sound: "default" } } },
    },
  };
}

export type SendResult = { status: number; body: unknown };
export type Outcome = "sent" | "dead-token" | "retry" | "fatal";

/**
 * What an FCM answer means for us. A token Firebase no longer knows is forgotten; a hiccup is retried;
 * a refusal that retrying cannot fix (bad credentials, malformed request) is reported and not hammered.
 */
export function classify(result: SendResult): Outcome {
  if (result.status >= 200 && result.status < 300) return "sent";
  const details = JSON.stringify(result.body ?? "");
  if (result.status === 404 || details.includes("UNREGISTERED")) return "dead-token";
  if (result.status === 400 && details.includes("INVALID_ARGUMENT") && details.includes("registration token")) return "dead-token";
  if (result.status === 429 || result.status >= 500 || result.status === 0) return "retry";
  return "fatal";
}

export type Deps = {
  send: (message: ReturnType<typeof buildMessage>) => Promise<SendResult>;
  completeNotification: (id: number, error: string | null) => Promise<void>;
  dropToken: (token: string) => Promise<void>;
  /** The student web app's https address (PUSH_WEB_BASE_URL), for web notifications' icon and link. */
  webBase?: string;
};

export type BatchReport = { processed: number; sent: number; deadTokens: number; failed: number };

/**
 * Sends each claimed notification to every phone of the student, then reports the outcome. A notification is
 * finished when every phone was reached or dropped as dead (including a student with no phones). If any phone
 * hit a retryable or fatal error it is reported as failed, so the database keeps it queued for another try
 * (up to five in all). A fatal error on one phone does not stop the others.
 */
export async function processBatch(deps: Deps, rows: Claimed[]): Promise<BatchReport> {
  const report: BatchReport = { processed: 0, sent: 0, deadTokens: 0, failed: 0 };

  for (const row of rows) {
    report.processed++;
    if (!isKind(row.kind)) {
      // A kind this version does not know: do not retry it forever.
      await deps.completeNotification(row.id, `unknown kind ${row.kind}`.slice(0, 300));
      report.failed++;
      continue;
    }

    let problem: string | null = null;
    for (const phone of row.tokens) {
      let result: SendResult;
      try {
        result = await deps.send(buildMessage(phone.token, row.kind, row.ref_id, asLocale(phone.locale), phone.platform, deps.webBase));
      } catch {
        result = { status: 0, body: "network error" };
      }
      const outcome = classify(result);
      if (outcome === "sent") {
        report.sent++;
      } else if (outcome === "dead-token") {
        await deps.dropToken(phone.token);
        report.deadTokens++;
      } else {
        problem = `${outcome}: ${result.status}`;
      }
    }

    await deps.completeNotification(row.id, problem);
    if (problem) report.failed++;
  }
  return report;
}

// ---------------------------------------------------------------------------- Google service account

export type ServiceAccount = { client_email: string; private_key: string; token_uri: string; project_id: string };

const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";

function base64url(bytes: Uint8Array | string): string {
  const raw = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  let binary = "";
  for (const b of raw) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToDer(pem: string): Uint8Array {
  const body = pem.replace(/-----BEGIN [A-Z ]+-----/, "").replace(/-----END [A-Z ]+-----/, "").replace(/\s+/g, "");
  return Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
}

/** The signed assertion Google exchanges for an access token (RS256, one hour). */
export async function createAssertion(account: ServiceAccount, nowSeconds: number): Promise<string> {
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({ iss: account.client_email, scope: SCOPE, aud: account.token_uri, iat: nowSeconds, exp: nowSeconds + 3600 }),
  );
  const key = await crypto.subtle.importKey("pkcs8", pemToDer(account.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claims}`)));
  return `${header}.${claims}.${base64url(signature)}`;
}

/** Compares two secrets without stopping at the first difference. */
export function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
