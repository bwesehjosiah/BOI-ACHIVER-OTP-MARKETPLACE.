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

const providerTypes = [
  { value: "usa1", label: "USA Temp · Route 1" },
  { value: "usa2", label: "USA Temp · Route 2" },
  { value: "usa3", label: "USA Temp · Route 3" },
  { value: "global", label: "Global temporary numbers" },
  { value: "longterm", label: "Long-term numbers" },
] as const;

const longTermProducts = [
  { value: "usa-1d", label: "USA · 1 day" },
  { value: "usa-3d", label: "USA · 3 days" },
  { value: "usa-7d", label: "USA · 7 days" },
  { value: "usa-14d", label: "USA · 14 days" },
  { value: "usa-30d", label: "USA · 30 days" },
  { value: "dedicated", label: "USA · Dedicated line" },
  { value: "global", label: "Global · Long-term" },
] as const;

function moneyUsd(value: string | number) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(amount);
}

export default function ProviderCatalogue() {
  const [type, setType] = useState<string>("usa1");
  const [product, setProduct] = useState<string>("usa-1d");
  const [country, setCountry] = useState("");
  const [countries, setCountries] = useState<ProviderCountry[]>([]);
  const [services, setServices] = useState<ProviderService[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [countryLoading, setCountryLoading] = useState(false);
  const [error, setError] = useState("");

  const needsCountry = type === "global" || (type === "longterm" && product === "global");

  const requestProvider = useCallback(async (params: URLSearchParams) => {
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
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.error ?? "Could not load the provider catalogue.");
    return result.data;
  }, []);

  useEffect(() => {
    if (!needsCountry) return;
    let cancelled = false;
    setCountryLoading(true);
    setError("");
    const params = new URLSearchParams({ action: "countries", type: type === "longterm" ? "longterm" : "global" });
    requestProvider(params)
      .then((data) => {
        if (cancelled) return;
        const rows = Array.isArray(data) ? data.filter((item) => typeof item?.name === "string") : [];
        setCountries(rows);
        setCountry((current) => rows.some((item: ProviderCountry) => item.name === current) ? current : (rows[0]?.name ?? ""));
        if (rows.length === 0) setError("The provider has not returned any countries for this catalogue.");
      })
      .catch((reason: Error) => { if (!cancelled) setError(reason.message); })
      .finally(() => { if (!cancelled) setCountryLoading(false); });
    return () => { cancelled = true; };
  }, [needsCountry, type, requestProvider]);

  useEffect(() => {
    if (needsCountry && !country) {
      setServices([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ action: "services", type });
    if (type === "longterm") params.set("product", product);
    if (needsCountry) params.set("country", country);
    requestProvider(params)
      .then((data) => {
        if (cancelled) return;
        setServices(Array.isArray(data) ? data.filter((item) => item && item.id !== undefined && item.name) : []);
      })
      .catch((reason: Error) => { if (!cancelled) { setServices([]); setError(reason.message); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [type, product, country, needsCountry, requestProvider]);

  const visibleServices = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return services;
    return services.filter((item) => item.name.toLowerCase().includes(query) || String(item.service_code ?? "").toLowerCase().includes(query));
  }, [services, search]);

  return (
    <section className="admin-panel provider-catalogue">
      <div className="admin-panel-heading">
        <div>
          <h2>Choose a verification service</h2>
          <p>Browse services available from the connected provider.</p>
        </div>
        <span>{loading ? "Refreshing…" : `${services.length} services`}</span>
      </div>

      <div className="catalogue-controls">
        <label>Number product
          <select value={type} onChange={(event) => setType(event.target.value)}>
            {providerTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        {type === "longterm" && <label>Duration / product
          <select value={product} onChange={(event) => setProduct(event.target.value)}>
            {longTermProducts.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>}
        {needsCountry && <label>Country
          <select value={country} onChange={(event) => setCountry(event.target.value)} disabled={countryLoading || countries.length === 0}>
            {countries.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </select>
        </label>}
        <label className="catalogue-search">Find service
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search WhatsApp, Telegram…" />
        </label>
      </div>

      {error && <p className="catalogue-error" role="alert">{error}</p>}
      {loading ? <p className="admin-empty">Loading available verification services…</p> :
        visibleServices.length > 0 ? (
          <div className="customer-service-grid">
            {visibleServices.map((item) => (
              <article className="customer-service-card" key={`${item.id}-${item.server ?? "default"}`}>
                <div className="customer-service-icon">{item.name.trim().slice(0, 1).toUpperCase()}</div>
                <div className="customer-service-info">
                  <h3>{item.name}</h3>
                  <p>Provider service · {type.toUpperCase()}</p>
                </div>
                <div className="customer-service-action">
                  <span className="service-pending">Preparing</span>
                  <button type="button" disabled>Order number</button>
                </div>
              </article>
            ))}
          </div>
        ) : !error ? <p className="admin-empty">No services were returned for this selection.</p> : null}

      <p className="catalogue-disclaimer">Services are displayed for browsing. Number ordering and OTP delivery will be activated after customer pricing, payment verification and provider purchase safeguards are completed. Browsing does not spend provider wallet funds.</p>
    </section>
  );
}
