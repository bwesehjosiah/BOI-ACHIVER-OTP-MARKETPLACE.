"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Service = { id: string | number; name: string; price: string | number; server?: string | number; service_code?: string };
type Country = { name: string };
type Rule = { id: string; provider_service_id: string; service_name: string; markup_percent: number | null; customer_price_kobo: number | null; is_active: boolean };
type Rate = { ngn_per_usd: number; updated_at: string; source: string };
type ApiResult = { ok: boolean; data: unknown; exchange_rate?: Rate | null; error?: string };

const USA = "__USA_CATALOGUE__";
const fmtNaira = (n: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const fmtUsd = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 4 }).format(n);

export default function ProviderApprovals() {
  const supabase = useMemo(() => createClient(), []);
  const [country, setCountry] = useState("");
  const [server, setServer] = useState("1");
  const [countries, setCountries] = useState<Country[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const [rate, setRate] = useState<Rate | null>(null);
  const [defaultMarkup, setDefaultMarkup] = useState(15);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [countryLoading, setCountryLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [markupValues, setMarkupValues] = useState<Record<string, string>>({});
  const [fixedValues, setFixedValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const catalogueType = country === USA ? "usa" + server : "global";
  const displayCountry = country === USA ? "United States (USA)" : country;

  const requestProvider = useCallback(async (params: URLSearchParams): Promise<ApiResult> => {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session) throw new Error("Your admin session has expired. Sign in again.");
    const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!baseUrl || !publicKey) throw new Error("Marketplace API configuration is missing.");
    const response = await fetch(`${baseUrl}/functions/v1/bypassservice-api?${params.toString()}`, {
      method: "GET",
      headers: { apikey: publicKey, Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    });
    const result = await response.json() as ApiResult;
    if (!response.ok || !result.ok) throw new Error(result.error ?? "Provider catalogue could not be loaded.");
    return result;
  }, [supabase]);

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from("marketplace_settings").select("default_markup_percent").eq("singleton", true).maybeSingle(),
      requestProvider(new URLSearchParams({ action: "countries", type: "global" })),
    ]).then(([settings, result]) => {
      if (!active) return;
      if (settings.data) setDefaultMarkup(Number(settings.data.default_markup_percent ?? 15));
      const rows = Array.isArray(result.data) ? result.data.filter((item) => typeof item?.name === "string") as Country[] : [];
      setCountries(rows);
    }).catch((reason: Error) => { if (active) setError(reason.message); }).finally(() => { if (active) setCountryLoading(false); });
    return () => { active = false; };
  }, [requestProvider, supabase]);

  useEffect(() => {
    if (!country) { setServices([]); setRules([]); setRate(null); return; }
    let active = true;
    setLoading(true); setError(""); setNotice("");
    const params = new URLSearchParams({ action: "services", type: catalogueType });
    if (country !== USA) params.set("country", country);
    Promise.all([
      requestProvider(params),
      supabase.from("provider_price_rules").select("id,provider_service_id,service_name,markup_percent,customer_price_kobo,is_active").eq("provider_code", "bypassservice").eq("catalogue_type", catalogueType).eq("country_name", displayCountry),
    ]).then(([result, ruleResult]) => {
      if (!active) return;
      const rows = Array.isArray(result.data) ? result.data.filter((item) => item && item.id !== undefined && item.name) as Service[] : [];
      const filtered = country === USA ? rows.filter((item) => String(item.server ?? server) === server) : rows.filter((item) => !item.server || String(item.server) === server);
      setServices(filtered);
      setRate(result.exchange_rate ?? null);
      setRules(ruleResult.data ?? []);
    }).catch((reason: Error) => { if (active) { setServices([]); setRules([]); setRate(null); setError(reason.message); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [country, server, catalogueType, displayCountry, requestProvider, supabase]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? services.filter((item) => item.name.toLowerCase().includes(q) || String(item.service_code ?? "").toLowerCase().includes(q)) : services;
  }, [services, search]);

  function ruleFor(service: Service) {
    return rules.find((rule) => rule.provider_service_id === String(service.id));
  }

  async function save(service: Service) {
    const id = String(service.id);
    if (!rate || !Number.isFinite(Number(service.price))) { setError("A live exchange rate and valid supplier price are required before approving this service."); return; }
    const fixedText = (fixedValues[id] ?? "").trim();
    const markupText = (markupValues[id] ?? String(defaultMarkup)).trim();
    const fixed = fixedText === "" ? null : Number(fixedText);
    const markup = fixed === null ? Number(markupText) : null;
    if ((fixed !== null && (!Number.isFinite(fixed) || fixed < 0 || fixed > 100000000)) || (markup !== null && (!Number.isFinite(markup) || markup < 0 || markup > 1000))) {
      setError("Enter a valid fixed NGN price or markup percentage."); return;
    }
    setSavingId(id); setError(""); setNotice("");
    const { error: saveError } = await supabase.from("provider_price_rules").upsert({
      provider_code: "bypassservice",
      provider_service_id: id,
      catalogue_type: catalogueType,
      country_name: displayCountry,
      service_name: service.name,
      markup_percent: markup,
      customer_price_kobo: fixed === null ? null : Math.round(fixed * 100),
      is_active: true,
      updated_at: new Date().toISOString(),
    }, { onConflict: "provider_code,provider_service_id,catalogue_type,country_name" });
    if (saveError) setError(saveError.message);
    else {
      setNotice(`${service.name} approved and published to the customer catalogue.`);
      const { data } = await supabase.from("provider_price_rules").select("id,provider_service_id,service_name,markup_percent,customer_price_kobo,is_active").eq("provider_code", "bypassservice").eq("catalogue_type", catalogueType).eq("country_name", displayCountry);
      setRules(data ?? []);
    }
    setSavingId(null);
  }

  async function pause(service: Service) {
    const rule = ruleFor(service);
    if (!rule) return;
    setSavingId(String(service.id)); setError(""); setNotice("");
    const { error: updateError } = await supabase.from("provider_price_rules").update({ is_active: false, updated_at: new Date().toISOString() }).eq("id", rule.id);
    if (updateError) setError(updateError.message);
    else { setRules((current) => current.map((item) => item.id === rule.id ? { ...item, is_active: false } : item)); setNotice(`${service.name} removed from the customer catalogue.`); }
    setSavingId(null);
  }

  return (
    <section className="admin-panel ba-provider-approvals" id="provider-approvals">
      <div className="admin-panel-heading"><div><h2>Provider catalogue & price approvals</h2><p>Review every returned provider service and supplier price. Only services you approve appear in the customer catalogue.</p></div><span>{loading ? "Loading…" : `${visible.length} prices`}</span></div>
      <div className="catalogue-controls">
        <label>1. Destination<select value={country} onChange={(event) => { setCountry(event.target.value); setSearch(""); }} disabled={countryLoading}><option value="">{countryLoading ? "Loading countries…" : "Choose destination"}</option><option value={USA}>United States (USA)</option>{countries.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
        <label>2. Server<select value={server} onChange={(event) => setServer(event.target.value)} disabled={!country}><option value="1">Server 1</option><option value="2">Server 2</option><option value="3">Server 3</option></select></label>
        <label className="catalogue-search">3. Search prices<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search WhatsApp, Telegram…" disabled={!country} /></label>
      </div>
      {rate && country && <div className="catalogue-rate-note"><span>Live supplier conversion</span><span>1 USD = {fmtNaira(rate.ngn_per_usd)} · {new Date(rate.updated_at).toLocaleString("en-NG")}</span></div>}
      {error && <p className="service-feedback error" role="alert">{error}</p>}
      {notice && <p className="service-feedback success" role="status">{notice}</p>}
      {loading ? <p className="admin-empty">Loading provider services and all current prices…</p> : visible.length ? (
        <div className="ba-approval-grid">
          {visible.map((service) => {
            const rule = ruleFor(service);
            const supplierNaira = rate ? Number(service.price) * rate.ngn_per_usd : null;
            const markup = markupValues[String(service.id)] ?? (rule?.markup_percent !== null && rule?.markup_percent !== undefined ? String(rule.markup_percent) : String(defaultMarkup));
            const fixed = fixedValues[String(service.id)] ?? (rule?.customer_price_kobo !== null && rule?.customer_price_kobo !== undefined ? (Number(rule.customer_price_kobo) / 100).toFixed(2) : "");
            const customerPrice = fixed.trim() !== "" ? Number(fixed) : supplierNaira === null ? null : supplierNaira * (1 + Number(markup || 0) / 100);
            return <article className="ba-approval-card" key={String(service.id)}>
              <div className="ba-approval-card-head"><div><h3>{service.name}</h3><small>ID {service.id} · {displayCountry} · {catalogueType === "global" ? "Global" : "Server " + server}</small></div><span className={rule?.is_active ? "admin-tag active" : "admin-tag"}>{rule?.is_active ? "Approved" : "Not approved"}</span></div>
              <div className="ba-approval-prices"><div><small>Supplier</small><strong>{fmtUsd(Number(service.price))}</strong></div><div><small>Converted base</small><strong>{supplierNaira === null ? "Rate unavailable" : fmtNaira(supplierNaira)}</strong></div></div>
              <div className="ba-approval-edit"><label>Markup (%)<input type="number" min="0" max="1000" step="0.01" value={markup} onChange={(event) => setMarkupValues((current) => ({ ...current, [String(service.id)]: event.target.value }))} /></label><label>Fixed customer price (NGN)<input type="number" min="0" step="0.01" placeholder="Optional override" value={fixed} onChange={(event) => setFixedValues((current) => ({ ...current, [String(service.id)]: event.target.value }))} /></label></div>
              <div className="ba-approval-total"><small>Customer price preview</small><strong>{customerPrice === null || !Number.isFinite(customerPrice) ? "—" : fmtNaira(customerPrice)}</strong></div>
              <div className="ba-approval-actions"><button type="button" className="service-save-button" disabled={savingId === String(service.id) || !rate} onClick={() => void save(service)}>{savingId === String(service.id) ? "Processing…" : rule?.is_active ? "Update approved price" : "Approve for customers"}</button>{rule?.is_active && <button type="button" className="ba-approval-pause" disabled={savingId === String(service.id)} onClick={() => void pause(service)}>Pause</button>}</div>
            </article>;
          })}
        </div>
      ) : country && !error ? <p className="admin-empty">No provider prices were returned for this destination and server.</p> : !country ? <p className="admin-empty">Choose a destination and server to load the complete provider price list.</p> : null}
      <p className="service-form-note">Approving a price publishes the service to the customer catalogue. Actual paid checkout remains disabled until Flutterwave merchant verification, payment confirmation, and provider purchase safeguards are completed.</p>
    </section>
  );
}
