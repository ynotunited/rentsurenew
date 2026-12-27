import { BadgeCheck, Building2, Check, CircleCheck, CreditCard, MessageCircle, ShieldCheck, Users } from "lucide-react";

function RentScorePreview() {
  return <div className="feature-score-preview"><div className="feature-preview-label"><span><ShieldCheck aria-hidden="true" /> Profile readiness</span><span className="feature-live-dot">Sample</span></div><div className="feature-score-main"><div className="feature-score-ring"><strong>850</strong><span>/ 900</span></div><div className="feature-score-detail"><strong>Strong profile</strong><span>Based on available rental information</span><div className="feature-score-line"><span /></div><small>Identity · History · Financial readiness</small></div></div><div className="feature-score-foot"><span><CircleCheck /> Profile reviewed</span><span>Sample renter</span></div></div>;
}

function IdentityPreview() {
  return <div className="feature-identity-preview"><div className="feature-id-card"><span className="feature-id-avatar"><Users aria-hidden="true" /></span><div className="feature-id-lines"><i /><i /><i /></div><BadgeCheck className="feature-id-check" aria-hidden="true" /></div><div className="feature-check-stack"><div><span><Check /></span><strong>Email verified</strong><small>Account activation</small></div><div><span><Check /></span><strong>Identity submitted</strong><small>Review status shown</small></div></div></div>;
}

function PropertyPreview() {
  return <div className="feature-property-preview"><div className="feature-property-toolbar"><span>My properties</span><span className="feature-add-mark">+</span></div><div className="feature-property-row"><span className="feature-property-thumb"><Building2 /></span><div><strong>Harbour View Flats</strong><small>Victoria Island · 8 units</small></div><span className="feature-property-pill">Managed</span></div><div className="feature-property-row"><span className="feature-property-thumb feature-property-thumb-alt"><Building2 /></span><div><strong>Maple Court</strong><small>Yaba · 4 units</small></div><span className="feature-property-pill">Managed</span></div></div>;
}

function ScreeningPreview() {
  return <div className="feature-screen-preview"><div className="feature-screen-heading"><span>Recent applicants</span><span>View queue</span></div>{[{ n: "AN", name: "Ada Nwosu", score: "850", status: "Ready" }, { n: "DO", name: "David Okoro", score: "724", status: "Review" }, { n: "FM", name: "Fatima Musa", score: "612", status: "New" }].map((person) => <div className="feature-applicant-row" key={person.n}><span className="feature-applicant-avatar">{person.n}</span><strong>{person.name}</strong><b>{person.score}</b><span className={`feature-applicant-status feature-applicant-${person.status.toLowerCase()}`}>{person.status}</span></div>)}</div>;
}

function PaymentPreview() {
  return <div className="feature-payments-preview"><div className="feature-payment-total"><div><span>Rent tracked</span><strong>₦1,250,000</strong></div><span className="feature-payment-symbol"><CreditCard /></span></div><div className="feature-payment-bars"><span style={{ height: "48%" }} /><span style={{ height: "72%" }} /><span style={{ height: "57%" }} /><span style={{ height: "92%" }} /><span style={{ height: "68%" }} /><span style={{ height: "84%" }} /></div><div className="feature-payment-legend"><span><i /> Confirmed</span><span>6 recent records</span></div></div>;
}

function MessagingPreview() {
  return <div className="feature-message-preview"><div className="feature-message-head"><span className="feature-message-avatar">DO</span><div><strong>David Okoro</strong><small>Applicant · Maple Court</small></div><span className="feature-message-online" /></div><div className="feature-bubble feature-bubble-in">I’ve uploaded my payment receipt for review.</div><div className="feature-bubble feature-bubble-out">Thanks, we’ll add it to your application.</div><div className="feature-message-compose"><span>Write a message…</span><MessageCircle /></div></div>;
}

const features = [
  { title: "Rent Score", body: "A rental readiness indicator built from a renter’s available profile information and history.", className: "feature-bento-score", preview: <RentScorePreview /> },
  { title: "Identity verification", body: "Review identity details and see verification status in the renter profile.", className: "feature-bento-identity", preview: <IdentityPreview /> },
  { title: "Property management", body: "Manage rental properties, units, and the people linked to them.", className: "feature-bento-property", preview: <PropertyPreview /> },
  { title: "Tenant screening", body: "Review applicants, score information, and supporting details together.", className: "feature-bento-screening", preview: <ScreeningPreview /> },
  { title: "Rental payments", body: "Create payment schedules and review submitted payment records.", className: "feature-bento-payments", preview: <PaymentPreview /> },
  { title: "Messaging", body: "Keep renter and property conversations connected to the rental process.", className: "feature-bento-messaging", preview: <MessagingPreview /> },
];

export function FeatureShowcase() {
  return (
    <section id="features" className="landing-reveal feature-showcase-section">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="feature-showcase-heading"><p>Inside RentSure</p><h2>Tools for a more informed rental process.</h2><span>Explore the product tools tenants and property teams use to keep rental information clear and connected.</span></div>
        <div className="feature-bento-grid">{features.map((feature) => <article className={`feature-bento-card ${feature.className}`} key={feature.title}><div className="feature-bento-copy"><h3>{feature.title}</h3><p>{feature.body}</p></div><div className="feature-bento-preview" aria-label={`${feature.title} interface preview`}>{feature.preview}</div></article>)}</div>
      </div>
    </section>
  );
}
