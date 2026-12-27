import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowRight,
  BadgeCheck,
  CircleHelp,
  FileText,
  Home,
  LayoutDashboard,
  Search,
  Users,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";

const ZOOM = 1.6;
const FOLLOW_SPEED = 0.16;
const LENS_SIZES = { S: 176, M: 224, L: 272 } as const;
type LensSize = keyof typeof LENS_SIZES;
type LensMode = "magnify" | "xray";

const chartBars = [36, 54, 42, 68, 48, 78, 57, 84, 63, 91, 72, 100];
const customers = [
  { initials: "AN", name: "Ada Nwosu", role: "Applicant · Lekki", score: "850", status: "Strong" },
  { initials: "DO", name: "David Okoro", role: "Applicant · Yaba", score: "724", status: "Ready" },
  { initials: "FM", name: "Fatima Musa", role: "Applicant · Ikeja", score: "612", status: "Review" },
];

function ScoreWorkspace() {
  return (
    <div className="hero-workspace" aria-label="Example RentSure rental readiness dashboard">
      <div className="hero-browserbar"><span /><span /><span /><div>app.rentsureng.com / renter overview</div><BadgeCheck aria-hidden="true" /></div>
      <div className="hero-workspace-body">
        <aside className="hero-sidebar" aria-label="Dashboard sections">
          <div className="hero-sidebar-brand"><LayoutDashboard aria-hidden="true" /></div>
          <span className="hero-sidebar-active" aria-label="Overview"><LayoutDashboard /></span>
          <span aria-label="Renters"><Users /></span>
          <span aria-label="Properties"><Home /></span>
          <span aria-label="Reports"><FileText /></span>
          <span aria-label="Help"><CircleHelp /></span>
        </aside>
        <div className="hero-dashboard">
          <div className="hero-dashboard-heading"><div><p>Rental overview</p><h2>Sample renter overview</h2></div><span className="hero-preview-search" aria-hidden="true"><Search /></span></div>
          <div className="hero-kpi-row">
            <div className="hero-kpi hero-score-card"><span>Sample Rent Score</span><strong>850</strong><small><span className="hero-trend">↑ 28</span> from last month</small><div className="hero-design-note">Label contrast 2.6:1, needs 4.5:1</div></div>
            <div className="hero-chart-card"><div className="hero-chart-top"><div><span>Profile strength</span><strong>Looking good</strong></div><span className="hero-chart-tag">Last 12 months</span></div><div className="hero-chart" aria-label="Profile strength trend across 12 months">{chartBars.map((height, i) => <span key={i} style={{ height: `${height}%` }} />)}</div><div className="hero-design-note hero-chart-note">18px, the grid says 16px</div></div>
          </div>
          <div className="hero-customer-panel"><div className="hero-customer-head"><div><span>Sample profiles</span><strong>Applicants to review</strong></div><span className="hero-view-all-label">Sample list <ArrowRight aria-hidden="true" /></span></div>{customers.map((customer, i) => <div className="hero-customer-row" key={customer.initials}><span className={`hero-avatar hero-avatar-${i}`}>{customer.initials}</span><span className="hero-customer-name"><strong>{customer.name}</strong><small>{customer.role}</small></span><span className="hero-customer-score">{customer.score}</span><span className={`hero-status hero-status-${i}`}>{customer.status}</span><div className="hero-design-note">Button 26px high → 44px</div></div>)}</div>
          <div className="hero-design-note hero-layout-note">Card padding 20px · spacing token 16px</div>
        </div>
      </div>
    </div>
  );
}

