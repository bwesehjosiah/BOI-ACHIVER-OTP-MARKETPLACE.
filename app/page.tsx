"use client";

import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useRef, useState } from "react";
import ProviderCatalogue from "./dashboard/provider-catalogue";

export default function HomePage() {
  const [signedIn, setSignedIn] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileInitials, setProfileInitials] = useState("BA");
  const [profileEmail, setProfileEmail] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const audioContext = useRef<AudioContext | null>(null);

  const applyUser = useCallback((user: { email?: string; user_metadata?: Record<string, unknown> } | null) => {
    setSignedIn(Boolean(user));
    if (!user) {
      setProfileEmail("");
      setProfileInitials("BA");
      setProfileOpen(false);
      return;
    }
    const metadata = user.user_metadata ?? {};
    const name = String(metadata.display_name ?? metadata.full_name ?? metadata.name ?? user.email ?? "BA");
    setProfileEmail(user.email ?? "");
    const initials = name.trim().split(" ").filter(Boolean).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("");
    setProfileInitials(initials || "BA");
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    supabase.auth.getUser().then(({ data }) => { if (active) applyUser(data.user); }).finally(() => { if (active) setCheckingSession(false); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) { applyUser(session?.user ?? null); setCheckingSession(false); }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [applyUser]);

  const playMessageChime = useCallback(() => {
    const context = audioContext.current;
    if (!context || context.state !== "running") return;
    const now = context.currentTime;
    [880, 1174].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now + index * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.09, now + index * 0.12 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.12 + 0.2);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now + index * 0.12);
      oscillator.stop(now + index * 0.12 + 0.22);
    });
  }, []);

  async function toggleSound() {
    if (soundOn) {
      setSoundOn(false);
      return;
    }
    if (!audioContext.current) audioContext.current = new AudioContext();
    try {
      await audioContext.current.resume();
      setSoundOn(true);
      playMessageChime();
    } catch {
      setSoundOn(false);
    }
  }

  async function signOut() {
    setSigningOut(true);
    const { error } = await createClient().auth.signOut();
    if (!error) window.location.assign("/");
    else setSigningOut(false);
  }

  if (checkingSession) {
    return (
      <main className="ba-brand-loader" role="status" aria-label="Loading BOI ACHIVER">
        <div className="ba-loader-content">
          <Image src="/brand/boi-achiver-mark.svg" alt="BOI ACHIVER" width={88} height={88} priority />
          <div className="ba-loader-wordmark" aria-label="BOI ACHIVER">
            {Array.from("BOI ACHIVER").map((letter, index) => <span key={index} style={{ animationDelay: `${index * 90}ms` }}>{letter === " " ? "\\u00a0" : letter}</span>)}
            <span className="ba-loader-period">.</span>
          </div>
          <p>OTP MARKETPLACE</p>
          <div className="ba-loader-track"><span /></div>
          <small>Preparing your secure session</small>
        </div>
      </main>
    );
  }

  return (
    <>
      <header className="container site-header">
        <a href="/" className="brand" aria-label="BOI ACHIVER home">
          <span className="brand-mark"><Image src="/brand/boi-achiver-mark.svg" alt="" width={44} height={44} priority /></span>
          <span className="brand-name"><span className="brand-wordmark" aria-label="BOI ACHIVER">{Array.from("BOI ACHIVER").map((letter, index) => <span className="brand-letter" aria-hidden="true" key={index}>{letter === " " ? "\u00a0" : letter}</span>)}<span className="brand-period">.</span></span><small>OTP MARKETPLACE</small></span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          {signedIn ? <><a href="#services">Services</a><a href="#orders">My orders</a></> : <><a href="#features">Why BOI ACHIVER</a><a href="#how-it-works">How it works</a></>}
        </nav>
        <div className="header-actions">
          {signedIn ? (
            <div className="profile-wrap">
              <button className="profile-avatar" type="button" aria-label="Open profile menu" aria-expanded={profileOpen} onClick={() => setProfileOpen((value) => !value)}>{profileInitials}</button>
              {profileOpen && <div className="profile-menu">
                <div className="profile-menu-email">{profileEmail}</div>
                <a href="/account">My profile</a>
                <button type="button" disabled={signingOut} onClick={signOut}>{signingOut ? "Signing out…" : "Sign out"}</button>
              </div>}
            </div>
          ) : <a className="header-login" href="/login">Sign in <span aria-hidden="true">↗</span></a>}
        </div>
      </header>

      {signedIn ? (
        <main className="marketplace-app">
          <section className="marketplace-welcome container">
            <div><span className="section-kicker">BOI ACHIVER · OTP MARKETPLACE</span><h1>Find your verification service</h1><p>Choose a supported service and destination. Your verification activity will be shown here.</p></div>
            <div className="marketplace-account-chip"><span className="marketplace-online-dot" /> Account connected</div>
          </section>
          <section className="container marketplace-content" id="services"><ProviderCatalogue /></section>
          <section className="container marketplace-orders" id="orders">
            <div className="section-heading"><span className="section-kicker">YOUR ACTIVITY</span><h2>My verification orders</h2><p className="muted">Active numbers, received SMS codes and completed orders will appear here.</p></div>
            <div className="marketplace-empty-orders"><span className="marketplace-empty-icon">⌁</span><strong>No active orders yet</strong><p>Order tracking opens when live number purchasing and payment verification are enabled.</p></div>
          </section>
          <section className="container marketplace-wallet"><div><span className="section-kicker">ACCOUNT BALANCE</span><h2>Wallet</h2><p>Wallet funding will open after Flutterwave merchant verification and payment checks are complete.</p></div><span className="wallet-coming-soon">Coming soon</span></section>
        </main>
      ) : (
        <>
          <main>
            <section className="hero">
              <div className="container hero-grid">
                <div className="hero-content">
                  <span className="eyebrow"><span className="eyebrow-dot" /> SMS VERIFICATION · NIGERIA</span>
                  <h1>Messages arrive.<br /><span>Confidence follows.</span></h1>
                  <p className="hero-copy">A straightforward marketplace for provider-authorized SMS verification. Browse supported services, understand the price before ordering, and follow every request.</p>
                  <div className="actions"><a className="btn btn-primary" href="/login">Get started <span aria-hidden="true">→</span></a><a className="btn btn-secondary" href="#how-it-works">Explore the platform</a></div>
                  <div className="trust-row"><span>Transparent pricing</span><span>Order visibility</span><span>Responsible use</span></div>
                </div>
                <div className="sms-stage" aria-label="Animated phone receiving a demonstration SMS">
                  <div className="sms-orbit sms-orbit-one" /><div className="sms-orbit sms-orbit-two" />
                  <div className="sms-caption"><span className="sms-live-dot" /> MESSAGE EXPERIENCE</div>
                  <button className="sms-sound-toggle" type="button" onClick={toggleSound} aria-pressed={soundOn}><span aria-hidden="true">{soundOn ? "♫" : "♪"}</span> {soundOn ? "SOUND ON" : "ENABLE SOUND"}</button>
                  <div className="phone-device"><div className="phone-side-button phone-side-left" /><div className="phone-side-button phone-side-right" /><div className="phone-screen">
                    <div className="phone-statusbar"><span>9:41</span><span>●●● ▰</span></div><div className="phone-notch" />
                    <div className="phone-app-head"><span className="phone-back">‹</span><span className="phone-avatar">BA</span><span className="phone-contact"><strong>BOI ACHIVER</strong><small>Messages</small></span><span className="phone-menu">•••</span></div>
                    <div className="phone-date">TODAY · JUST NOW</div><div className="message-intro">Your message is on its way</div>
                    <div className="message-bubble message-bubble-in"><span className="message-label">BOI ACHIVER · DEMO</span><span className="message-copy">Your verification message has arrived.</span><span className="message-code">482 916</span><span className="message-time">9:41 AM</span></div>
                    <div className="message-bubble message-bubble-out"><span>Got it, thanks!</span><small>9:41 AM</small></div><div className="phone-bottom"><span>＋</span><span>Text message</span><span>◉</span></div>
                  </div><div className="sms-notification"><span className="notification-icon">BA</span><span className="notification-content"><strong>New message</strong><small>Your verification message has arrived</small></span><time>now</time></div></div>
                  <div className="sms-footnote"><span className="sms-check">✓</span> A clearer way to follow every message</div>
                </div>
              </div>
            </section>
            <section className="section container" id="features"><div className="section-heading"><span className="section-kicker">BUILT AROUND CLARITY</span><h2>A better way to manage verification</h2><p className="muted">Understand the cost, know what is happening, and stay in control.</p></div>
              <div className="cards"><article className="card"><div className="card-top"><span className="card-mark">₦</span><span className="status-label">Coming soon</span></div><h3>Clear pricing</h3><p>See the customer price before confirming an order.</p></article>
                <article className="card"><div className="card-top"><span className="card-mark">◎</span><span className="status-label">Coming soon</span></div><h3>Order tracking</h3><p>Follow active requests, expiry details and received messages.</p></article>
                <article className="card"><div className="card-top"><span className="card-mark">⌁</span><span className="status-label">By design</span></div><h3>Responsible access</h3><p>Provider-authorized services and lawful verification workflows.</p></article>
              </div>
            </section>
            <section className="roadmap-section" id="how-it-works"><div className="container"><div className="section-heading"><span className="section-kicker">SIMPLE VERIFICATION</span><h2>How the marketplace works</h2><p className="muted">A clear flow from service selection to message delivery.</p></div>
              <div className="roadmap-grid"><article className="roadmap-card"><span className="roadmap-number">01</span><div className="roadmap-copy"><h3>Choose a service</h3><p>Browse supported services and destinations.</p></div></article><article className="roadmap-card"><span className="roadmap-number">02</span><div className="roadmap-copy"><h3>Confirm the price</h3><p>Review the full NGN price before payment.</p></div></article><article className="roadmap-card"><span className="roadmap-number">03</span><div className="roadmap-copy"><h3>Receive your number</h3><p>Track the active verification request.</p></div></article><article className="roadmap-card"><span className="roadmap-number">04</span><div className="roadmap-copy"><h3>View the SMS</h3><p>See the received message and order status.</p></div></article></div>
            </div></section>
            <section className="safety-section container"><div className="safety-icon" aria-hidden="true">✓</div><div><span className="section-kicker">SAFETY FIRST</span><h2>Designed for responsible use</h2><p>Services are intended only for lawful verification workflows supported by approved providers. Unauthorized access, bulk account creation and bypassing third-party platform rules are not supported.</p></div></section>
          </main>
          <footer><div className="container footer-inner"><a href="/" className="brand"><span className="brand-mark"><Image src="/brand/boi-achiver-mark.svg" alt="" width={44} height={44} /></span><span className="brand-name"><span className="brand-wordmark">BOI ACHIVER.</span><small>OTP MARKETPLACE</small></span></a><div className="footer-links"><a href="/terms">Terms</a><a href="/login">Sign in</a></div><span>© {new Date().getFullYear()} BOI ACHIVER · Lawful, authorized use only.</span></div></footer>
        </>
      )}
    </>
  );
}
