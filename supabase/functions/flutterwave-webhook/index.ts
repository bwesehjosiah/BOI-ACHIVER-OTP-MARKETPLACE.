import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
function constantTimeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0; for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
Deno.serve(async (req: Request) => {
  if (req.method === "GET") return Response.json({ ok: true, function: "flutterwave-webhook", mode: "verified-credit-only" });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const secretHash = Deno.env.get("FLW_SECRET_HASH"), secretKey = Deno.env.get("FLW_SECRET_KEY"), url = Deno.env.get("SUPABASE_URL"), serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secretHash || !secretKey || !url || !serviceKey) { console.error("Flutterwave webhook configuration is incomplete"); return new Response("Webhook is not configured", { status: 503 }); }
  const receivedHash = req.headers.get("verif-hash");
  if (!receivedHash || !constantTimeEqual(receivedHash, secretHash)) return new Response("Invalid webhook signature", { status: 401 });
  let payload: Record<string, unknown>;
  try { const parsed = await req.json(); if (!parsed || typeof parsed !== "object") return new Response("Invalid payload", { status: 400 }); payload = parsed as Record<string, unknown>; }
  catch { return new Response("Invalid JSON payload", { status: 400 }); }
  const eventType = typeof payload.event === "string" ? payload.event : "", eventData = payload.data && typeof payload.data === "object" ? payload.data as Record<string, unknown> : {};
  if (eventType !== "charge.completed") return Response.json({ received: true, ignored: true });
  const transactionId = String(eventData.id ?? "");
  if (!/^\d+$/.test(transactionId)) return new Response("Missing transaction ID", { status: 400 });
  const verification = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`, { headers: { Authorization: `Bearer ${secretKey}` } });
  let verificationBody: Record<string, unknown> = {};
  try { verificationBody = await verification.json(); } catch { /* rejected below */ }
  const verifiedData = verificationBody.data && typeof verificationBody.data === "object" ? verificationBody.data as Record<string, unknown> : {};
  if (!verification.ok || verificationBody.status !== "success" || verifiedData.status !== "successful") { console.error("Flutterwave transaction verification failed", verification.status); return new Response("Transaction not verified", { status: 400 }); }
  const reference = typeof verifiedData.tx_ref === "string" ? verifiedData.tx_ref : "", currency = typeof verifiedData.currency === "string" ? verifiedData.currency : "", amountKobo = Math.round(Number(verifiedData.amount) * 100);
  const customer = verifiedData.customer && typeof verifiedData.customer === "object" ? verifiedData.customer as Record<string, unknown> : {}, email = typeof customer.email === "string" ? customer.email : "", verifiedId = String(verifiedData.id ?? transactionId);
  if (!reference || currency !== "NGN" || !Number.isSafeInteger(amountKobo) || amountKobo <= 0 || !email) return new Response("Verified transaction details are incomplete", { status: 400 });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data, error } = await admin.rpc("complete_flutterwave_payment", { p_reference: reference, p_transaction_id: verifiedId, p_amount_kobo: amountKobo, p_currency: currency, p_customer_email: email });
  if (error) { console.error("Atomic wallet credit failed", error.message); return new Response("Payment processing failed", { status: 500 }); }
  if (data !== true) return new Response("Payment did not match a pending wallet transaction", { status: 409 });
  return Response.json({ received: true, verified: true, credited: true });
});