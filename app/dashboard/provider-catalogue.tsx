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
type ExchangeRate = {
  ngn_per_usd: number;
  updated_at: string;
  source: string;
};
type PriceRule = { provider_service_id: string; catalogue_type: string; country_name: string; markup_percent: number | null; customer_price_kobo: number | null; };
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

function formatUsd(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(amount);
}

export default function ProviderCatalogue() {
  const [country, setCountry] = useState("");
  const [server, setServer] = useState("1");
  const [countries, setCountries] = useState<ProviderCountry[]>([]);
  const [services, setServices] = useState<ProviderService[]>([]);
  const [exchangeRate, setExchangeRate] = useState<ExchangeRate | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [countryLoading, setCountryLoading] = useState(false);
  const [error, setError] = useState("");
  const [defaultMarkup, setDefaultMarkup] = useState(15);
  const [pricingLoaded, setPricingLoaded] = useState(false);
  const [pricingLoaded, setPricingLoaded] = useState(false);
  const [priceRules, setPriceRules] = useState<PriceRule[]>([]);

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

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    Promise.all([
      supabase.from("marketplace_settings").select("default_markup_percent").eq("singleton", true).maybeSingle(),
      supabase.from("provider_price_rules").select("provider_service_id, catalogue_type, country_name, markup_percent, customer_price_kobo").eq("is_active", true),
    ]).then(([settings, rules]) => {
      if (cancelled) return;
      if (settings.data) setDefaultMarkup(Number(settings.data.default_markup_percent ?? 15));
      if (rules.data) setPriceRules(rules.data as PriceRule[]);
      setPricingLoaded(true);
    }).catch(() => { if (!cancelled) setPricingLoaded(true); });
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
    requestProvider(params)
      .then((result) => {
        if (cancelled) return;
        setServices(Array.isArray(result.data)
          ? result.data.filter((item) => item && item.id !== undefined && item.name)
          : []);
        setExchangeRate(result.exchange_rate ?? null);
      })
      .catch((reason: Error) => {
        if (!cancelled) {
          setServices([]);
          setExchangeRate(null);
          setError(reason.message);
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [country, server, requestProvider]);

  const isUsaCatalogue = country === USA_CATALOGUE;
  const displayCountry = isUsaCatalogue ? "United States (USA)" : country;
  const serverServices = useMemo(
    () => isUsaCatalogue ? services : services.filter((item) => String(item.server ?? "") === server),
    [services, server, isUsaCatalogue],
  );
  const catalogueType = isUsaCatalogue ? "usa" + server : "global";
  const approvedServices = useMemo(() => serverServices.filter((item) =>
    priceRules.some((rule) =>
      rule.provider_service_id === String(item.id) &&
      rule.catalogue_type === catalogueType &&
      rule.country_name.toLowerCase() === displayCountry.toLowerCase()
    )
  ), [serverServices, priceRules, catalogueType, displayCountry]);
  const visibleServices = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return approvedServices;
    return approvedServices.filter((item) =>
      item.name.toLowerCase().includes(query) ||
      String(item.service_code ?? "").toLowerCase().includes(query),
    );
  }, [approvedServices, search]);

  const rateUpdated = exchangeRate?.updated_at
    ? new Date(exchangeRate.updated_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })
    : "";

  return (
    <section className="admin-panel provider-catalogue">
      <div className="admin-panel-heading">
        <div>
          <h2>Choose a verification service</h2>
          <p>Select your destination, then choose the provider server.</p>
        </div>
        <span>{loading ? "Refreshing…" : country ? `${serverServices.length} services · Server ${server}` : `${countries.length} countries`}</span>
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
          <span>Live supplier prices converted to NGN</span>
          <span>1 USD = {formatNaira(exchangeRate.ngn_per_usd)} · Updated {rateUpdated}</span>
        </div>
      )}
      {country && !loading && services.length > 0 && !exchangeRate && (
        <p className="catalogue-error" role="status">The live exchange rate is temporarily unavailable. Prices are not estimated; please try again shortly.</p>
      )}
      {error && <p className="catalogue-error" role="alert">{error}</p>}
      {loading || (country && !pricingLoaded) ? <p className="admin-empty"><span className="ba-thinking-dots" /> Loading approved services and customer prices for {displayCountry}…</p> :
        visibleServices.length > 0 ? (
          <div className="customer-service-grid">
            {visibleServices.map((item) => {
              const usd = Number(item.price);
              const supplierNaira = exchangeRate && Number.isFinite(usd) ? usd * exchangeRate.ngn_per_usd : null;
              const catalogueType = isUsaCatalogue ? "usa" + server : "global";
              const rule = priceRules.find((candidate) =>
                candidate.provider_service_id === String(item.id) &&
                candidate.catalogue_type === catalogueType &&
                candidate.country_name.toLowerCase() === displayCountry.toLowerCase()
              );
              const markup = rule?.markup_percent === null || rule?.markup_percent === undefined
                ? defaultMarkup
                : Number(rule.markup_percent);
              const naira = rule?.customer_price_kobo !== null && rule?.customer_price_kobo !== undefined
                ? Number(rule.customer_price_kobo) / 100
                : supplierNaira === null ? null : supplierNaira * (1 + markup / 100);
              return (
                <article className="customer-service-card" key={`${item.id}-${item.server ?? "default"}`}>
                  <div className="customer-service-icon">{item.name.trim().slice(0, 1).toUpperCase()}</div>
                  <div className="customer-service-info">
                    <h3>{item.name}</h3>
                    <p>{displayCountry} · Server {server}</p>
                    <span className="customer-service-usd">{formatUsd(Number.isFinite(usd) ? usd : 0)} supplier price</span>
                    {supplierNaira !== null && <span className="customer-service-usd">{formatNaira(supplierNaira)} converted base price</span>}
                  </div>
                  <div className="customer-service-action">
                    <strong className="customer-service-naira">{naira === null ? "—" : formatNaira(naira)}</strong>
                    <span className="customer-service-usd">{rule?.customer_price_kobo !== null && rule?.customer_price_kobo !== undefined ? "Admin fixed price" : "Includes " + markup.toFixed(2) + "% marketplace markup"}</span>
                    <span className="service-pending">Admin approved · checkout pending</span>
                    <button type="button" disabled>Purchase coming soon</button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : country && !error && !loading ? <p className="admin-empty">No services are available on Server {server} for {displayCountry}.</p> :
          !country && !countryLoading && !error ? <p className="admin-empty">Choose a country to load its available services and prices.</p> : null}

      <p className="catalogue-disclaimer">Only services explicitly approved by BOI ACHIVER admin are displayed. Prices use the current supplier price and NGN exchange rate with the approved markup or fixed price. Paid checkout remains disabled until payment verification and provider purchase safeguards are ready.</p>
    </section>
  );
}
