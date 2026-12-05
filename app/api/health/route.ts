import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  let database: "connected" | "unavailable" = "unavailable";

  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from("services")
      .select("id", { head: true, count: "exact" })
      .limit(1);

    if (!error) database = "connected";
  } catch {
    database = "unavailable";
  }

  return NextResponse.json({
    ok: true,
    app: "boi-achiver-otp-marketplace",
    mode: "preview",
    database,
    orderingEnabled: process.env.NEW_ORDER_ENABLED === "true",
  }, { status: database === "connected" ? 200 : 503 });
}
