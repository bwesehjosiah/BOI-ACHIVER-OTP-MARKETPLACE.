"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type ProviderService = {
  id: number | string;
  name: string;
  price: string | number;
  service_code?: string;
  server?: number | string;
};
type ProviderCountry = { name: string };
type PriceRule = { provider_service_id: string; markup_percent: number | null; is_active: boolean };
type OrderState = { order_id: string; provider_order_id?: string; number?: string; status: string; code?: string | null; amount_kobo?: number; pending_confirmation?: boolean; refunded?: boolean; message?: string };
type ExchangeRate = {
  ngn_per_usd: number;
  updated_at: string;
  source: string;
};
type ProviderResult = {
  ok: boolean;
  data: unknown;
  exchange_rate?: ExchangeRate | null;
  error?: string;
};

const USA_CATALOGUE = "__USA_CATALOGUE__";
const serverOptions = [
  { value: "1", label: "Server 1" },
  { value: "2", label: "Server 2" },
  { value: "3", label: "Server 3" },
];

function formatNaira(amount: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function ProviderCatalogue() {
  const [country, setCountry] = useState("");
  const [server, setServer] = useState("1");
  const [countries, setCountries] = useState<ProviderCountry[]>([]);
  const [services, setServices] = useState<ProviderService[]>([]);
  const [priceRules, setPriceRules] = useState<PriceRule[]>([]);
  const [exchangeRate, setExchangeRate] = useState<ExchangeRate | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [countryLoading, setCountryLoading] = useState(false);
  const [error, setError] = useState("");
  const [defaultMarkup, setDefaultMarkup] = useState(15);
  const [orders, setOrders] = useState<Record<string, OrderState>>({});
  const [purchaseKeys, setPurchaseKeys] = useState<Record<string, string>>({});
  const [buyingKey, setBuyingKey] = useState<string | null>(null);

  const requestProvider = useCallback(async (params: URLSearchParams): Promise<ProviderResult> => {
    const supabase = createClient();
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session) throw new Error("Your session has expired. Sign in again.");
    const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!baseUrl || !publicKey) throw new Error("Marketplace connection is not configured.");
    const response = await fetch(`${baseUrl}/functions/v1/bypassservice-api?${params.toString()}`, {
      method: "GET",
      headers: { apikey: publicKey, Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    });
    const result = await response.json() as ProviderResult;
    if (!response.ok || !result.ok) throw new Error(result.error ?? "Could not load the provider catalogue.");
    return result;
  }, []);

  const runOrderAction = useCallback(async (payload: Record<string, unknown>): Promise<OrderState> => {
    const supabase = createClient();
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session) throw new Error("Your session has expired. Sign in again.");
    const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!baseUrl || !publicKey) throw new Error("Marketplace connection is not configured.");
    const response = await fetch(`${baseUrl}/functions/v1/bypassservice-orders`, {
      method: "POST",
      headers: {
        apikey: publicKey,
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
        ...(typeof payload.idempotency_key === "string" ? { "Idempotency-Key": payload.idempotency_key } : {}),
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const result = await response.json() as OrderState & { error?: string };
    if (!response.ok || !result.order_id) throw new Error(result.error ?? "The purchase could not be completed.");
    return result;
  }, []);

  async function buyService(item: ProviderService, expectedAmountKobo: number) {
    const type = isUsaCatalogue ? `usa${server}` : "global";
    const key = `${type}:${country}:${item.id}`;
    setBuyingKey(key);
    setError("");
    try {
      const idempotencyKey = purchaseKeys[key] ?? crypto.randomUUID();
      if (!purchaseKeys[key]) setPurchaseKeys((current) => ({ ...current, [key]: idempotencyKey }));
      const result = await runOrderAction({
        action: "buy",
        service_id: Number(item.id),
        type,
        ...(type === "global" ? { country } : {}),
        expected_amount_kobo: expectedAmountKobo,
        idempotency_key: idempotencyKey,
      });
      setOrders((current) => ({ ...current, [key]: result }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Purchase failed. Please try again.");
    } finally {
      setBuyingKey(null);
    }
  }

  async function refreshOrder(item: ProviderService, action: "status" | "cancel") {
    const type = isUsaCatalogue ? `usa${server}` : "global";
    const key = `${type}:${country}:${item.id}`;
    const order = orders[key];
    if (!order) return;
    setBuyingKey(key);
    setError("");
    try {
      const result = await runOrderAction({ action, order_id: order.order_id });
      setOrders((current) => ({ ...current, [key]: { ...order, ...result } }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this order.");
    } finally {
      setBuyingKey(null);
    }
  }

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    supabase.from("marketplace_settings").select("default_markup_percent").eq("singleton", true).maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data) setDefaultMarkup(Number(data.default_markup_percent ?? 15));
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setCountryLoading(true);
    setError("");
    const params = new URLSearchParams({ action: "countries", type: "global" });
    requestProvider(params)
      .then((result) => {
        if (cancelled) return;
        const rows = Array.isArray(result.data)
          ? result.data.filter((item) => typeof item?.name === "string")
          : [];
        setCountries(rows);
        if (rows.length === 0) setError("The provider has not returned any countries.");
      })
      .catch((reason: Error) => { if (!cancelled) setError(reason.message); })
      .finally(() => { if (!cancelled) setCountryLoading(false); });
    return () => { cancelled = true; };
  }, [requestProvider]);

  useEffect(() => {
    if (!country) {
      setServices([]);
      setExchangeRate(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    const isUsaCatalogue = country === USA_CATALOGUE;
    const params = new URLSearchParams({
      action: "services",
      type: isUsaCatalogue ? `usa${server}` : "global",
    });
    if (!isUsaCatalogue) params.set("country", country);
    const catalogueType = isUsaCatalogue ? `usa${server}` : "global";
    const displayCountry = isUsaCatalogue ? "United States (USA)" : country;
    const supabase = createClient();
    Promise.all([
      requestProvider(params),
      supabase.from("provider_price_rules").select("provider_service_id,markup_percent,is_active")
        .eq("provider_code", "bypassservice").eq("catalogue_type", catalogueType).eq("country_name", displayCountry),
    ])
      .then(([result, rulesResult]) => {
        if (cancelled) return;
        setServices(Array.isArray(result.data)
          ? result.data.filter((item) => item && item.id !== undefined && item.name)
          : []);
        setExchangeRate(result.exchange_rate ?? null);
        setPriceRules(rulesResult.data ?? []);
      })
      .catch((reason: Error) => {
        if (!cancelled) {
          setServices([]);
          setExchangeRate(null);
          setPriceRules([]);
          setError(reason.message);
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [country, server, requestProvider]);

  const isUsaCatalogue = country === USA_CATALOGUE;
  const displayCountry = isUsaCatalogue ? "United States (USA)" : country;
  const serverServices = useMemo(
    () => isUsaCatalogue ? services.filter((item) => String(item.server ?? server) === server) : services.filter((item) => !item.server || String(item.server) === server),
    [services, server, isUsaCatalogue],
  );
  const availableServices = serverServices.filter((item) => {
    const rule = priceRules.find((entry) => entry.provider_service_id === String(item.id));
    return rule?.is_active !== false;
  });
  const visibleServices = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return availableServices;
    return availableServices.filter((item) =>
      item.name.toLowerCase().includes(query) ||
      String(item.service_code ?? "").toLowerCase().includes(query),
    );
  }, [availableServices, search]);


  return (
    <section className="admin-panel provider-catalogue">
      <div className="admin-panel-heading">
        <div>
          <h2>Choose a verification service</h2>
          <p>Select your destination, then choose the provider server.</p>
        </div>
        <span>{loading ? "Refreshing…" : country ? `${availableServices.length} available services · Server ${server}` : `${countries.length} countries`}</span>
      </div>

      <div className="catalogue-controls">
        <label>1. Choose country
          <select value={country} onChange={(event) => { setCountry(event.target.value); setSearch(""); }} disabled={countryLoading}>
            <option value="">{countryLoading ? "Loading countries…" : "Select a country"}</option>
            <option value={USA_CATALOGUE}>United States (USA)</option>
            {countries.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </select>
        </label>
        <label>2. Choose server
          <select value={server} onChange={(event) => setServer(event.target.value)} disabled={!country}>
            {serverOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <label className="catalogue-search">3. Find service
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search WhatsApp, Telegram…" disabled={!country} />
        </label>
      </div>

      {country && exchangeRate && (
        <div className="catalogue-rate-note">
          <span>Live prices in Nigerian naira (₦)</span>
        </div>
      )}
      {country && !loading && services.length > 0 && !exchangeRate && (
        <p className="catalogue-error" role="status">The live exchange rate is temporarily unavailable. Prices are not estimated; please try again shortly.</p>
      )}
      {error && <p className="catalogue-error" role="alert">{error}</p>}
      {loading ? <p className="admin-empty"><span className="ba-thinking-dots" /> Loading approved services and customer prices for {displayCountry}…</p> :
        visibleServices.length > 0 ? (
          <div className="customer-service-grid">
            {visibleServices.map((item) => {
              const usd = Number(item.price);
              const supplierNaira = exchangeRate && Number.isFinite(usd) ? usd * exchangeRate.ngn_per_usd : null;
              const rule = priceRules.find((entry) => entry.provider_service_id === String(item.id));
              const markup = rule?.markup_percent ?? defaultMarkup;
              const supplierKobo = supplierNaira === null ? null : Math.ceil(supplierNaira * 100);
              const naira = supplierKobo === null ? null : Math.ceil(supplierKobo * (1 + markup / 100)) / 100;
              const serviceKey = `${isUsaCatalogue ? `usa${server}` : "global"}:${country}:${item.id}`;
              const order = orders[serviceKey];
              const isBuying = buyingKey === serviceKey;
              return (
                <article className="customer-service-card" key={`${item.id}-${item.server ?? "default"}`}>
                  <div className="customer-service-icon">{item.name.trim().slice(0, 1).toUpperCase()}</div>
                  <div className="customer-service-info">
                    <h3>{item.name}</h3>
                    <p>{displayCountry} · Server {server}</p>
                  </div>
                  <div className="customer-service-action">
                    <strong className="customer-service-naira">{naira === null ? "—" : formatNaira(naira)}</strong>
                    <span className="customer-service-usd">Secure checkout · Instant number delivery</span>
                    <span className="service-pending">{isUsaCatalogue ? "Live USA number · SMS verification" : "Global number · SMS verification"}</span>
                    <button type="button" disabled={naira === null || isBuying || Boolean(order)} onClick={() => void buyService(item, Math.round((naira ?? 0) * 100))}>
                      {isBuying ? "Processing…" : "Buy now"}
                    </button>
                    {order && (
                      <div className="customer-order-status" aria-live="polite">
                        <strong>{order.number ?? (order.pending_confirmation ? "Purchase pending confirmation" : order.status)}</strong>
                        <span>{order.pending_confirmation ? "Your wallet reservation is held while the provider confirms the request. Do not buy again." : `Order status: ${order.status}`}</span>
                        {order.code && <strong>SMS code: {order.code}</strong>}
                        {order.refunded && <span>Your wallet has been refunded.</span>}
                        {order.provider_order_id && order.status === "pending" && (
                          <div className="customer-order-actions">
                            <button type="button" disabled={isBuying} onClick={() => void refreshOrder(item, "status")}>Check SMS</button>
                            <button type="button" disabled={isBuying} onClick={() => void refreshOrder(item, "cancel")}>Cancel order</button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : country && !error && !loading ? <p className="admin-empty">No services are currently available on Server {server} for {displayCountry}.</p> :
          !country && !countryLoading && !error ? <p className="admin-empty">Choose a country to load its available services and prices.</p> : null}

      <p className="catalogue-disclaimer">All approved services in the live USA and global catalogues can be purchased using secure wallet reservation, live supplier price verification, and the admin-set markup percentage.</p>
    </section>
  );
}