export function LandingHero() {
  const [shouldReduceMotion, setShouldReduceMotion] = useState(false);
  const stageRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const copyHostRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef({ x: 0, y: 0 });
  const positionRef = useRef({ x: 0, y: 0 });
  const scheduleLensAnimationRef = useRef<(() => void) | null>(null);
  const sizeRef = useRef<number>(LENS_SIZES.M);
  const [mode, setMode] = useState<LensMode>("magnify");
  const [size, setSize] = useState<LensSize>("M");
  const reduceRef = useRef(shouldReduceMotion);
  reduceRef.current = shouldReduceMotion;
  sizeRef.current = LENS_SIZES[size];

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setShouldReduceMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const setRestPosition = useCallback(() => {
    const stage = stageRef.current;
    const focus = stage?.querySelector<HTMLElement>(".hero-chart") ?? stage?.querySelector<HTMLElement>(".hero-score-card");
    if (!stage || !focus) return;
    const stageRect = stage.getBoundingClientRect();
    const rect = focus.getBoundingClientRect();
    targetRef.current = { x: rect.left - stageRect.left + rect.width / 2, y: rect.top - stageRect.top + rect.height / 2 };
    scheduleLensAnimationRef.current?.();
  }, []);

  const copyScene = useCallback(() => {
    const scene = sceneRef.current;
    const host = copyHostRef.current;
    if (!scene || !host) return;
    host.replaceChildren();
    const copy = scene.cloneNode(true) as HTMLElement & { inert: boolean };
    copy.removeAttribute("id");
    copy.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
    copy.setAttribute("aria-hidden", "true");
    copy.inert = true;
    copy.classList.toggle("hero-lens-copy-xray", mode === "xray");
    copy.style.width = `${scene.getBoundingClientRect().width}px`;
    copy.style.height = `${scene.getBoundingClientRect().height}px`;
    host.append(copy);
  }, [mode]);

  useEffect(() => {
    const stage = stageRef.current;
    const scene = sceneRef.current;
    if (!stage || !scene) return;
    const observer = new ResizeObserver(() => {
      copyScene();
      setRestPosition();
    });
    observer.observe(stage);
    copyScene();
    setRestPosition();
    return () => observer.disconnect();
  }, [copyScene, setRestPosition, size]);

  useEffect(() => {
    let frame = 0;
    let active = true;
    const tick = () => {
      frame = 0;
      if (!active) return;
      const target = targetRef.current;
      const current = positionRef.current;
      if (reduceRef.current) {
        current.x = target.x;
        current.y = target.y;
      } else {
        current.x += (target.x - current.x) * FOLLOW_SPEED;
        current.y += (target.y - current.y) * FOLLOW_SPEED;
      }
      const lens = lensRef.current;
      const host = copyHostRef.current;
      const lensSize = sizeRef.current;
      const remaining = Math.hypot(target.x - current.x, target.y - current.y);
      if (!reduceRef.current && remaining < 0.5) {
        current.x = target.x;
        current.y = target.y;
      }
      if (lens && host) {
        lens.style.left = `${current.x - lensSize / 2}px`;
        lens.style.top = `${current.y - lensSize / 2}px`;
        lens.style.width = `${lensSize}px`;
        lens.style.height = `${lensSize}px`;
        host.style.transform = `translate3d(${lensSize / 2 - current.x * ZOOM}px, ${lensSize / 2 - current.y * ZOOM}px, 0) scale(${ZOOM})`;
      }
      if (!reduceRef.current && remaining >= 0.5) frame = requestAnimationFrame(tick);
    };
    const schedule = () => {
      if (active && frame === 0) frame = requestAnimationFrame(tick);
    };
    scheduleLensAnimationRef.current = schedule;
    schedule();
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      scheduleLensAnimationRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onResize = () => {
      copyScene();
      setRestPosition();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [copyScene, setRestPosition]);

  const moveLens = (event: PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    targetRef.current = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    scheduleLensAnimationRef.current?.();
  };

  return (
    <section
      ref={stageRef}
      className="hero-stage"
      onPointerMove={moveLens}
      onPointerLeave={setRestPosition}
      onPointerDown={moveLens}
      aria-label="RentSure rental profiles"
    >
      <div className="hero-blob hero-blob-lavender" />
      <div className="hero-blob hero-blob-blush" />
      <div className="hero-blob hero-blob-ice" />
      <div ref={sceneRef} className="hero-scene">
        <header className="hero-header">
          <Link to="/" className="hero-brand" aria-label="RentSure home"><BrandLogo size="sm" className="shrink-0" /></Link>
          <nav aria-label="Main navigation">
            <a href="#how-it-works">How it works</a>
            <a href="#score">Rent score</a>
            <details className="hero-nav-menu">
              <summary>Explore sections</summary>
              <div className="hero-nav-menu-panel">
                <a href="#rental-problem">The rental problem</a>
                <a href="#features">Product features</a>
                <a href="#property-teams">For property teams</a>
                <a href="#trust-security">Trust and security</a>
                <a href="#about-rentsure">About RentSure</a>
                <a href="#pricing-model">Pricing approach</a>
                <a href="#faq">FAQs</a>
                <a href="#final-cta">Get started</a>
              </div>
            </details>
            <Link to="/policies">Policies</Link>
          </nav>
          <div className="hero-header-actions"><Link className="hero-signin" to="/login">Sign in</Link><Button asChild className="hero-header-cta"><Link to="/signup?track=RENTER">Get started <ArrowRight /></Link></Button></div>
        </header>

        <div className="hero-content">
          <div className="hero-copy">
            <span className="hero-tag"><span /> Rental profiles with more context</span>
            <h1>Know what makes a renter <em>ready.</em></h1>
            <p>RentSure helps tenants show their rental track record and gives property teams a clearer view before they say yes.</p>
            <div className="hero-actions"><Button asChild className="hero-primary"><Link to="/signup?track=RENTER">Build your rent profile <ArrowRight /></Link></Button><Button asChild variant="outline" className="hero-secondary"><a href="#how-it-works">See how it works <ArrowDownRight /></a></Button></div>
            <div className="hero-controls" aria-label="Magnifier controls">
              <div className="hero-segment" role="group" aria-label="Lens mode"><span>Lens</span><button type="button" aria-pressed={mode === "magnify"} onClick={() => setMode("magnify")}>Magnify</button><button type="button" aria-pressed={mode === "xray"} onClick={() => setMode("xray")}>X-ray</button></div>
              <div className="hero-segment hero-size-segment" role="group" aria-label="Lens size"><span>Size</span>{(Object.keys(LENS_SIZES) as LensSize[]).map((value) => <button type="button" key={value} aria-label={`Lens size ${value}`} aria-pressed={size === value} onClick={() => setSize(value)}>{value}</button>)}</div>
            </div>
            <p className="hero-control-hint">Move your pointer over the profile to inspect the details.</p>
          </div>
          <div className={`hero-preview-wrap ${shouldReduceMotion ? "hero-no-entry-motion" : ""}`}>
            <ScoreWorkspace />
            <div className="hero-preview-caption"><span><span /> Sample profile preview</span><span>Illustrative data · for renters and property teams</span></div>
          </div>
        </div>
      </div>

      <div ref={lensRef} className={`hero-lens ${mode === "xray" ? "hero-lens-xray" : ""}`} aria-hidden="true">
        <div className="hero-lens-window"><div ref={copyHostRef} className="hero-lens-copy-host" /></div>
        <div className="hero-lens-rim" /><div className="hero-lens-glint" />
      </div>
      <div className="hero-bottom-note"><span>Clearer rental decisions start with a better view.</span><ArrowDownRight aria-hidden="true" /></div>
    </section>
  );
}
