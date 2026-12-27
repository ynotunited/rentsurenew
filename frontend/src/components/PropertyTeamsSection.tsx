import type { LucideIcon } from "lucide-react";
import { ArrowRight, Building2, Check, CircleCheck, Clock3, CreditCard, FileText, History, ShieldCheck, Users } from "lucide-react";
import { Link } from "react-router-dom";

const propertyTools: Array<{ title: string; body: string; icon: LucideIcon }> = [
  { title: "Tenant screening", body: "Review applicant profiles and Rent Score information in context.", icon: ShieldCheck },
  { title: "Property management", body: "Keep property details, units, and renter links together.", icon: Building2 },
  { title: "Applicant reviews", body: "Review requests, supporting information, and renter history.", icon: Users },
  { title: "Rental decisions", body: "Record outcomes and keep the application moving.", icon: FileText },
  { title: "Payment tracking", body: "Set payment schedules and follow rent confirmations.", icon: CreditCard },
  { title: "Rental history", body: "See available payment records when considering an applicant.", icon: History },
];

const sampleApplicants = [
  { name: "Ada Nwosu", property: "Lekki apartment", score: "850", status: "Ready" },
  { name: "David Okoro", property: "Yaba flat", score: "724", status: "Review" },
  { name: "Fatima Musa", property: "Ikeja studio", score: "612", status: "New" },
];

export function PropertyTeamsSection() {
  return (
    <section id="property-teams" className="landing-reveal property-teams-section">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="property-teams-layout">
          <div className="property-teams-copy">
            <p className="property-teams-kicker">For landlords and agents</p>
            <h2>Run a clearer rental process from one workspace.</h2>
            <p className="property-teams-lede">Screen applicants, manage properties, review rental history, and keep payment activity in view as your portfolio grows.</p>
            <div className="property-tools-grid">
              {propertyTools.map(({ title, body, icon: Icon }) => <article className="property-tool" key={title}><span className="property-tool-icon"><Icon aria-hidden="true" /></span><div><h3>{title}</h3><p>{body}</p></div></article>)}
            </div>
            <div className="property-teams-actions"><Link to="/signup?track=LANDLORD" className="property-teams-cta">Create a landlord account <ArrowRight aria-hidden="true" /></Link><Link to="/signup?track=AGENT" className="property-teams-secondary-cta">Create an agent account <ArrowRight aria-hidden="true" /></Link></div>
          </div>

          <div className="property-demo-window" aria-label="Illustrative landlord and agent workspace preview">
            <div className="property-demo-topbar"><div className="property-demo-brand"><span><Building2 aria-hidden="true" /></span><strong>RentSure</strong></div><span className="property-demo-sample-tag">SAMPLE WORKSPACE</span></div>
            <div className="property-demo-body">
              <aside className="property-demo-sidebar" aria-hidden="true"><span className="is-active"><Building2 /></span><span><Users /></span><span><CreditCard /></span><span><FileText /></span></aside>
              <div className="property-demo-content">
                <div className="property-demo-heading"><div><p>Property workspace</p><h3>Overview</h3></div><span className="property-demo-period">This month</span></div>
                <div className="property-demo-metrics"><div><span>Properties</span><strong>02</strong><small>Sample portfolio</small></div><div><span>Applicants</span><strong>08</strong><small>Across your properties</small></div><div><span>Payments due</span><strong>03</strong><small>Schedules to review</small></div></div>
                <div className="property-demo-applicants"><div className="property-demo-list-heading"><strong>Applicant reviews</strong><span>Sample data</span></div>{sampleApplicants.map((applicant) => <div className="property-demo-applicant" key={applicant.name}><div className="property-demo-avatar">{applicant.name.split(" ").map((part) => part[0]).join("")}</div><div className="property-demo-applicant-info"><strong>{applicant.name}</strong><span>{applicant.property}</span></div><strong className="property-demo-score">{applicant.score}</strong><span className={`property-demo-status property-demo-status-${applicant.status.toLowerCase()}`}>{applicant.status}</span></div>)}</div>
                <div className="property-demo-payment"><span className="property-demo-payment-icon"><Clock3 aria-hidden="true" /></span><div><strong>Rent payment schedule</strong><span>2 confirmed · 1 awaiting confirmation</span></div><span className="property-demo-payment-check"><Check aria-hidden="true" /></span></div>
              </div>
            </div>
            <div className="property-demo-caption"><span><CircleCheck aria-hidden="true" /> One view for property and applicant activity</span><span>Illustrative preview</span></div>
          </div>
        </div>
      </div>
    </section>
  );
}
