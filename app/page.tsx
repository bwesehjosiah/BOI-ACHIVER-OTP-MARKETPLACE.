"use client";

import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useRef, useState } from "react";
import ProviderCatalogue from "./dashboard/provider-catalogue";

const features = [
  { icon: "₦", title: "Upfront NGN pricing", text: "Review service pricing before confirming any order. No hidden fees or surprise deductions.", status: "Planned" },
  { icon: "◎", title: "Clear order tracking", text: "Follow each request with visible status, expiry details, and a transaction record.", status: "Planned" },
  { icon: "⌁", title: "Responsible access", text: "A provider-authorized service built around lawful verification and account safety.", status: "By design" }
];

const roadmap = [
  { number: "01", title: "Secure account access", text: "Google sign-in, profile settings, and protected customer sessions.", status: "In progress" },
  { number: "02", title: "Verified service catalogue", text: "Approved providers, supported destinations, availability, and transparent NGN prices.", status: "Preparing" },
  { number: "03", title: "Wallet and payments", text: "Flutterwave checkout, verified payment notifications, and an auditable wallet history.", status: "Preparing" },
  { number: "04", title: "Orders and delivery", text: "Order lifecycle, OTP delivery updates, expiry handling, and support options.", status: "Preparing" }
];

export default function HomePage() {
  const [soundOn, setSoundOn] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileInitials, setProfileInitials] = useState("BA");
  const [profileEmail, setProfileEmail] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    const applyUser = (user: { email?: string; user_metadata?: Record<string, unknown> } | null) => {
      setSignedIn(Boolean(user));
      if (!user) { setProfileEmail(""); setProfileInitials("BA"); return; }
      const metadata = user.user_metadata ?? {};
      const name = String(metadata.display_name ?? metadata.full_name ?? metadata.name ?? user.email ?? "BA");
      setProfileEmail(user.email ?? "");
      setProfileInitials(name.trim().split(/\\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "BA");
    };
    supabase.auth.getUser().then(({ data }) => { if (active) applyUser(data.user); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) applyUser(session?.user ?? null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  const audioContext = useRef<AudioContext | null>(null);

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
      gain.gain.exponentialRampToValueAtTime(0.11, now + index * 0.12 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.12 + 0.2);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now + index * 0.12);
      oscillator.stop(now + index * 0.12 + 0.22);
    });
  }, []);

  const toggleMessageSound = async () => {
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
  };

  useEffect(() => {
    if (!soundOn) return;
    let repeatingChime: number | undefined;
    const firstChime = window.setTimeout(() => {
      playMessageChime();
      repeatingChime = window.setInterval(playMessageChime, 8000);
    }, 1750);
    return () => {
      window.clearTimeout(firstChime);
      if (repeatingChime !== undefined) window.clearInterval(repeatingChime);
    };
  }, [soundOn, playMessageChime]);

  return <>
    <header className="container site-header">
      <a href="/" className="brand" aria-label="BOI ACHIVER home">
        <span className="brand-mark"><Image src="/brand/boi-achiver-mark.svg" alt="" width={44} height={44} priority /></span>
        <span className="brand-name"><span className="brand-wordmark" aria-label="BOI ACHIVER">{Array.from("BOI ACHIVER").map((letter, index) => <span className="brand-letter" aria-hidden="true" key={index}>{letter === " " ? "\u00a0" : letter}</span>)}<span className="brand-period">.</span></span><small>OTP MARKETPLACE</small></span>
      </a>
      <nav className="main-nav" aria-label="Main navigation">
        {signedIn ? <><a href="#services">Services</a><a href="#orders">My orders</a><a href="#support">Support</a></> : <><a href="#features">Why BOI ACHIVER</a><a href="#roadmap">How it works</a></>}
      </nav>
      <div className="header-actions">
        {signedIn ? <div className="profile-wrap">
          <button className="profile-avatar" type="button" aria-label="Open profile menu" aria-expanded={profileOpen} onClick={() => setProfileOpen((value) => !value)}>{profileInitials}</button>
          {profileOpen && <div className="profile-menu"><div className="profile-menu-email">{profileEmail}</div><a href="/account">My profile</a><button type="button" disabled={signingOut} onClick={async () => { setSigningOut(true); const { error } = await createClient().auth.signOut(); if (!error) window.location.assign("/"); else setSigningOut(false); }}>{signingOut ? "Signing out…" : "Sign out"}</button></div>}
        </div> : <a className="header-login" href="/login">Sign in <span aria-hidden="true">↗</span></a>}
      </div>
    </header>

    <main>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-content">
            <span className="eyebrow"><span className="eyebrow-dot" /> SMS VERIFICATION · NIGERIA</span>
            <h1>Messages arrive.<br /><span>Confidence follows.</span></h1>
            <p className="hero-copy">A straightforward marketplace for provider-authorized SMS verification. See what is available, understand the price in naira, and keep every order easy to follow.</p>
            <div className="actions">
              <a className="btn btn-primary" href={signedIn ? "/dashboard" : "/login"}>{signedIn ? "Open dashboard" : "Get started"} <span aria-hidden="true">→</span></a>
              <a className="btn btn-secondary" href="#roadmap">Explore the platform</a>
            </div>
            <div className="trust-row"><span>Transparent pricing</span><span>Order visibility</span><span>Responsible use</span></div>
          </div>

          <div className="sms-stage" aria-label="Animated demonstration of a phone receiving an SMS verification message">
            <div className="sms-orbit sms-orbit-one" />
            <div className="sms-orbit sms-orbit-two" />
            <div className="sms-caption"><span className="sms-live-dot" /> LIVE MESSAGE EXPERIENCE</div>
            <button className="sms-sound-toggle" type="button" onClick={toggleMessageSound} aria-pressed={soundOn}>
              <span aria-hidden="true">{soundOn ? "♫" : "♪"}</span> {soundOn ? "SOUND ON" : "ENABLE SOUND"}
            </button>
            <div className="phone-device">
              <div className="phone-side-button phone-side-left" />
              <div className="phone-side-button phone-side-right" />
              <div className="phone-screen">
                <div className="phone-statusbar"><span>9:41</span><span>●●●  ▰</span></div>
                <div className="phone-notch" />
                <div className="phone-app-head"><span className="phone-back">‹</span><span className="phone-avatar">BA</span><span className="phone-contact"><strong>BOI ACHIVER</strong><small>Messages</small></span><span className="phone-menu">•••</span></div>
                <div className="phone-date">TODAY · JUST NOW</div>
                <div className="message-intro">Your message is on its way</div>
                <div className="message-bubble message-bubble-in">
                  <span className="message-label">BOI ACHIVER · DEMO</span>
                  <span className="message-copy">Your verification message has arrived.</span>
                  <span className="message-code">482 916</span>
                  <span className="message-time">9:41 AM</span>
                </div>
                <div className="message-bubble message-bubble-out"><span>Got it, thanks!</span><small>9:41 AM</small></div>
                <div className="phone-bottom"><span>＋</span><span>Text message</span><span>◉</span></div>
              </div>
              <div className="sms-notification"><span className="notification-icon">BA</span><span className="notification-content"><strong>New message</strong><small>Your verification message has arrived</small></span><time>now</time></div>
            </div>
            <div className="sms-footnote"><span className="sms-check">✓</span> A clearer way to follow every message</div>
          </div>
        </div>
      </section>

      <section className="section container" id="features">
        <div className="section-heading">
          <span className="section-kicker">BUILT AROUND CLARITY</span>
          <h2>A better way to manage verification</h2>
          <p className="muted">The essentials should be simple: understand the cost, know what is happening, and stay in control.</p>
        </div>
        <div className="cards">
          {features.map((item) => <article className="card" key={item.title}>
            <div className="card-top"><span className="card-mark">{item.icon}</span><span className="status-label">{item.status}</span></div>
            <h3>{item.title}</h3><p>{item.text}</p>
          </article>)}
        </div>
      </section>

      <section className="roadmap-section" id="roadmap">
        <div className="container">
          <div className="section-heading">
            <span className="section-kicker">A CAREFUL ROLLOUT</span>
            <h2>From sign-in to delivery</h2>
            <p className="muted">Each part will be tested before real transactions are enabled.</p>
          </div>
          <div className="roadmap-grid">
            {roadmap.map((item) => <article className="roadmap-card" key={item.number}>
              <span className="roadmap-number">{item.number}</span>
              <div className="roadmap-copy"><h3>{item.title}</h3><p>{item.text}</p></div>
              <span className="coming-soon">{item.status}</span>
            </article>)}
          </div>
        </div>
      </section>

      <section className="safety-section container">
        <div className="safety-icon" aria-hidden="true">✓</div>
        <div><span className="section-kicker">SAFETY FIRST</span><h2>Designed for responsible use</h2><p>Services will be offered only for lawful verification workflows supported by approved providers. Unauthorized access, bulk account creation, and bypassing third-party platform rules are not supported.</p></div>
      </section>
    </main>

    <footer><div className="container footer-inner"><a href="/" className="brand"><span className="brand-mark"><Image src="/brand/boi-achiver-mark.svg" alt="" width={44} height={44} priority /></span><span className="brand-name"><span className="brand-wordmark" aria-label="BOI ACHIVER">{Array.from("BOI ACHIVER").map((letter, index) => <span className="brand-letter" aria-hidden="true" key={index}>{letter === " " ? "\u00a0" : letter}</span>)}<span className="brand-period">.</span></span><small>OTP MARKETPLACE</small></span></a><div className="footer-links"><a href="/terms">Terms</a><a href={signedIn ? "/dashboard" : "/login"}>{signedIn ? "Dashboard" : "Sign in"}</a></div><span>© {new Date().getFullYear()} BOI ACHIVER · Lawful, authorized use only.</span></div></footer>
  </>;
}    {signedIn ? <main className="marketplace-app">
      <section className="marketplace-welcome container">
        <div><span className="section-kicker">BOI ACHIVER · LIVE MARKETPLACE</span><h1>Find your verification service</h1><p>Choose a supported service and destination. Check the displayed price and order status before confirming.</p></div>
        <div className="marketplace-account-chip"><span className="marketplace-online-dot" /> Account connected</div>
      </section>
      <section className="container marketplace-content" id="services">
        <ProviderCatalogue />
      </section>
      <section className="container marketplace-orders" id="orders">
        <div className="section-heading"><span className="section-kicker">YOUR ACTIVITY</span><h2>My verification orders</h2><p className="muted">Your active numbers, received SMS codes and completed orders will appear here.</p></div>
        <div className="marketplace-empty-orders"><span className="marketplace-empty-icon">⌁</span><strong>No active orders yet</strong><p>Order tracking will become available when live purchasing and payment verification are enabled.</p></div>
      </section>
      <section className="container marketplace-wallet"><div><span className="section-kicker">ACCOUNT BALANCE</span><h2>Wallet</h2><p>Wallet funding will open after Flutterwave merchant verification and payment checks are complete.</p></div><span className="wallet-coming-soon">Coming soon</span></section>
    </main> : <>

    <footer><div className="container footer-inner"><a href="/" className="brand"><span className="brand-mark"><Image src="/brand/boi-achiver-mark.svg" alt="" width={44} height={44} priority /></span><span className="brand-name"><span className="brand-wordmark" aria-label="BOI ACHIVER">{Array.from("BOI ACHIVER").map((letter, index) => <span className="brand-letter" aria-hidden="true" key={index}>{letter === " " ? "\u00a0" : letter}</span>)}<span className="brand-period">.</span></span><small>OTP MARKETPLACE</small></span></a><div className="footer-links"><a href="/terms">Terms</a><a href={signedIn ? "/dashboard" : "/login"}>{signedIn ? "Dashboard" : "Sign in"}</a></div><span>© {new Date().getFullYear()} BOI ACHIVER · Lawful, authorized use only.</span></div></footer>
  </>;
}
</>}

