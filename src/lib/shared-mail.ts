/**
 * The email service every app shares (AppEngine source-of-truth/shared-email.md).
 * SHARED_EMAIL_KEY signs as "Sandlot". Same client as Local Beef Club.
 *
 * "not_sent" means the service answered before anything could go out, so the app's own sender may step in.
 * "unsure" means it may have gone out: never send it again.
 */
const SEND_URL = "https://uqhqulrqcygsmmzdzemx.supabase.co/functions/v1/shared-email/v1/send";

export async function sendShared(
  m: { to: string; subject: string; text: string; html: string },
  key: string,
): Promise<"sent" | "not_sent" | "unsure"> {
  try {
    const res = await fetch(SEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "service",
        to: m.to,
        subject: m.subject.replace(/\s+/g, " ").trim().slice(0, 200),
        html: m.html,
        text: m.text,
        external_ref: crypto.randomUUID(),
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const body = (await res.json().catch(() => ({}))) as { send?: { status?: string }; error?: string };
    const status = body.send?.status;
    if (res.ok && status === "sent") return "sent";
    console.error("shared email did not send:", res.status, status ?? "", String(body.error ?? "").slice(0, 120));
    return [400, 401, 429, 503].includes(res.status) || (res.ok && status === "failed") ? "not_sent" : "unsure";
  } catch {
    console.error("no answer from shared email; it may have gone out");
    return "unsure";
  }
}
