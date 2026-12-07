import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { TempNumberApiError, TempNumberProvider } from "@/lib/providers/temp-number";
import { hasSameOrigin } from "@/lib/security/origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const orderSchema = z.object({
  service: z.string().trim().min(1).max(100),
}).strict();

const idempotencyPattern = /^[A-Za-z0-9_.:-]{8,128}$/;

function isResellingEnabled() {
  return process.env.NEW_ORDER_ENABLED === "true"
    && process.env.TEMP_NUMBER_RESELLING_AUTHORIZED === "true";
}

function toPublicOrder(order: Record<string, unknown>) {
  const serviceRecord = order.services as { name?: string } | null;
  return {
    id: order.id,
    service: order.service_name ?? serviceRecord?.name ?? "USA service",
    country: "USA",
    number: order.phone_number ?? null,
    status: order.status,
    code: order.sms_code ?? null,
    price_ngn: Number(order.amount_kobo ?? 0) / 100,
    expires_at: order.expires_at ?? null,
  };
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }

  const auth = await createClient();
  const { data: { user }, error: authError } = await auth.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (!isResellingEnabled()) {
    return NextResponse.json({
      error: "Ordering is disabled until Temp Number reseller authorization and production configuration are verified.",
    }, { status: 503 });
  }

  const idempotencyKey = request.headers.get("Idempotency-Key") ?? "";
  if (!idempotencyPattern.test(idempotencyKey)) {
    return NextResponse.json({ error: "A valid Idempotency-Key header is required." }, { status: 400 });
  }

  const parsed = orderSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Select a valid USA service." }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    const provider = new TempNumberProvider();

    // Reuse the stored provider body on retries so price changes cannot alter an idempotent request.
    const existingResult = await admin
      .from("otp_orders")
      .select("*, services(name)")
      .eq("user_id", user.id)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();

    if (existingResult.error) {
      return NextResponse.json({ error: "Could not load the existing order." }, { status: 500 });
    }

    let order = existingResult.data as Record<string, unknown> | null;
    if (order) {
      const storedBody = order.provider_request_body as { service?: string } | null;
      if (!storedBody || storedBody.service !== parsed.data.service) {
        return NextResponse.json({ error: "This Idempotency-Key was already used for a different service." }, { status: 409 });
      }
    }
    if (order && order.provider_order_id) {
      return NextResponse.json({ order: toPublicOrder(order), replayed: true });
    }
    if (order && order.status !== "created" && order.status !== "pending") {
      return NextResponse.json({ error: "This idempotency key belongs to a terminal order. Use a new key for a new purchase." }, { status: 409 });
    }

    if (!order) {
      const catalog = await provider.getPrices();
      const selected = catalog.find((item) => item.api_name === parsed.data.service);
      if (!selected || selected.country !== "USA" || selected.currency !== "NGN" || selected.stock < 1) {
        return NextResponse.json({ error: "This USA service is currently unavailable." }, { status: 409 });
      }

      const providerCostKobo = Math.round(selected.price_ngn * 100);
      const customerPriceKobo = Math.ceil(providerCostKobo * 1.2);
      const providerBody = { service: selected.api_name, max_price_ngn: selected.price_ngn };

      const { data: reserved, error: reserveError } = await admin.rpc("reserve_temp_number_order", {
        p_user_id: user.id,
        p_service_code: selected.api_name,
        p_service_name: selected.service_name,
        p_provider_cost_kobo: providerCostKobo,
        p_customer_amount_kobo: customerPriceKobo,
        p_idempotency_key: idempotencyKey,
        p_provider_request_body: providerBody,
      });

      if (reserveError || !reserved || typeof reserved !== "object") {
        const message = reserveError?.message ?? "Wallet reservation failed.";
        const status = message.includes("insufficient_wallet_balance") ? 402
          : message.includes("idempotency_conflict") ? 409 : 500;
        return NextResponse.json({ error: status === 402 ? "Insufficient wallet balance." : "Could not reserve this order." }, { status });
      }
      order = reserved as Record<string, unknown>;
    }

    const providerBody = order.provider_request_body as { service: string; max_price_ngn: number } | null;
    const orderId = String(order.id);
    if (!providerBody || !providerBody.service || !Number.isFinite(providerBody.max_price_ngn)) {
      return NextResponse.json({ error: "The saved order request is incomplete. Contact support before retrying." }, { status: 409 });
    }

    try {
      const rental = await provider.rent(providerBody, `boi-${orderId}`);
      const finalStatus = rental.code ? "received" : "pending";
      const { error: completeError } = await admin.rpc("complete_temp_number_order", {
        p_order_id: orderId,
        p_provider_order_id: String(rental.id),
        p_phone_number: rental.number,
        p_provider_request_id: rental.request_id ?? null,
        p_expires_at: rental.end_time,
        p_status: finalStatus,
        p_sms_code: rental.code,
      });

      if (completeError) {
        // Provider may have supplied a number; keep the reservation pending for safe reconciliation.
        await admin.rpc("mark_temp_number_order_pending", {
          p_order_id: orderId,
          p_request_id: rental.request_id ?? null,
        });
        return NextResponse.json({ error: "The number was provisioned but local confirmation is pending. Do not place another order.", order_id: orderId }, { status: 202 });
      }

      const { data: refreshed } = await admin.from("otp_orders").select("*, services(name)").eq("id", orderId).eq("user_id", user.id).single();
      return NextResponse.json({ order: toPublicOrder((refreshed ?? order) as Record<string, unknown>) }, { status: 201 });
    } catch (error) {
      const providerError = error instanceof TempNumberApiError ? error : null;
      const code = providerError?.code ?? "network_or_timeout";

      if (code === "order_pending" || providerError === null || providerError.status >= 429 || providerError.status >= 500) {
        await admin.rpc("mark_temp_number_order_pending", {
          p_order_id: orderId,
          p_request_id: providerError?.requestId ?? null,
        });
        return NextResponse.json({
          error: "The provider has not confirmed the order yet. Retry using the same Idempotency-Key; do not create a replacement order.",
          order_id: orderId,
          request_id: providerError?.requestId ?? null,
        }, { status: 202 });
      }

      await admin.rpc("fail_temp_number_order", { p_order_id: orderId });
      const status = providerError.status >= 400 && providerError.status < 500 ? providerError.status : 502;
      return NextResponse.json({ error: "The provider rejected this order. Reserved wallet funds have been released.", provider_code: code }, { status });
    }
  } catch {
    return NextResponse.json({ error: "The order service is temporarily unavailable." }, { status: 503 });
  }
}
