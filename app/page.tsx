const features = [
  { title: "Clear NGN pricing", text: "See service prices in Nigerian naira before a purchase flow is enabled." },
  { title: "Order visibility", text: "A planned dashboard will show order status, expiry windows, and transaction history." },
  { title: "Responsible use", text: "Services are intended only for lawful, provider-authorized verification workflows." }
];
export default function HomePage() {
  return <>
    <header className="container" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "22px 0" }}>
      <a href="/" style={{ fontWeight: 800, letterSpacing: "-.03em" }}>BOI ACHIVER<span style={{ color: "#16a36a" }}>.</span></a>
      <span className="muted" style={{ fontSize: 13 }}>OTP Marketplace · NGN</span>
    </header>
    <main>
      <section className="hero"><div className="container">
        <span className="eyebrow">Transparent verification services</span>
        <h1>Verification services, with clarity and control.</h1>
        <p>BOI ACHIVER is building a Nigerian-naira marketplace for legitimate SMS verification services from approved providers. Transparent pricing, clear order status, and safer account controls are at the center of the experience.</p>
        <div className="actions"><a className="btn btn-primary" href="#features">Explore the platform</a><a className="btn btn-secondary" href="https://github.com/bwesehjosiah/BOI-ACHIVER-OTP-MARKETPLACE.">View source on GitHub</a></div>
        <div className="notice">Preview mode: live ordering and OTP delivery are disabled while provider authorization, official API documentation, payment verification, and abuse safeguards are configured.</div>
      </div></section>
      <section className="section container" id="features">
        <h2>A marketplace designed around trust</h2><p className="muted">The first release focuses on the foundations needed for a safe and reliable service.</p>
        <div className="cards">{features.map((item) => <article className="card" key={item.title}><h3>{item.title}</h3><p>{item.text}</p></article>)}</div>
      </section>
    </main>
    <footer><div className="container">© {new Date().getFullYear()} BOI ACHIVER. Lawful, authorized use only.</div></footer>
  </>;
}
