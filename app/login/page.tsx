import Link from "next/link";
import GoogleSignInButton from "./google-sign-in-button";

export const metadata = {
  title: "Sign in · BOI ACHIVER",
  description: "Sign in securely to BOI ACHIVER OTP Marketplace with your Google account.",
};

export default function LoginPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link href="/" className="brand auth-brand">BOI ACHIVER<span>.</span></Link>
        <div className="auth-kicker">SECURE ACCOUNT ACCESS</div>
        <h1>Welcome to BOI ACHIVER</h1>
        <p className="auth-description">Use your Google account to sign up or sign in. You do not need a separate password for this marketplace.</p>
        <GoogleSignInButton />
        <p className="auth-terms">By continuing, you agree to use the marketplace only for lawful, provider-authorized verification workflows.</p>
        <Link className="auth-back" href="/">← Back to marketplace</Link>
      </section>
    </main>
  );
}
