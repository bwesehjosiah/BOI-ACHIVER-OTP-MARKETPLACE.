import { NextResponse } from "next/server";
export function GET() {
  return NextResponse.json({ ok: true, app: "boi-achiver-otp-marketplace", mode: "preview", orderingEnabled: process.env.NEW_ORDER_ENABLED === "true" });
}
