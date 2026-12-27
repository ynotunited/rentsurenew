import type { LucideIcon } from "lucide-react";
import { Building2, FileCheck2, UserRound, UsersRound } from "lucide-react";

const pricingModels: Array<{ title: string; audience: string; description: string; note: string; icon: LucideIcon; featured?: boolean }> = [
  { title: "Free renter account", audience: "For renters", description: "A profile to organise rental information and build a clearer record over time.", note: "Possible model · free account", icon: UserRound },
  { title: "Rent Score report", audience: "For renters", description: "A report renters may choose to purchase when they need to share their rental readiness.", note: "Possible model · one-off report", icon: FileCheck2, featured: true },
  { title: "Landlord plan", audience: "For property owners", description: "A property workspace for applicant reviews, rental records, and payment tracking.", note: "Possible model · property account", icon: Building2 },
  { title: "Agent and property management plan", audience: "For agents and managers", description: "A workspace for teams handling multiple properties and rental applications.", note: "Possible model · team plan", icon: UsersRound },
];

export function PricingModelSection() {
  return (
    <section id="pricing-model" className="landing-reveal pricing-model-section">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="pricing-model-heading"><p>Business model under review</p><h2>Clear value for every side of renting.</h2><span>We’re evaluating how renter accounts, Rent Score reports, and property-team tools should be funded. These are options under consideration, not final plans.</span></div>
        <div className="pricing-model-grid">{pricingModels.map(({ title, audience, description, note, icon: Icon, featured }) => <article className={`pricing-model-card${featured ? " pricing-model-card-featured" : ""}`} key={title}><div className="pricing-model-card-top"><span className="pricing-model-icon"><Icon aria-hidden="true" /></span><span className="pricing-model-status">Option under review</span></div><p>{audience}</p><h3>{title}</h3><span className="pricing-model-price">No price set</span><p className="pricing-model-description">{description}</p><div className="pricing-model-rule" /><div className="pricing-model-note">{note}</div></article>)}</div>
        <div className="pricing-model-footer"><span className="pricing-model-footer-mark" aria-hidden="true">i</span><p>RentSure has not finalised its business model. No prices, subscriptions, or purchase commitments are being offered here.</p></div>
      </div>
    </section>
  );
}
