import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Check,
  CircleCheck,
  FileText,
  Fingerprint,
  History,
  ShieldCheck,
} from "lucide-react";

type DemoSection = "identity" | "financial" | "history" | "score" | "verification" | "report";

const sections: Array<{ id: DemoSection; label: string; icon: LucideIcon }> = [
  { id: "identity", label: "Identity", icon: Fingerprint },
  { id: "financial", label: "Financial readiness", icon: Banknote },
  { id: "history", label: "Rental history", icon: History },
  { id: "score", label: "Score breakdown", icon: ShieldCheck },
  { id: "verification", label: "Verification status", icon: BadgeCheck },
  { id: "report", label: "Sample rental report", icon: FileText },
];

const scoreFactors = [
  { label: "Identity", value: 180, maximum: 200 },
  { label: "Financial readiness", value: 225, maximum: 250 },
  { label: "Rental history", value: 445, maximum: 450 },
];

function ScoreRing() {
  const circumference = 2 * Math.PI * 72;
  return (
    <div className="rent-demo-ring" role="img" aria-label="Sample Rent Score: 850 out of 900">
      <svg viewBox="0 0 180 180" aria-hidden="true">
        <circle className="rent-demo-ring-track" cx="90" cy="90" r="72" />
        <circle className="rent-demo-ring-value" cx="90" cy="90" r="72" strokeDasharray={`${circumference * (850 / 900)} ${circumference}`} />
      </svg>
      <div className="rent-demo-ring-copy"><strong>850</strong><span>out of 900</span></div>
    </div>
  );
}

function ScoreBreakdown() {
  return (
    <div className="rent-demo-score-view">
      <div className="rent-demo-score-summary">
        <ScoreRing />
        <div className="rent-demo-score-note"><span className="rent-demo-status"><CircleCheck aria-hidden="true" /> Strong sample profile</span><h4>A clear picture of rental readiness.</h4><p>This example combines verified identity, affordability signals, and rental payment records.</p></div>
      </div>
      <div className="rent-demo-factor-list" aria-label="Score factor breakdown">
        {scoreFactors.map((factor) => <div className="rent-demo-factor" key={factor.label}><div><span>{factor.label}</span><strong>{factor.value} <small>/ {factor.maximum}</small></strong></div><div className="rent-demo-factor-track"><span style={{ width: `${(factor.value / factor.maximum) * 100}%` }} /></div></div>)}
      </div>
    </div>
  );
}

function IdentityView() {
  return <div className="rent-demo-detail-view"><div className="rent-demo-verification-banner"><span className="rent-demo-detail-icon"><Fingerprint aria-hidden="true" /></span><div><span className="rent-demo-status"><CircleCheck aria-hidden="true" /> Verified</span><h4>Identity details match.</h4><p>Sample identity information has been checked against submitted documents.</p></div></div><div className="rent-demo-detail-grid"><div><span>Full name</span><strong>Ada Nwosu</strong></div><div><span>Identity document</span><strong>Government ID · checked</strong></div><div><span>Contact details</span><strong>Phone and email verified</strong></div></div><p className="rent-demo-disclaimer">Illustrative profile only. No real renter information is shown.</p></div>;
}

function FinancialView() {
  return <div className="rent-demo-detail-view"><div className="rent-demo-finance-top"><div><span>Sample monthly income</span><strong>₦450,000</strong></div><div><span>Sample monthly rent</span><strong>₦125,000</strong></div></div><div className="rent-demo-affordability"><div className="rent-demo-affordability-head"><span>Rent-to-income ratio</span><strong>28%</strong></div><div className="rent-demo-factor-track"><span style={{ width: "28%" }} /></div><p>Rent is 28% of the sample monthly income. This is one signal in a broader readiness picture.</p></div><div className="rent-demo-inline-check"><CircleCheck aria-hidden="true" /><span>Income information verified for this sample report</span></div><p className="rent-demo-disclaimer">Figures are examples for demonstration and do not represent an affordability decision.</p></div>;
}

function RentalHistoryView() {
  const months = ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
  return <div className="rent-demo-detail-view"><div className="rent-demo-history-summary"><div><strong>11 of 12</strong><span>payments on time</span></div><div><strong>24 months</strong><span>rental history recorded</span></div></div><div className="rent-demo-history-chart" aria-label="Six recent sample rent payments, all on time">{months.map((month) => <div key={month}><span className="rent-demo-month-mark"><Check aria-hidden="true" /></span><span>{month}</span></div>)}</div><div className="rent-demo-inline-check"><CircleCheck aria-hidden="true" /><span>Payment records are organised in one rental history</span></div><p className="rent-demo-disclaimer">This sample shows how reported records can appear. It is not a guarantee of future payment.</p></div>;
}

