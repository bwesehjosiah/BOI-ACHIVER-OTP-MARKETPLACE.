import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Marketplace dashboard · BOI ACHIVER",
  description: "Your BOI ACHIVER marketplace account and service availability.",
};

function formatNaira(kobo: number | string) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(Number(kobo) / 100);
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) redirect("/login?next=%2Fdashboard");

  const { data: services, error: servicesError } = await supabase
    .from("services")
    .select("id, name, country_code, price_kobo")
    .eq("is_active", true)
    .order("name", { ascending: true })
    .limit(50);

  const displayName = String(
    user.user_metadata?.display_name ??
    user.user_metadata?.full_name ??
    user.user_metadata?.name ??
    "there"
  );

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <Link className="admin-brand" href="/">BOI ACHIVER <span>MARKETPLACE</span></Link>
        <div className="admin-top-actions">
          <Link href="/account" className="admin-account-link">Account settings</Link>
        </div>
      </header>

      <section className="admin-content" style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div className="admin-heading">
          <div>
            <p className="admin-eyebrow">CUSTOMER WORKSPACE</p>
            <h1>Welcome, {displayName}</h1>
            <p>{user.email ?? "Your BOI ACHIVER account"}</p>
          </div>
          <span className="admin-readonly">PRE-LAUNCH PREVIEW</span>
        </div>

        <div className="admin-warning" role="status">
          Live purchases, wallet funding and SMS delivery are not enabled yet. We are completing the official provider API integration and payment verification before accepting real transactions.
        </div>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>Available services</h2><p>Only services reviewed and activated by the marketplace administrator appear here.</p></div>
            <span>{servicesError ? "Temporarily unavailable" : (services?.length ?? 0) + " listed"}</span>
          </div>
          {servicesError ? (
            <p className="admin-empty">The service catalogue is temporarily unavailable. Please try again later.</p>
          ) : services && services.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th>Service</th><th>Country</th><th>Price</th><th>Availability</th></tr></thead>
                <tbody>{services.map((service) => (
                  <tr key={service.id}>
                    <td>{service.name}</td>
                    <td>{service.country_code}</td>
                    <td>{formatNaira(service.price_kobo)}</td>
                    <td><span className="admin-tag">Purchases opening soon</span></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : (
            <div className="admin-empty">
              The approved service catalogue will appear here after the provider API is connected and each service has been reviewed.
            </div>
          )}
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading"><div><h2>Launch status</h2><p>We will open each feature only after it passes testing.</p></div></div>
          <div className="roadmap-grid">
            <article className="roadmap-card"><span className="roadmap-number">01</span><div><h3>Account access</h3><p>Google sign-in and account settings.</p></div><span className="admin-tag active">Available</span></article>
            <article className="roadmap-card"><span className="roadmap-number">02</span><div><h3>Provider connection</h3><p>Official API integration and service checks.</p></div><span className="admin-tag">In preparation</span></article>
            <article className="roadmap-card"><span className="roadmap-number">03</span><div><h3>Payments</h3><p>Flutterwave account validation, webhook checks and test payments.</p></div><span className="admin-tag">Pending</span></article>
            <article className="roadmap-card"><span className="roadmap-number">04</span><div><h3>Orders and SMS</h3><p>Order creation, code delivery, expiry and refund tests.</p></div><span className="admin-tag">Pending</span></article>
          </div>
        </section>
        <p className="admin-footer">BOI ACHIVER OTP MARKETPLACE · NGN · Responsible use only</p>
      </section>
    </main>
  );
}
