import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Clock3,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePageSeo } from "@/lib/usePageSeo";
import { LandingHero } from "@/components/LandingHero";
import { MegaFooter } from "@/components/MegaFooter";
import { ScoreDemo } from "@/components/ScoreDemo";
import { TrustSecuritySection } from "@/components/TrustSecuritySection";
import { PropertyTeamsSection } from "@/components/PropertyTeamsSection";
import { FeatureShowcase } from "@/components/FeatureShowcase";
import { PricingModelSection } from "@/components/PricingModelSection";
import { LandingFaq } from "@/components/LandingFaq";
import { AboutRentSureSection } from "@/components/AboutRentSureSection";

const rentalProblems = [
  "Fake or incomplete tenant information",
  "Rental history that is hard to verify",
  "Uncertainty about missed rent or defaults",
  "The same documents requested again and again",
  "Too little transparency for either side",
];

const rentsureAnswers = [
  "Verified rental profiles",
  "A clear Rent Score",
  "Centralised rental records",
  "Better tenant screening",
  "More informed rental decisions",
];

export default function Landing() {
  useEffect(() => {
    const sections = document.querySelectorAll<HTMLElement>(".landing-main .landing-reveal");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion || !("IntersectionObserver" in window)) {
      sections.forEach((section) => section.classList.add("is-revealed"));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -36px 0px" });

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  usePageSeo({
    title: "RentSure | Rent Score for Tenants, Confidence for Property Owners",
    description: "RentSure helps tenants build trust early and helps landlords or agents make rental decisions with more confidence.",
    canonicalPath: "/",
  });

  return (
    <div className="min-h-screen overflow-hidden bg-white text-slate-950">
      <main className="landing-main">
        <LandingHero />
        <section id="rental-problem" className="landing-reveal rental-clarity-section">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <div className="rental-clarity-heading">
              <p className="rental-clarity-kicker">A better way to rent</p>
              <h2>Renting in Nigeria shouldn’t be a guessing game.</h2>
              <p>When trust depends on scattered documents and word of mouth, good renters and property teams are left carrying the uncertainty.</p>
            </div>
            <div className="rental-clarity-compare">
              <div className="rental-clarity-problem">
                <h3>Too much left unknown</h3>
                <ul aria-label="Common rental problems">
                  {rentalProblems.map((item) => <li key={item}><CircleAlert aria-hidden="true" /><span>{item}</span></li>)}
                </ul>
              </div>
              <div className="rental-clarity-solution">
                <p className="rental-clarity-brand">RentSure brings clarity</p>
                <h3>Useful rental information, in one place.</h3>
                <ul aria-label="What RentSure provides">
                  {rentsureAnswers.map((item) => <li key={item}><CircleCheck aria-hidden="true" /><span>{item}</span></li>)}
                </ul>
              </div>
            </div>
          </div>
        </section>
        <FeatureShowcase />

        <section id="how-it-works" className="landing-reveal py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 lg:px-8"><div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr] lg:items-center"><div><p className="text-sm font-semibold uppercase tracking-[.18em] text-blue-700">How it works</p><h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">A simple trust layer for every rental decision.</h2><p className="mt-5 leading-7 text-slate-600">RentSure brings the right rental information into one clear flow, helping both sides move forward with more confidence.</p><Button asChild className="mt-7 rounded-full bg-[var(--rentsure-blue)] px-6 hover:bg-[var(--rentsure-blue-deep)]"><Link to="/signup?track=RENTER">Get started <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div><ol className="space-y-4">{[{ n: "01", title: "Connect your rental profile", body: "Tenants add identity, payment records, and other supporting information.", icon: Users }, { n: "02", title: "Receive a clear 0–900 rent score", body: "RentSure turns renter information into a simple trust score that is easy to understand.", icon: ShieldCheck }, { n: "03", title: "Decide with comfort", body: "Owners and agents review the score and can request additional information.", icon: Clock3 }].map((step) => <li key={step.n} className="flex gap-5 rounded-2xl border border-slate-200 p-5 sm:p-6"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-700"><step.icon className="h-5 w-5" /></div><div><div className="flex items-center gap-3"><span className="text-xs font-bold tracking-widest text-blue-700">{step.n}</span><h3 className="font-bold">{step.title}</h3></div><p className="mt-2 text-sm leading-6 text-slate-600">{step.body}</p></div></li>)}</ol></div></div>
        </section>

        <PropertyTeamsSection />

        <ScoreDemo />
        <TrustSecuritySection />
        <AboutRentSureSection />
        <PricingModelSection />
        <LandingFaq />

        <section id="final-cta" className="landing-reveal py-16 sm:py-20"><div className="mx-auto max-w-7xl px-5 lg:px-8"><div className="rentsure-story-cta"><div className="rentsure-story-copy"><p className="rentsure-story-kicker">A clearer start, together</p><h2>Your next home starts with a stronger profile.</h2><p>Show your rental track record clearly and help property teams make decisions with more confidence.</p><Button asChild className="rentsure-story-button"><Link to="/signup?track=RENTER">Build your rent profile <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div></div></div></section>

      </main>

      <MegaFooter />
    </div>
  );
}
