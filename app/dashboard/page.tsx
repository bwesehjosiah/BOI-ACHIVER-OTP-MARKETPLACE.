import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProviderCatalogue from "./provider-catalogue";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Marketplace dashboard · BOI ACHIVER",
  description: "Your BOI ACHIVER marketplace account and live provider catalogue.",
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) redirect("/login?next=%2Fdashboard");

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
          Live purchases, wallet funding and SMS delivery are not enabled yet. This dashboard is displaying the provider catalogue in read-only mode while pricing, payment verification and order safeguards are completed.
        </div>

        <ProviderCatalogue />

        <section className="admin-panel">
          <div className="admin-panel-heading"><div><h2>Launch status</h2><p>We will open each feature only after it passes testing.</p></div></div>
          <div className="roadmap-grid">
            <article className="roadmap-card"><span className="roadmap-number">01</span><div><h3>Account access</h3><p>Google sign-in and account settings.</p></div><span className="admin-tag active">Available</span></article>
            <article className="roadmap-card"><span className="roadmap-number">02</span><div><h3>Provider catalogue</h3><p>Live read-only service list and supplier prices.</p></div><span className="admin-tag active">Connected for preview</span></article>
            <article className="roadmap-card"><span className="roadmap-number">03</span><div><h3>Payments</h3><p>Flutterwave account validation, webhook checks and test payments.</p></div><span className="admin-tag">Pending</span></article>
            <article className="roadmap-card"><span className="roadmap-number">04</span><div><h3>Orders and SMS</h3><p>Order creation, code delivery, expiry and refund tests.</p></div><span className="admin-tag">Disabled</span></article>
          </div>
        </section>
        <p className="admin-footer">BOI ACHIVER OTP MARKETPLACE · NGN · Responsible use only</p>
      </section>
    </main>
  );
}
