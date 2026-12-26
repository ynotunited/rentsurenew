import { useEffect } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Building2,
  Check,
  CircleCheck,
  Clock3,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePageSeo } from "@/lib/usePageSeo";
import { LandingHero } from "@/components/LandingHero";
import { MegaFooter } from "@/components/MegaFooter";

const signals: Array<{ title: string; value: string; detail: string; icon: LucideIcon }> = [
  { title: "On-time rent history", value: "11 of 12 months", detail: "Consistent payment record", icon: CircleCheck },
  { title: "Identity verification", value: "ID and income verified", detail: "Verified profile details", icon: ShieldCheck },
  { title: "Affordability", value: "3.4× rent coverage", detail: "Income supports the rent", icon: Check },
  { title: "Address stability", value: "24 months", detail: "At current address", icon: Building2 },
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
        <section id="value" className="landing-reveal bg-slate-50 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <div className="mx-auto mb-12 max-w-2xl text-center"><p className="text-sm font-semibold uppercase tracking-[.18em] text-blue-700">Made for both sides</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">A clearer start to every rental</h2><p className="mt-4 leading-7 text-slate-600">Turn payment consistency into a profile that makes applications feel less uncertain. Review rental readiness at a glance instead of relying only on instinct and paperwork.</p></div>
            <div className="grid gap-5 md:grid-cols-2">
              <article className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9"><div className="mb-6 grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-700"><Users className="h-6 w-6" /></div><p className="text-sm font-semibold text-blue-700">For tenants</p><h3 className="mt-2 text-2xl font-bold">Let your rental history speak for you.</h3><p className="mt-3 leading-7 text-slate-600">Build a trusted rental profile and trust score before you step into a viewing or engage with agents and landlords.</p><ul className="mt-6 space-y-3 text-sm text-slate-700">{["Show a clear 0–900 rent score backed by your behavior and rent history.", "Reduce friction during screening and negotiations.", "Keep records, reminders, and rent proof in one place."].map((item) => <li key={item} className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />{item}</li>)}</ul></article>
              <article className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9"><div className="mb-6 grid h-12 w-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-700"><Building2 className="h-6 w-6" /></div><p className="text-sm font-semibold text-indigo-700">For owners &amp; agents</p><h3 className="mt-2 text-2xl font-bold">Make decisions with more confidence.</h3><p className="mt-3 leading-7 text-slate-600">Understand a renter’s readiness with a useful view of the information that matters to a rental decision.</p><ul className="mt-6 space-y-3 text-sm text-slate-700">{["See whether a tenant is likely to pay consistently.", "Review history and trust indicators at a glance.", "Cut vacancy risk without compromising good judgement."].map((item) => <li key={item} className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" />{item}</li>)}</ul></article>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="landing-reveal py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 lg:px-8"><div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr] lg:items-center"><div><p className="text-sm font-semibold uppercase tracking-[.18em] text-blue-700">How it works</p><h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">A simple trust layer for every rental decision.</h2><p className="mt-5 leading-7 text-slate-600">RentSure brings the right rental information into one clear flow, helping both sides move forward with more confidence.</p><Button asChild className="mt-7 rounded-full bg-[var(--rentsure-blue)] px-6 hover:bg-[var(--rentsure-blue-deep)]"><Link to="/signup">Get started <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div><ol className="space-y-4">{[{ n: "01", title: "Connect your rental profile", body: "Tenants add identity, payment records, and other supporting information.", icon: Users }, { n: "02", title: "Receive a clear 0–900 rent score", body: "RentSure turns renter information into a simple trust score that is easy to understand.", icon: ShieldCheck }, { n: "03", title: "Decide with comfort", body: "Owners and agents review the score and can request additional information.", icon: Clock3 }].map((step) => <li key={step.n} className="flex gap-5 rounded-2xl border border-slate-200 p-5 sm:p-6"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-700"><step.icon className="h-5 w-5" /></div><div><div className="flex items-center gap-3"><span className="text-xs font-bold tracking-widest text-blue-700">{step.n}</span><h3 className="font-bold">{step.title}</h3></div><p className="mt-2 text-sm leading-6 text-slate-600">{step.body}</p></div></li>)}</ol></div></div>
        </section>

        <section id="score" className="landing-reveal bg-[#f5f7ff] py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 lg:px-8"><div className="grid gap-12 lg:grid-cols-2 lg:items-center"><div><p className="text-sm font-semibold uppercase tracking-[.18em] text-blue-700">0–900 rent score technology</p><h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Built to answer the question every owner asks: can I trust this tenant?</h2><p className="mt-5 leading-7 text-slate-600">The score is useful when it makes decisions clearer. RentSure combines rental behavior, profile information, and consistency signals into a format tenants and property teams can understand.</p><div className="mt-8 grid gap-4 sm:grid-cols-2">{signals.map((signal) => <div key={signal.title} className="rounded-2xl border border-slate-200/80 bg-white p-4"><signal.icon className="h-5 w-5 text-blue-700" /><h3 className="mt-3 text-sm font-bold">{signal.title}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{signal.detail}</p></div>)}</div></div><div className="rounded-[2rem] bg-[var(--rentsure-blue-deep)] p-8 text-white shadow-xl sm:p-10"><div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10"><ShieldCheck className="h-6 w-6 text-blue-200" /></div><div><p className="font-bold">RentSure score</p><p className="text-xs text-blue-200">A clearer view of rental readiness</p></div></div><p className="mt-10 text-center text-6xl font-bold tracking-tight">850<span className="text-2xl text-blue-200"> / 900</span></p><div className="mx-auto mt-6 h-3 max-w-sm rounded-full bg-white/15"><div className="h-full w-[85%] rounded-full bg-gradient-to-r from-blue-200 to-blue-500" /></div><div className="mx-auto mt-2 flex max-w-sm justify-between text-[10px] text-blue-200/75"><span>0</span><span>300</span><span>500</span><span>750</span><span>900</span></div><p className="mx-auto mt-6 max-w-sm text-center text-sm leading-6 text-blue-100/75">A simple score backed by a renter’s profile and rental behavior.</p><div className="mt-8 border-t border-white/15 pt-6"><div className="flex items-center justify-between text-sm"><span className="text-blue-100/70">Profile signals</span><span className="font-semibold">Verified information</span></div><div className="mt-4 flex items-center justify-between text-sm"><span className="text-blue-100/70">Rent history</span><span className="font-semibold">11 of 12 months on time</span></div></div></div></div></div>
        </section>

        <section className="landing-reveal py-16 sm:py-20"><div className="mx-auto max-w-7xl px-5 lg:px-8"><div className="rentsure-story-cta"><div className="rentsure-story-copy"><p className="rentsure-story-kicker">A clearer start, together</p><h2>Your next home starts with a stronger profile.</h2><p>Show your rental track record clearly and help property teams make decisions with more confidence.</p><Button asChild className="rentsure-story-button"><Link to="/signup">Build your rent profile <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div></div></div></section>

      </main>

      <MegaFooter />
    </div>
  );
}
