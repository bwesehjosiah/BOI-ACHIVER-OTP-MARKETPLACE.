import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { TempNumberProvider } from "@/lib/providers/temp-number";
import { hasSameOrigin } from "@/lib/security/origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }

  const auth = await createClient();
  const { data: { user }, error } = await auth.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { id } = await context.params;
  const admin = createAdminClient();
  const { data: order, error: orderError } = await admin
    .from("otp_orders")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (orderError || !order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (!order.provider_order_id) {
    return NextResponse.json({ error: "Provider confirmation is pending. Do not create a replacement order." }, { status: 409 });
  }
  if (["received", "expired", "cancelled", "refunded", "failed"].includes(order.status)) {
    return NextResponse.json({ error: "This order is already complete." }, { status: 409 });
  }

  try {
    const provider = new TempNumberProvider();
    const rental = await provider.cancel(Number(order.provider_order_id));
    const status = rental.code ? "received"
      : rental.refunded ? "refunded"
      : rental.status === "expired" ? "expired"
      : rental.status === "cancelled" ? "cancelled"
      : "pending";

    const { error: syncError } = await admin.rpc("sync_temp_number_order_status", {
      p_order_id: id,
      p_status: status,
      p_sms_code: rental.code,
      p_expires_at: rental.end_time,
      p_refunded: rental.refunded === true,
    });
    if (syncError) return NextResponse.json({ error: "Could not update the cancellation result." }, { status: 500 });

    return NextResponse.json({
      order_id: id,
      status,
      code: rental.code,
      refunded: rental.refunded === true,
      refund_ngn: rental.refunded ? Number(order.amount_kobo) / 100 : 0,
    });
  } catch {
    return NextResponse.json({ error: "Cancellation is not yet confirmed. Check the order status again." }, { status: 502 });
  }
}
