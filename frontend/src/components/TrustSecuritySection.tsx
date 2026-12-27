import type { LucideIcon } from "lucide-react";
import { ArrowRight, FileText, Fingerprint, KeyRound, LockKeyhole, Share2, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

const trustPoints: Array<{ title: string; body: string; icon: LucideIcon }> = [
  {
    title: "Identity details",
    body: "Email is verified before account activation. Renters can submit NIN or BVN details in their profile; these are not checked against an external registry.",
    icon: Fingerprint,
  },
  {
    title: "Document upload checks",
    body: "Document uploads require an authenticated account and are checked against supported file types and size limits.",
    icon: FileText,
  },
  {
    title: "Privacy and consent",
    body: "Terms acceptance is recorded at activation. The data policy explains the information RentSure collects and how it is used.",
    icon: ShieldCheck,
  },
  {
    title: "You control report sharing",
    body: "A renter initiates a Rent Score share to a landlord or agent. A linked property request must be accepted before its report can be shared.",
    icon: Share2,
  },
  {
    title: "Account access",
    body: "Passwords are stored as bcrypt hashes. Private API routes require a valid access token and the correct account role.",
    icon: KeyRound,
  },
  {
    title: "Data protection practices",
    body: "The API applies standard security headers and limits browser access to configured web origins.",
    icon: LockKeyhole,
  },
];

export function TrustSecuritySection() {
  return (
    <section id="trust-security" className="landing-reveal trust-section">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="trust-intro">
          <div className="trust-intro-copy">
            <p className="trust-kicker">Privacy, access and verification</p>
            <h2>Your information deserves protection.</h2>
            <p>RentSure handles sensitive rental information. Here is what the platform checks, what you control, and where verification has limits.</p>
            <Link className="trust-policy-link" to="/policies#privacy-and-security">Read the privacy and security policy <ArrowRight aria-hidden="true" /></Link>
          </div>
          <div className="trust-visual" aria-hidden="true">
            <div className="trust-visual-orbit trust-visual-orbit-one" />
            <div className="trust-visual-orbit trust-visual-orbit-two" />
            <div className="trust-visual-shield"><ShieldCheck /></div>
            <div className="trust-visual-note"><span /><div><strong>Access checks</strong><small>Account and role required</small></div></div>
            <div className="trust-visual-lock"><LockKeyhole /></div>
          </div>
        </div>
        <div className="trust-point-grid">
          {trustPoints.map(({ title, body, icon: Icon }) => <article className="trust-point" key={title}><div className="trust-point-icon"><Icon aria-hidden="true" /></div><h3>{title}</h3><p>{body}</p></article>)}
        </div>
        <p className="trust-storage-note"><span>Storage note</span> Private document delivery depends on the configured storage service. RentSure does not claim encryption at rest or private file URLs for every deployment.</p>
      </div>
    </section>
  );
}
