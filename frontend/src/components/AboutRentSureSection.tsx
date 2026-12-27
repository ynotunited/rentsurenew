import { ArrowRight, Building2, MapPin, Users } from "lucide-react";
import { Link } from "react-router-dom";

const missionPrinciples = [
  { title: "For renters", description: "Make it easier to organise and represent your rental history.", icon: Users },
  { title: "For property teams", description: "Bring useful context into applicant and property decisions.", icon: Building2 },
];

export function AboutRentSureSection() {
  return (
    <section id="about-rentsure" className="landing-reveal about-rentsure-section">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="about-rentsure-panel">
          <div className="about-rentsure-main">
            <p className="about-rentsure-kicker"><MapPin aria-hidden="true" /> A platform shaped around Nigeria</p>
            <h2>Building a more transparent rental ecosystem for Nigeria.</h2>
            <p>Renting is personal, but the information behind a rental decision is often scattered. RentSure’s mission is to make that information easier to organise, understand, and share with purpose.</p>
            <Link className="about-rentsure-link" to="/signup?track=RENTER">Be part of a clearer rental process <ArrowRight aria-hidden="true" /></Link>
          </div>
          <div className="about-rentsure-aside">
            <p className="about-rentsure-aside-label">Why we’re building RentSure</p>
            {missionPrinciples.map(({ title, description, icon: Icon }) => <article key={title}><span><Icon aria-hidden="true" /></span><div><h3>{title}</h3><p>{description}</p></div></article>)}
            <p className="about-rentsure-local-note">One rental journey, with clearer context for everyone involved.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