function VerificationView() {
  const checks = ["Identity document matched", "Contact details confirmed", "Rental payment records reviewed"];
  return <div className="rent-demo-detail-view"><div className="rent-demo-verification-overview"><div className="rent-demo-verified-mark"><ShieldCheck aria-hidden="true" /></div><div><span className="rent-demo-status"><CircleCheck aria-hidden="true" /> Sample checks complete</span><h4>Verification status at a glance.</h4><p>Property teams can see which information has been checked and what still needs review.</p></div></div><ul className="rent-demo-check-list">{checks.map((check) => <li key={check}><CircleCheck aria-hidden="true" /><span>{check}</span><strong>Verified</strong></li>)}</ul><p className="rent-demo-disclaimer">Actual verification depends on the information provided and the checks completed.</p></div>;
}

function SampleReportView() {
  return <div className="rent-demo-report"><div className="rent-demo-report-paper"><div className="rent-demo-report-head"><div><span>RENTSURE · SAMPLE</span><h4>Rental readiness report</h4></div><span className="rent-demo-report-badge"><FileText aria-hidden="true" /> Example</span></div><div className="rent-demo-report-person"><div className="rent-demo-report-avatar">AN</div><div><strong>Ada Nwosu</strong><span>Sample renter profile · Lagos</span></div><span className="rent-demo-status"><CircleCheck aria-hidden="true" /> Verified</span></div><div className="rent-demo-report-score"><span>Rent Score</span><strong>850 <small>/ 900</small></strong><span>Strong sample profile</span></div><div className="rent-demo-report-sections"><div><span>Identity</span><strong>Verified</strong></div><div><span>Financial readiness</span><strong>28% rent-to-income</strong></div><div><span>Rental history</span><strong>11 / 12 on time</strong></div></div><p>Sample data for product demonstration only. Not a real tenant report or rental guarantee.</p></div><div className="rent-demo-report-aside"><span className="rent-demo-detail-icon"><FileText aria-hidden="true" /></span><h4>Explore a renter report.</h4><p>See how profile checks, payment history, and the Rent Score come together for a rental decision.</p><span className="rent-demo-no-signup"><Check aria-hidden="true" /> No registration needed</span></div></div>;
}

export function ScoreDemo() {
  const [activeSection, setActiveSection] = useState<DemoSection>("score");
  const active = sections.find((section) => section.id === activeSection) ?? sections[3];
  const ActiveIcon = active.icon;

  return (
    <section id="score" className="landing-reveal rent-demo-section">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="rent-demo-intro"><div><p className="rent-demo-kicker">See what a rental profile can show</p><h2>More than a number. A clearer rental picture.</h2><p>Explore a sample RentSure profile to see how identity, financial readiness, and rental history can support a more informed decision.</p></div><button type="button" className="rent-demo-report-link" onClick={() => setActiveSection("report")}>Explore sample report <ArrowRight aria-hidden="true" /></button></div>
        <div className="rent-demo-window">
          <div className="rent-demo-windowbar"><div className="rent-demo-window-dots" aria-hidden="true"><span /><span /><span /></div><div className="rent-demo-window-address"><ShieldCheck aria-hidden="true" /> sample.rentsure.ng / renter report</div><span className="rent-demo-window-tag">SAMPLE · VIEW ONLY</span></div>
          <div className="rent-demo-app">
            <nav className="rent-demo-nav" aria-label="Sample renter report sections">{sections.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={activeSection === id} onClick={() => setActiveSection(id)}><Icon aria-hidden="true" /><span>{label}</span><span className="rent-demo-nav-indicator" /></button>)}</nav>
            <div className="rent-demo-content" role="region" aria-label={`${active.label} sample` }>
              <div className="rent-demo-content-head"><div><p>Sample renter profile</p><h3><ActiveIcon aria-hidden="true" />{active.label}</h3></div><span className="rent-demo-content-status"><span /> Demonstration data</span></div>
              {activeSection === "score" && <ScoreBreakdown />}
              {activeSection === "identity" && <IdentityView />}
              {activeSection === "financial" && <FinancialView />}
              {activeSection === "history" && <RentalHistoryView />}
              {activeSection === "verification" && <VerificationView />}
              {activeSection === "report" && <SampleReportView />}
            </div>
          </div>
          <div className="rent-demo-footnote"><ShieldCheck aria-hidden="true" /><span>Sample renter data is illustrative. Explore every section freely; no account is needed.</span></div>
        </div>
      </div>
    </section>
  );
}
