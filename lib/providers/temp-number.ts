import "server-only";

export type TempNumberPrice = {
  api_name: string;
  service_name: string;
  country: "USA";
  currency: "NGN";
  price_ngn: number;
  stock: number;
  ttl: number;
  multiple_sms: boolean;
};

export type TempNumberRental = {
  id: number;
  number: string;
  service_name: string;
  country: "USA";
  status: string;
  code: string | null;
  end_time: string | null;
  price_ngn: number;
  currency: "NGN";
  request_id?: string;
  refunded?: boolean;
  refund_ngn?: number;
  new_balance?: number;
};

export class TempNumberApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly requestId?: string,
    public readonly payload?: unknown,
  ) {
    super(message);
    this.name = "TempNumberApiError";
  }
}

const DEFAULT_BASE_URL = "https://tempnumber.ng/api/v1";

export class TempNumberProvider {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor() {
    this.baseUrl = (process.env.TEMP_NUMBER_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = process.env.TEMP_NUMBER_API_KEY || "";
    if (!this.apiKey) throw new Error("TEMP_NUMBER_API_KEY is not configured on the server.");
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      cache: "no-store",
      signal: init.signal ?? AbortSignal.timeout(12000),
      headers: {
        Accept: "application/json",
        "X-API-Key": this.apiKey,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });

    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = { error: "Provider returned a non-JSON response." };
    }

    if (!response.ok) {
      const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
      throw new TempNumberApiError(
        typeof body.error === "string" ? body.error : "Temp Number request failed.",
        response.status,
        typeof body.code === "string" ? body.code : "provider_error",
        typeof body.request_id === "string" ? body.request_id : undefined,
        payload,
      );
    }

    return payload as T;
  }

  getBalance() {
    return this.request<{ balance_ngn: number; currency: "NGN" }>("/balance");
  }

  getPrices() {
    return this.request<TempNumberPrice[]>("/prices");
  }

  rent(input: { service: string; max_price_ngn: number }, idempotencyKey: string) {
    return this.request<TempNumberRental>("/rent", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  getStatus(id: number) {
    return this.request<TempNumberRental>("/status", {
      method: "POST",
      body: JSON.stringify({ id }),
    });
  }

  cancel(id: number) {
    return this.request<TempNumberRental>("/cancel", {
      method: "POST",
      body: JSON.stringify({ id }),
    });
  }

  getRentals(limit = 50) {
    const safeLimit = Math.min(100, Math.max(1, Math.trunc(limit)));
    return this.request<{ data: TempNumberRental[]; next_cursor: number | null }>(`/rentals?limit=${safeLimit}`);
  }
}
