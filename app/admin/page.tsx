import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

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

export default async function AdminPage() {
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
    supabase.from("services").select("id, name, country_code, price_kobo, is_active, provider_code").order("created_at", { ascending: false }).limit(8),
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
            <div className="admin-panel-heading"><div><h2>Service catalogue</h2><p>Provider-linked services and their current availability</p></div><span>{servicesResult.data?.length ?? 0} shown</span></div>
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Service</th><th>Provider</th><th>Country</th><th>Price</th><th>Status</th></tr></thead><tbody>
              {(servicesResult.data ?? []).map((service) => <tr key={service.id}><td>{service.name}</td><td>{service.provider_code}</td><td>{service.country_code}</td><td>{nairaFromKobo(service.price_kobo)}</td><td><span className={service.is_active ? "admin-tag active" : "admin-tag"}>{service.is_active ? "Active" : "Inactive"}</span></td></tr>)}
              {(!servicesResult.data || servicesResult.data.length === 0) && <tr><td colSpan={5} className="admin-empty">No services have been configured.</td></tr>}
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
