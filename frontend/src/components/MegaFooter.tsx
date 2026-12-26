import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, ChevronDown, Instagram, Linkedin, LoaderCircle, Youtube } from "lucide-react";

type SignupState = "idle" | "loading" | "success";

const groups = [
  { title: "Product", links: [{ label: "Rent score", href: "/#score" }, { label: "For tenants", href: "/#value" }, { label: "For property teams", href: "/#value" }, { label: "How it works", href: "/#how-it-works" }] },
  { title: "Resources", links: [{ label: "Getting started", href: "/signup" }, { label: "Help centre", href: "mailto:info@rentsureng.com" }, { label: "Rental insights", href: "/#how-it-works" }, { label: "Contact support", href: "mailto:info@rentsureng.com" }] },
  { title: "Company", links: [{ label: "About RentSure", href: "/#value" }, { label: "For landlords", href: "/signup" }, { label: "For renters", href: "/signup" }, { label: "Contact", href: "mailto:info@rentsureng.com" }] },
  { title: "Legal", links: [{ label: "Terms & Conditions", href: "/policies#terms-and-conditions" }, { label: "Privacy & security", href: "/policies#privacy-and-security" }, { label: "Data policy", href: "/policies#data-policy" }, { label: "Policies overview", href: "/policies" }] },
  { title: "Social", links: [{ label: "Instagram", href: "https://instagram.com/rentsure" }, { label: "LinkedIn", href: "https://www.linkedin.com/company/rentsure" }, { label: "X", href: "https://x.com/rentsure" }, { label: "Email", href: "mailto:info@rentsureng.com" }] },
];

function FooterLink({ label, href }: { label: string; href: string }) {
  const external = href.startsWith("http") || href.startsWith("mailto:");
  return external
    ? <a className="mega-footer-link" href={href} target={href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("http") ? "noopener noreferrer" : undefined}>{label}<ArrowUpRight aria-hidden="true" /></a>
    : <Link className="mega-footer-link" to={href}>{label}<ArrowUpRight aria-hidden="true" /></Link>;
}

export function MegaFooter() {
  const footerRef = useRef<HTMLElement>(null);
  const [signupState, setSignupState] = useState<SignupState>("idle");
  const [mobile, setMobile] = useState(false);
  const [wordmarkVisible, setWordmarkVisible] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 600px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setWordmarkVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.08 });
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  const handleSubscribe = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (signupState !== "idle") return;
    setSignupState("loading");
    window.setTimeout(() => setSignupState("success"), 850);
  };

  return (
    <footer className="mega-footer" ref={footerRef}>
      <div className="mega-footer-inner">
        <section className="mega-newsletter" aria-labelledby="mega-newsletter-title">
          <div className="mega-newsletter-copy">
            <p className="mega-footer-kicker">A little more confidence, now and then</p>
            <h2 id="mega-newsletter-title">Good renting starts <em>here.</em></h2>
            <p>Get occasional RentSure updates, practical rental tips, and product news.</p>
          </div>
          <form className="mega-newsletter-form" onSubmit={handleSubscribe}>
            <label className="sr-only" htmlFor="mega-footer-email">Email address</label>
            <input id="mega-footer-email" type="email" name="email" placeholder="Your email address" autoComplete="email" required disabled={signupState !== "idle"} />
            <button type="submit" disabled={signupState !== "idle"} aria-live="polite">
              {signupState === "loading" ? <><LoaderCircle className="mega-spin" aria-hidden="true" /> Subscribing</> : signupState === "success" ? <><Check aria-hidden="true" /> You’re in!</> : <>Subscribe <ArrowUpRight aria-hidden="true" /></>}
            </button>
            <span className="mega-newsletter-note" aria-live="polite">{signupState === "success" ? "Thanks for joining RentSure updates." : "No spam. Just useful rental updates, occasionally."}</span>
          </form>
        </section>

        <nav className="mega-footer-nav" aria-label="Footer">
          {groups.map((group) => (
            <details className="mega-footer-group" key={group.title} open={!mobile}>
              <summary>{group.title}<ChevronDown aria-hidden="true" /></summary>
              <div className="mega-footer-group-links">{group.links.map((link) => <FooterLink key={link.label} {...link} />)}</div>
            </details>
          ))}
        </nav>

        <div className="mega-footer-bottom">
          <span className="mega-copyright">© {new Date().getFullYear()} RentSure</span>
          <span className="mega-status"><span aria-hidden="true" />All systems normal</span>
          <label className="mega-language"><span className="sr-only">Language</span><select defaultValue="en"><option value="en">English</option></select><ChevronDown aria-hidden="true" /></label>
          <div className="mega-social-icons" aria-label="Social media">
            <a href="https://www.linkedin.com/company/rentsure" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><Linkedin /></a>
            <a href="https://instagram.com/rentsure" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><Instagram /></a>
            <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" aria-label="YouTube"><Youtube /></a>
          </div>
        </div>
      </div>
      <div className={`mega-wordmark ${wordmarkVisible ? "is-visible" : ""}`} aria-hidden="true">RentSure</div>
    </footer>
  );
}
