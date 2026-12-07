import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "https://boi-achiver-otp-marketplace.vercel.app", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const url = Deno.env.get("SUPABASE_URL"), anonKey = Deno.env.get("SUPABASE_ANON_KEY"), serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), flutterwaveKey = Deno.env.get("FLW_SECRET_KEY");
  const environment = Deno.env.get("FLW_ENVIRONMENT") ?? "disabled", liveEnabled = Deno.env.get("FLW_LIVE_PAYMENTS_ENABLED") === "true";
  if (!token || !url || !anonKey || !serviceKey) return Response.json({ error: "Payment service is not configured." }, { status: 503, headers: cors });
  if (!flutterwaveKey) return Response.json({ error: "Flutterwave credentials are not configured." }, { status: 503, headers: cors });
  if (environment === "production" && !liveEnabled) return Response.json({ error: "Live payments are locked until merchant verification and final checks are complete." }, { status: 403, headers: cors });
  if (environment !== "sandbox" && environment !== "production") return Response.json({ error: "Invalid payment environment." }, { status: 503, headers: cors });
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: authData, error: authError } = await userClient.auth.getUser(), user = authData.user;
  if (authError || !user?.id || !user.email) return Response.json({ error: "Please sign in again." }, { status: 401, headers: cors });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid request." }, { status: 400, headers: cors }); }
  const amountKobo = Number(body.amount_kobo);
  if (!Number.isSafeInteger(amountKobo) || amountKobo < 10000 || amountKobo > 50000000) return Response.json({ error: "Choose an amount between ₦100 and ₦500,000." }, { status: 400, headers: cors });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const reference = `BA-${user.id.slice(0, 8)}-${crypto.randomUUID()}`;
  const { error: insertError } = await admin.from("wallet_transactions").insert({ user_id: user.id, type: "credit", amount_kobo: amountKobo, currency: "NGN", status: "pending", reference, description: "Flutterwave wallet funding" });
  if (insertError) { console.error("Pending wallet transaction insert failed", insertError.message); return Response.json({ error: "Could not start wallet funding. Please try again." }, { status: 500, headers: cors }); }
  const checkoutResponse = await fetch("https://api.flutterwave.com/v3/payments", { method: "POST", headers: { Authorization: `Bearer ${flutterwaveKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ tx_ref: reference, amount: (amountKobo / 100).toFixed(2), currency: "NGN", redirect_url: "https://boi-achiver-otp-marketplace.vercel.app/?payment=return", customer: { email: user.email, name: String(user.user_metadata?.full_name ?? user.email) }, customizations: { title: "BOI ACHIVER Wallet", description: "Secure wallet funding", logo: "https://boi-achiver-otp-marketplace.vercel.app/brand/boi-achiver-mark.svg" }, meta: { user_id: user.id, purpose: "wallet_funding" } }) });
  let result: Record<string, unknown> = {};
  try { result = await checkoutResponse.json(); } catch { /* rejected below */ }
  const data = result.data && typeof result.data === "object" ? result.data as Record<string, unknown> : {};
  if (!checkoutResponse.ok || result.status !== "success" || typeof data.link !== "string") {
    await admin.from("wallet_transactions").update({ status: "failed" }).eq("reference", reference).eq("status", "pending");
    console.error("Flutterwave checkout creation failed", checkoutResponse.status, result.message ?? "unknown");
    return Response.json({ error: "Flutterwave could not start checkout. No wallet funds were added." }, { status: 502, headers: cors });
  }
  return Response.json({ checkout_url: data.link, reference }, { headers: cors });
});