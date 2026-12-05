const features = [
  { title: "Clear NGN pricing", text: "See service prices in Nigerian naira before a purchase flow is enabled.", status: "In preparation" },
  { title: "Order visibility", text: "A planned dashboard will show order status, expiry windows, and transaction history.", status: "Coming soon" },
  { title: "Responsible use", text: "Services are intended only for lawful, provider-authorized verification workflows.", status: "Core principle" }
];

const roadmap = [
  { number: "01", title: "Account access", text: "Secure Google sign-in, personal details, and account controls.", status: "In progress" },
  { number: "02", title: "Service catalogue", text: "Approved providers, clear NGN prices, and service availability.", status: "Coming soon" },
  { number: "03", title: "Wallet and payments", text: "Verified payment processing and a transparent transaction history.", status: "Coming soon" },
  { number: "04", title: "Order dashboard", text: "Order progress, expiry information, and support pathways.", status: "Coming soon" }
];

export default function HomePage() {
  return <>
    <header className="container site-header">
      <a href="/" className="brand">BOI ACHIVER<span>.</span></a>
      <div className="header-right">
        <span className="market-label">OTP Marketplace · NGN</span>
        <div className="header-actions"><a className="header-login" href="/login">Sign in</a><span className="preview-pill"><i /> Preview mode</span></div>
      </div>
    </header>

    <main>
      <section className="hero">
        <div className="container hero-content">
          <span className="eyebrow">Transparent verification services</span>
          <h1>Verification services, with clarity and control.</h1>
          <p>BOI ACHIVER is building a Nigerian-naira marketplace for legitimate SMS verification services from approved providers. Transparent pricing, clear order status, and safer account controls are at the center of the experience.</p>
          <div className="actions">
            <a className="btn btn-primary" href="#roadmap">Explore the platform <span aria-hidden="true">↗</span></a>
            <a className="btn btn-secondary" href="https://github.com/bwesehjosiah/BOI-ACHIVER-OTP-MARKETPLACE." target="_blank" rel="noreferrer">View source on GitHub</a>
          </div>
          <div className="notice"><strong>Preview mode:</strong> live ordering and OTP delivery are disabled while provider authorization, official API documentation, payment verification, and abuse safeguards are configured.</div>
          <div className="hero-footnote"><span className="pulse-dot" /> Built with safety and transparency in mind</div>
        </div>
      </section>

      <section className="section container" id="features">
        <div className="section-heading">
          <span className="section-kicker">OUR COMMITMENT</span>
          <h2>A marketplace designed around trust</h2>
          <p className="muted">The first release focuses on the foundations needed for a safe and reliable service.</p>
        </div>
        <div className="cards">
          {features.map((item) => <article className="card" key={item.title}>
            <div className="card-top"><span className="card-mark">✓</span><span className="status-label">{item.status}</span></div>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </article>)}
        </div>
      </section>

      <section className="roadmap-section" id="roadmap">
        <div className="container">
          <div className="section-heading">
            <span className="section-kicker">THE ROAD AHEAD</span>
            <h2>What we're preparing</h2>
            <p className="muted">A clear rollout, with each part tested before real transactions are enabled.</p>
          </div>
          <div className="roadmap-grid">
            {roadmap.map((item) => <article className="roadmap-card" key={item.number}>
              <span className="roadmap-number">{item.number}</span>
              <div><h3>{item.title}</h3><p>{item.text}</p></div>
              <span className="coming-soon">{item.status}</span>
            </article>)}
          </div>
        </div>
      </section>

      <section className="safety-section container">
        <div className="safety-icon" aria-hidden="true">盾</div>
        <div><h2>Designed for responsible use</h2><p>Services will be available only for lawful verification workflows supported by approved providers. We will not enable unauthorized access, bulk account creation, or bypassing third-party platform rules.</p></div>
      </section>
    </main>

    <footer><div className="container footer-inner"><a href="/" className="brand">BOI ACHIVER<span>.</span></a><span>© {new Date().getFullYear()} BOI ACHIVER. Lawful, authorized use only.</span></div></footer>
  </>;
}
