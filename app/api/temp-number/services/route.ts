import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { TempNumberProvider } from "@/lib/providers/temp-number";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await createClient();
  const { data: { user }, error } = await auth.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const provider = new TempNumberProvider();
    const catalog = await provider.getPrices();
    const services = catalog
      .filter((item) => item.country === "USA" && item.currency === "NGN" && item.stock > 0)
      .map((item) => {
        const providerCostKobo = Math.round(item.price_ngn * 100);
        const customerPriceKobo = Math.ceil(providerCostKobo * 1.2);
        return {
          service: item.api_name,
          name: item.service_name,
          country: "USA",
          currency: "NGN",
          price_ngn: customerPriceKobo / 100,
          stock: item.stock,
          ttl_minutes: item.ttl,
          multiple_sms: item.multiple_sms,
          markup_percent: 20,
        };
      });

    return NextResponse.json({ services, currency: "NGN", markup_percent: 20 }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json({ error: "The USA service catalog is temporarily unavailable." }, { status: 502 });
  }
}
