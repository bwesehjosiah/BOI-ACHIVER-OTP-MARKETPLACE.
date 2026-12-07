import type { NextRequest } from "next/server";

/** Reject cross-origin browser requests to authenticated wallet/order mutations. */
export function hasSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === request.nextUrl.origin;
  } catch {
    return false;
  }
}
