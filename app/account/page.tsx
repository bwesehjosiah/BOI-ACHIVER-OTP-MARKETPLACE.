import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Your account · BOI ACHIVER" };

export default async function AccountPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  async function signOut() {
    "use server";
    const client = await createClient();
    const { error } = await client.auth.signOut();
    if (error) throw error;
    redirect("/login?logged_out=1");
  }

  return (
    <main className="auth-page">
      <section className="auth-card account-card">
        <Link href="/" className="brand auth-brand">BOI ACHIVER<span>.</span></Link>
        <div className="auth-kicker">YOUR ACCOUNT</div>
        <h1>You’re signed in</h1>
        <p className="auth-description">Your Google account is connected to BOI ACHIVER.</p>
        <div className="account-email">{user.email ?? "Google account"}</div>
        <div className="account-notice"><strong>Marketplace preview:</strong> ordering, wallet funding, and OTP delivery remain disabled until provider authorization and payment safeguards are complete.</div>
        <form action={signOut}><button className="google-auth-button signout-button" type="submit">Sign out</button></form>
        <Link className="auth-back" href="/">← Back to marketplace</Link>
      </section>
    </main>
  );
}
