import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createService, updateService } from "./actions";

export const dynamic = "force-dynamic";

function nairaFromKobo(value: number | string | null | undefined) {
  const amount = Number(value ?? 0) / 100;
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(amount);
}

function dateLabel(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function Metric({ label, value, note }: { label: string; value: string | number; note: string }) {
  return (
    <article className="admin-metric">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

function searchParamsMessage() {
  return (
    <>
      <p className="service-form-note" aria-live="polite">
        {typeof window === "undefined" ? "" : ""}
      </p>
    </>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ service?: string; service_error?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=%2Fadmin");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") redirect("/account?access=denied");

  const [
    customersCount,
    servicesCount,
    ordersCount,
    transactionsCount,
    paymentEventsCount,
    customersResult,
    servicesResult,
    ordersResult,
    transactionsResult,
    paymentEventsResult,
  ] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "customer"),
    supabase.from("services").select("id", { count: "exact", head: true }),
    supabase.from("otp_orders").select("id", { count: "exact", head: true }),
    supabase.from("wallet_transactions").select("id", { count: "exact", head: true }),
    supabase.from("payment_events").select("id", { count: "exact", head: true }),
    supabase.from("profiles").select("id, display_name, role, created_at").eq("role", "customer").order("created_at", { ascending: false }).limit(8),
    supabase.from("services").select("id, name, country_code, price_kobo, is_active, provider_code").order("created_at", { ascending: false }).limit(100),
    supabase.from("otp_orders").select("id, status, amount_kobo, currency, created_at").order("created_at", { ascending: false }).limit(8),
    supabase.from("wallet_transactions").select("id, type, amount_kobo, status, reference, created_at").order("created_at", { ascending: false }).limit(8),
    supabase.from("payment_events").select("id, provider, event_type, verified, created_at").order("created_at", { ascending: false }).limit(6),
  ]);

  const queryErrors = [
    customersCount.error, servicesCount.error, ordersCount.error,
    transactionsCount.error, paymentEventsCount.error, customersResult.error,
    servicesResult.error, ordersResult.error, transactionsResult.error, paymentEventsResult.error,
  ].filter(Boolean);

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <Link className="admin-brand" href="/">BOI ACHIVER <span>ADMIN</span></Link>
        <div className="admin-top-actions">
          <span className="admin-live"><i /> ADMIN SESSION</span>
          <Link href="/account" className="admin-account-link">My account</Link>
        </div>
      </header>

      <div className="admin-layout">
        <aside className="admin-sidebar">
          <p className="admin-side-label">WORKSPACE</p>
          <a className="admin-side-link active" href="#overview">Overview</a>
          <a className="admin-side-link" href="#customers">Customers</a>
          <a className="admin-side-link" href="#services">Services</a>
          <a className="admin-side-link" href="#orders">Orders</a>
          <a className="admin-side-link" href="#transactions">Transactions</a>
          <a className="admin-side-link" href="#payments">Payment events</a>
          <div className="admin-sidebar-note">
            <strong>Protected workspace</strong>
            <span>Only accounts assigned the admin role can view this dashboard.</span>
          </div>
        </aside>

        <section className="admin-content" id="overview">
          <div className="admin-heading">
            <div>
              <p className="admin-eyebrow">CONTROL CENTER / OVERVIEW</p>
              <h1>Marketplace overview</h1>
              <p>Monitor platform activity and operational readiness.</p>
            </div>
            <span className="admin-readonly">READ-ONLY MONITORING</span>
          </div>

          {queryErrors.length > 0 && (
            <div className="admin-warning" role="status">
              Some dashboard data could not be loaded. Check database permissions and migration status before relying on these figures.
            </div>
          )}

          <div className="admin-metrics">
            <Metric label="CUSTOMERS" value={customersCount.count ?? "—"} note="Registered customer profiles" />
            <Metric label="SERVICES" value={servicesCount.count ?? "—"} note="Catalogue entries" />
            <Metric label="OTP ORDERS" value={ordersCount.count ?? "—"} note="Recorded order activity" />
            <Metric label="WALLET RECORDS" value={transactionsCount.count ?? "—"} note="Transaction ledger entries" />
            <Metric label="PAYMENT EVENTS" value={paymentEventsCount.count ?? "—"} note="Provider webhook records" />
          </div>

          <section className="admin-panel" id="customers">
            <div className="admin-panel-heading"><div><h2>Recent customers</h2><p>Latest registered customer profiles</p></div><span>{customersResult.data?.length ?? 0} shown</span></div>
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Customer</th><th>Account ID</th><th>Joined</th><th>Role</th></tr></thead><tbody>
              {(customersResult.data ?? []).map((customer) => <tr key={customer.id}><td>{customer.display_name || "Unnamed customer"}</td><td className="admin-mono">{customer.id.slice(0, 8)}…</td><td>{dateLabel(customer.created_at)}</td><td><span className="admin-tag">Customer</span></td></tr>)}
              {(!customersResult.data || customersResult.data.length === 0) && <tr><td colSpan={4} className="admin-empty">No customer profiles yet.</td></tr>}
            </tbody></table></div>
          </section>

          <section className="admin-panel" id="services">
            <div className="admin-panel-heading"><div><h2>Service catalogue</h2><p>Manage provider-linked catalogue entries. New services start inactive.</p></div><span>{servicesResult.data?.length ?? 0} shown</span></div>
            {params.service === "created" && <p className="service-feedback success">Service created as inactive.</p>}
            {params.service === "updated" && <p className="service-feedback success">Service changes saved.</p>}
            {params.service_error && <p className="service-feedback error">Could not save the service. Check each field and ensure the provider, service ID and country combination is unique.</p>}
            <form action={createService} className="service-create-form">
              <h3>Add a service</h3>
              <div className="service-form-grid">
                <label>Provider code<input name="provider_code" required maxLength={40} placeholder="approved_provider" /></label>
                <label>Provider service ID<input name="provider_service_id" required maxLength={120} placeholder="Provider's exact service ID" /></label>
                <label>Service name<input name="name" required minLength={2} maxLength={100} placeholder="Service name" /></label>
                <label>Country code<input name="country_code" required minLength={2} maxLength={2} placeholder="NG" /></label>
                <label>Price (NGN)<input name="price_naira" required inputMode="decimal" pattern="[0-9]+(\\.[0-9]{1,2})?" placeholder="500.00" /></label>
              </div>
              <p className="service-form-note">Prices are stored in kobo. Newly created services are inactive until you review and activate them.</p>
              <button className="service-save-button" type="submit">Add inactive service</button>
            </form>
            <div className="admin-table-wrap"><table className="admin-table service-admin-table"><thead><tr><th>Service details</th><th>Provider</th><th>Country</th><th>Price (NGN)</th><th>Availability</th><th>Save changes</th></tr></thead><tbody>
              {(servicesResult.data ?? []).map((service) => <tr key={service.id}><td colSpan={6}>
                <form action={updateService} className="service-edit-form">
                  <input type="hidden" name="service_id" value={service.id} />
                  <label>Service<input name="name" required minLength={2} maxLength={100} defaultValue={service.name} /></label>
                  <label>Provider<input name="provider_code" required maxLength={40} defaultValue={service.provider_code} /></label>
                  <label>Provider service ID<input name="provider_service_id" required maxLength={120} defaultValue={service.provider_service_id} /></label>
                  <label>Country<input name="country_code" required minLength={2} maxLength={2} defaultValue={service.country_code} /></label>
                  <label>Price (NGN)<input name="price_naira" required inputMode="decimal" defaultValue={(Number(service.price_kobo) / 100).toFixed(2)} /></label>
                  <label>Availability<select name="is_active" defaultValue={service.is_active ? "true" : "false"}><option value="false">Inactive</option><option value="true">Active</option></select></label>
                  <button className="service-save-button" type="submit">Save</button>
                </form>
              </td></tr>)}
              {(!servicesResult.data || servicesResult.data.length === 0) && <tr><td colSpan={6} className="admin-empty">No services have been configured. Add your first approved provider service above.</td></tr>}
            </tbody></table></div>
          </section>

          <section className="admin-panel" id="orders">
            <div className="admin-panel-heading"><div><h2>Recent orders</h2><p>Order records only; OTP fulfilment remains disabled</p></div><span>{ordersResult.data?.length ?? 0} shown</span></div>
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Status</th><th>Amount</th><th>Created</th></tr></thead><tbody>
              {(ordersResult.data ?? []).map((order) => <tr key={order.id}><td className="admin-mono">{order.id.slice(0, 8)}…</td><td><span className="admin-tag">{order.status}</span></td><td>{nairaFromKobo(order.amount_kobo)}</td><td>{dateLabel(order.created_at)}</td></tr>)}
              {(!ordersResult.data || ordersResult.data.length === 0) && <tr><td colSpan={4} className="admin-empty">No order records yet.</td></tr>}
            </tbody></table></div>
          </section>

          <section className="admin-panel" id="transactions">
            <div className="admin-panel-heading"><div><h2>Wallet transactions</h2><p>Ledger activity; balances cannot be edited from this screen</p></div><span>{transactionsResult.data?.length ?? 0} shown</span></div>
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Reference</th><th>Type</th><th>Amount</th><th>Status</th><th>Created</th></tr></thead><tbody>
              {(transactionsResult.data ?? []).map((tx) => <tr key={tx.id}><td className="admin-mono">{tx.reference}</td><td>{tx.type}</td><td>{nairaFromKobo(tx.amount_kobo)}</td><td><span className="admin-tag">{tx.status}</span></td><td>{dateLabel(tx.created_at)}</td></tr>)}
              {(!transactionsResult.data || transactionsResult.data.length === 0) && <tr><td colSpan={5} className="admin-empty">No wallet transactions yet.</td></tr>}
            </tbody></table></div>
          </section>

          <section className="admin-panel" id="payments">
            <div className="admin-panel-heading"><div><h2>Payment events</h2><p>Webhook event audit trail</p></div><span>{paymentEventsResult.data?.length ?? 0} shown</span></div>
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Provider</th><th>Event</th><th>Verified</th><th>Created</th></tr></thead><tbody>
              {(paymentEventsResult.data ?? []).map((event) => <tr key={event.id}><td>{event.provider}</td><td>{event.event_type}</td><td><span className={event.verified ? "admin-tag active" : "admin-tag"}>{event.verified ? "Verified" : "Unverified"}</span></td><td>{dateLabel(event.created_at)}</td></tr>)}
              {(!paymentEventsResult.data || paymentEventsResult.data.length === 0) && <tr><td colSpan={4} className="admin-empty">No payment events yet.</td></tr>}
            </tbody></table></div>
          </section>

          <footer className="admin-footer">BOI ACHIVER OTP MARKETPLACE · Administrative monitoring · NGN</footer>
        </section>
      </div>
    </main>
  );
}
