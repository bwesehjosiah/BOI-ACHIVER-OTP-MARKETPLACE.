import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Your account · BOI ACHIVER" };
export const dynamic = "force-dynamic";

type AccountPageProps = {
  searchParams: Promise<{ saved?: string; error?: string }>;
};

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) redirect("/login?next=%2Faccount");

  const params = await searchParams;
  const metadata = user.user_metadata ?? {};
  const displayName = String(
    metadata.display_name ?? metadata.full_name ?? metadata.name ?? ""
  );

  async function updateProfile(formData: FormData) {
    "use server";

    const name = String(formData.get("display_name") ?? "").trim();
    if (name.length < 2 || name.length > 60) {
      redirect("/account?error=invalid_name");
    }

    const client = await createClient();
    const { data: { user: currentUser }, error: authError } = await client.auth.getUser();
    if (authError || !currentUser) redirect("/login?next=%2Faccount");

    const { error: updateError } = await client.auth.updateUser({
      data: { display_name: name },
    });

    if (updateError) redirect("/account?error=save_failed");
    redirect("/account?saved=1");
  }

  async function signOut() {
    "use server";
    const client = await createClient();
    const { error: signOutError } = await client.auth.signOut();
    if (signOutError) redirect("/account?error=signout_failed");
    redirect("/login?logged_out=1");
  }

  return (
    <main className="auth-page">
      <section className="auth-card account-card">
        <Link href="/" className="brand auth-brand">BOI ACHIVER<span>.</span></Link>
        <div className="auth-kicker">YOUR ACCOUNT</div>
        <h1>Account settings</h1>
        <p className="auth-description">Manage the personal details connected to your Google sign-in.</p>

        <div className="account-email">
          <span className="account-field-label">Google account email</span>
          <strong>{user.email ?? "Google account"}</strong>
        </div>

        {params.saved === "1" && <p className="account-success" role="status">Your account details have been saved.</p>}
        {params.error === "invalid_name" && <p className="auth-error" role="alert">Enter a display name between 2 and 60 characters.</p>}
        {params.error === "save_failed" && <p className="auth-error" role="alert">We could not save your changes. Please try again.</p>}
        {params.error === "signout_failed" && <p className="auth-error" role="alert">Sign-out could not be completed. Please try again.</p>}

        <form action={updateProfile} className="account-form">
          <label htmlFor="display_name">Display name</label>
          <input
            id="display_name"
            name="display_name"
            type="text"
            defaultValue={displayName}
            minLength={2}
            maxLength={60}
            autoComplete="name"
            required
          />
          <p className="account-help">This name appears on your BOI ACHIVER account. Your Google email cannot be changed here.</p>
          <button className="google-auth-button account-save-button" type="submit">Save changes</button>
        </form>

        <div className="account-notice"><strong>Marketplace preview:</strong> wallet funding, service orders, and OTP delivery remain disabled until provider authorization, payment verification, and abuse safeguards are complete.</div>
        <form action={signOut}>
          <button className="google-auth-button signout-button" type="submit">Sign out</button>
        </form>
        <Link className="auth-back" href="/">← Back to marketplace</Link>
      </section>
    </main>
  );
}
