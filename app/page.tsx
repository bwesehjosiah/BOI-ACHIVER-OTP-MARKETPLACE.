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
  return <>
    <header className="container site-header">
      <a href="/" className="brand" aria-label="BOI ACHIVER home"><span className="brand-mark">BA</span><span>BOI ACHIVER<span className="brand-period">.</span><small>OTP MARKETPLACE</small></span></a>
      <nav className="main-nav" aria-label="Main navigation">
        <a href="#features">Why BOI ACHIVER</a>
        <a href="#roadmap">How it works</a>
      </nav>
      <div className="header-actions">
        <span className="preview-pill"><i /> Preview</span>
        <a className="header-login" href="/login">Sign in <span aria-hidden="true">↗</span></a>
      </div>
    </header>

    <main>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-content">
            <span className="eyebrow"><span className="eyebrow-dot" /> SMS VERIFICATION · NIGERIA</span>
            <h1>Verification, made <span>clearer.</span></h1>
            <p className="hero-copy">A straightforward marketplace for provider-authorized SMS verification. See what is available, understand the price in naira, and keep every order easy to follow.</p>
            <div className="actions">
              <a className="btn btn-primary" href="/login">Get started <span aria-hidden="true">→</span></a>
              <a className="btn btn-secondary" href="#roadmap">Explore the platform</a>
            </div>
            <div className="trust-row"><span>✓ Transparent pricing</span><span>✓ Order visibility</span><span>✓ Responsible use</span></div>
          </div>
          <aside className="preview-card" aria-label="Marketplace launch status">
            <div className="preview-card-top"><div><span className="preview-overline">BOI ACHIVER</span><h2>Marketplace status</h2></div><span className="preview-icon">BA</span></div>
            <div className="preview-status"><span className="status-indicator" /> PRE-LAUNCH PREVIEW</div>
            <p className="preview-card-copy">We are preparing the service connections and payment checks before opening live orders.</p>
            <div className="preview-steps">
              <div className="preview-step"><span className="step-symbol done">✓</span><div><strong>Customer experience</strong><small>Website and account access</small></div><em>Ready</em></div>
              <div className="preview-step"><span className="step-symbol pending">2</span><div><strong>Provider connection</strong><small>Official API integration</small></div><em>Pending</em></div>
              <div className="preview-step"><span className="step-symbol pending">3</span><div><strong>Payments verification</strong><small>Merchant approval and webhooks</small></div><em>Pending</em></div>
            </div>
            <div className="preview-card-foot"><span>🔒</span> Live purchases remain disabled until testing is complete</div>
          </aside>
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

    <footer><div className="container footer-inner"><a href="/" className="brand"><span className="brand-mark footer-mark">BA</span><span>BOI ACHIVER<span className="brand-period">.</span><small>OTP MARKETPLACE</small></span></a><div className="footer-links"><a href="/terms">Terms</a><a href="/login">Sign in</a></div><span>© {new Date().getFullYear()} BOI ACHIVER · Lawful, authorized use only.</span></div></footer>
  </>;
}
