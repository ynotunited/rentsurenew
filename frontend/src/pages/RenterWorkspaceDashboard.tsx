import { ArrowRight, BadgeCheck, Building2, CalendarClock, CreditCard, FileCheck2, Share2, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useRenterWorkspace } from "@/lib/renter-workspace-context";
import { getRenterOnboarding } from "@/lib/onboarding";
import { decisionBadgeClass, formatDate, rentScoreDriverDetail, rentScoreBandLabel, scoreBandBadgeClass } from "@/lib/renter-workspace-presenters";

export default function RenterWorkspaceDashboard() {
  const { data, pendingSchedules } = useRenterWorkspace();
  if (!data) return null;

  const onboarding = getRenterOnboarding(data.profile);
  const score = data.rentScore.summary.score;
  const maxScore = data.rentScore.summary.maxScore;
  const scorePercent = maxScore > 0 ? Math.max(0, Math.min(100, (score / maxScore) * 100)) : 0;
  const identityStatus = data.profile.identityReviewStatus;
  const identityLabel = identityStatus === "APPROVED" ? "Verified" : identityStatus === "PENDING" ? "In review" : identityStatus === "FAILED" ? "Needs attention" : "Not submitted";
  const activeFactors = data.rentScore.breakdown.filter((item) => item.appliedOccurrences > 0);

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 md:space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[var(--rentsure-blue)]">Your rental profile</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-[-0.035em] text-[#14213d] sm:text-[30px]">Renter overview</h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[#64718b]">Keep your profile current and follow updates connected to your rental history.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="h-10 rounded-xl border-[#dce5f3] bg-white text-[#263754] hover:border-[var(--rentsure-blue)] hover:text-[var(--rentsure-blue)]"><Link to="/account/renter/share-score"><Share2 className="mr-2 h-4 w-4" />Share Rent Score</Link></Button>
          <Button asChild className="h-10 rounded-xl bg-[var(--rentsure-blue)] px-4 text-white shadow-[0_8px_18px_-10px_rgba(18,0,255,.8)] hover:bg-[var(--rentsure-blue-deep)]"><Link to="/account/renter/profile"><FileCheck2 className="mr-2 h-4 w-4" />View profile</Link></Button>
        </div>
      </div>

      {!onboarding.isComplete ? (
        <section className="flex flex-col gap-4 rounded-[20px] border border-[#dce5f3] bg-white px-4 py-4 shadow-[0_8px_24px_-22px_rgba(20,33,61,.35)] sm:flex-row sm:items-center sm:justify-between sm:px-5" aria-label="Profile setup progress">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#edf2ff] text-[var(--rentsure-blue)]"><BadgeCheck className="h-5 w-5" aria-hidden="true" /></span>
            <div className="min-w-0"><p className="text-sm font-semibold text-[#1a2945]">Complete your renter setup</p><p className="mt-1 truncate text-xs text-[#748199]">{onboarding.completedCount} of {onboarding.totalCount} steps done{onboarding.nextStep ? ` · Next: ${onboarding.nextStep.title}` : ""}</p></div>
          </div>
          <div className="flex items-center gap-3 sm:w-[40%] sm:min-w-64"><div className="h-2 flex-1 overflow-hidden rounded-full bg-[#e7edf7]"><div className="h-full rounded-full bg-[var(--rentsure-blue)] transition-[width]" style={{ width: `${Math.round((onboarding.completedCount / Math.max(onboarding.totalCount, 1)) * 100)}%` }} /></div><span className="w-10 text-right text-xs font-semibold text-[#52617c]">{Math.round((onboarding.completedCount / Math.max(onboarding.totalCount, 1)) * 100)}%</span><Button asChild size="sm" className="shrink-0 rounded-lg bg-[var(--rentsure-blue)] hover:bg-[var(--rentsure-blue-deep)]"><Link to={onboarding.nextStep?.href || "/account/renter/profile"}>{onboarding.nextStep?.actionLabel || "Continue"}</Link></Button></div>
        </section>
      ) : null}

      <section aria-label="Renter profile summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryTile label="Profile completion" value={`${data.summary.profileCompletenessPercent}%`} detail="Information added" icon={BadgeCheck} accent />
        <SummaryTile label="Identity review" value={identityLabel} detail="Identity verification status" icon={ShieldCheck} />
        <SummaryTile label="Linked properties" value={String(data.summary.activeLinkedCases)} detail="Rental records connected" icon={Building2} />
        <SummaryTile label="Payment follow-ups" value={String(data.summary.pendingSchedules)} detail="Schedules awaiting confirmation" icon={CalendarClock} />
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.12fr_.88fr] xl:gap-5">
        <section className="overflow-hidden rounded-[22px] border border-[#dfe7f4] bg-white shadow-[0_12px_34px_-28px_rgba(20,33,61,.35)]" aria-labelledby="rent-score-heading">
          <div className="flex items-start justify-between gap-4 border-b border-[#edf1f7] px-4 py-4 sm:px-5">
            <div><p className="text-sm font-medium text-[var(--rentsure-blue)]">RentSure profile</p><h2 id="rent-score-heading" className="mt-1 text-base font-semibold text-[#14213d]">Your Rent Score</h2></div>
            <Badge className={scoreBandBadgeClass(data.rentScore.summary.scoreBand)}>{rentScoreBandLabel(data.rentScore.summary.scoreBand)}</Badge>
          </div>
          <div className="grid items-center gap-5 px-4 py-5 sm:grid-cols-[190px_1fr] sm:px-5">
            <div className="flex items-center justify-center">
              <div className="grid h-40 w-40 place-items-center rounded-full p-[10px]" style={{ background: `conic-gradient(var(--rentsure-blue) ${scorePercent}%, #e2e9f4 ${scorePercent}% 100%)` }} role="img" aria-label={`Rent Score ${score} out of ${maxScore}`}>
                <div className="grid h-full w-full place-content-center rounded-full bg-white text-center"><span className="text-[11px] font-medium text-[#71809a]">CURRENT SCORE</span><span className="mt-1 text-4xl font-semibold tracking-[-0.06em] text-[#152441]">{score}</span><span className="text-xs text-[#8a95a7]">out of {maxScore}</span></div>
              </div>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#1a2945]">A clear view of your rental profile</p>
              <p className="mt-1.5 max-w-xl text-xs leading-5 text-[#748199]">Your score reflects information currently recorded in your RentSure profile. Keep details and payment records up to date.</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <ScoreMini label="Positive points" value={`+${data.rentScore.summary.positivePoints}`} tone="positive" />
                <ScoreMini label="Review factors" value={String(activeFactors.length)} />
                <ScoreMini label="Payment status" value={pendingSchedules.length ? `${pendingSchedules.length} to confirm` : "Up to date"} />
                <ScoreMini label="Identity" value={identityLabel} />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild className="rounded-xl bg-[var(--rentsure-blue)] hover:bg-[var(--rentsure-blue-deep)]"><Link to="/account/renter/buy-score">View score details <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
                <Button asChild variant="outline" className="rounded-xl border-[#dce5f3]"><Link to="/account/renter/share-score">Share report</Link></Button>
              </div>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-[22px] border border-[#dfe7f4] bg-white shadow-[0_12px_34px_-28px_rgba(20,33,61,.35)]" aria-labelledby="next-steps-heading">
          <div className="border-b border-[#edf1f7] px-4 py-4 sm:px-5"><h2 id="next-steps-heading" className="text-base font-semibold text-[#14213d]">Next steps</h2><p className="mt-1 text-xs text-[#79859a]">A few things to keep your profile current</p></div>
          <div className="divide-y divide-[#edf1f7] px-4 sm:px-5">
            <NextStep icon={identityStatus === "APPROVED" ? ShieldCheck : FileCheck2} title="Identity verification" detail={identityLabel} href="/account/renter/profile" action={identityStatus === "APPROVED" ? "View" : "Review"} />
            <NextStep icon={CreditCard} title="Payment records" detail={pendingSchedules.length ? `${pendingSchedules.length} confirmation${pendingSchedules.length === 1 ? "" : "s"} waiting` : "No confirmations waiting"} href="/account/renter/payments" action="Open" />
            <NextStep icon={Share2} title="Share your Rent Score" detail={data.shareHistory.length ? `${data.shareHistory.length} recent share${data.shareHistory.length === 1 ? "" : "s"}` : "Share a report when a landlord requests it"} href="/account/renter/share-score" action="Share" />
          </div>
          <div className="m-4 mt-3 rounded-xl bg-[#f4f7ff] px-3.5 py-3 sm:m-5 sm:mt-3"><p className="text-xs font-semibold text-[#263754]">Your information stays in your control</p><p className="mt-1 text-[11px] leading-5 text-[#748199]">Review who you share a report with from the sharing page.</p></div>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2 xl:gap-5">
        <section className="overflow-hidden rounded-[22px] border border-[#dfe7f4] bg-white shadow-[0_10px_30px_-26px_rgba(20,33,61,.3)]" aria-labelledby="linked-properties-heading">
          <div className="flex items-center justify-between gap-3 border-b border-[#edf1f7] px-4 py-4 sm:px-5"><div><h2 id="linked-properties-heading" className="text-base font-semibold text-[#14213d]">Linked rental properties</h2><p className="mt-1 text-xs text-[#79859a]">Rental records connected to your profile</p></div><Building2 className="h-5 w-5 text-[var(--rentsure-blue)]" aria-hidden="true" /></div>
          {data.linkedCases.length ? <div className="divide-y divide-[#edf1f7]">{data.linkedCases.slice(0, 4).map((item) => <div key={item.id} className="flex items-start gap-3 px-4 py-3.5 sm:px-5"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#edf2ff] text-[var(--rentsure-blue)]"><Building2 className="h-5 w-5" aria-hidden="true" /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-[#1a2945]">{item.property.name}</p><p className="mt-1 truncate text-xs text-[#748199]">{item.property.address}, {item.property.city}</p>{item.decisionNote ? <p className="mt-1 text-xs text-[#748199]">{item.decisionNote}</p> : null}</div><Badge className={decisionBadgeClass(item.decision || item.status)} variant="outline">{item.decision || item.status}</Badge></div>)}</div> : <EmptyPanel icon={Building2} title="No properties linked yet" body="When a property owner links you to a rental, its record will appear here." />}
        </section>

        <section className="overflow-hidden rounded-[22px] border border-[#dfe7f4] bg-white shadow-[0_10px_30px_-26px_rgba(20,33,61,.3)]" aria-labelledby="recent-activity-heading">
          <div className="flex items-center justify-between gap-3 border-b border-[#edf1f7] px-4 py-4 sm:px-5"><div><h2 id="recent-activity-heading" className="text-base font-semibold text-[#14213d]">Recent activity</h2><p className="mt-1 text-xs text-[#79859a]">Changes recorded on your profile</p></div><Sparkles className="h-5 w-5 text-[var(--rentsure-blue)]" aria-hidden="true" /></div>
          {data.rentScore.recentEvents.length ? <div className="divide-y divide-[#edf1f7]">{data.rentScore.recentEvents.slice(0, 4).map((event) => <div key={event.id} className="flex items-start gap-3 px-4 py-3.5 sm:px-5"><span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#edf2ff] text-[var(--rentsure-blue)]"><FileCheck2 className="h-4 w-4" aria-hidden="true" /></span><div className="min-w-0 flex-1"><p className="text-sm font-medium text-[#1a2945]">{event.rule.name}</p><p className="mt-1 text-xs leading-5 text-[#748199]">{event.sourceNote || "Rent score activity recorded"}</p></div><div className="shrink-0 text-right"><p className={`text-xs font-semibold ${event.rule.points >= 0 ? "text-[#21754b]" : "text-[#a13c44]"}`}>{event.rule.points > 0 ? "+" : ""}{event.rule.points}</p><p className="mt-1 text-[10px] text-[#929caf]">{formatDate(event.occurredAt)}</p></div></div>)}</div> : <EmptyPanel icon={Sparkles} title="Nothing new yet" body="Score and profile activity will appear here when it is recorded." />}
          {data.shareHistory.length ? <div className="border-t border-[#edf1f7] px-4 py-3 sm:px-5"><Link to="/account/renter/share-score" className="text-xs font-semibold text-[var(--rentsure-blue)] hover:underline">View {data.shareHistory.length} recent report share{data.shareHistory.length === 1 ? "" : "s"} <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></Link></div> : null}
        </section>
      </div>

      {activeFactors.length ? <section className="overflow-hidden rounded-[22px] border border-[#dfe7f4] bg-white shadow-[0_10px_30px_-26px_rgba(20,33,61,.3)]" aria-labelledby="score-factors-heading">
        <div className="border-b border-[#edf1f7] px-4 py-4 sm:px-5"><h2 id="score-factors-heading" className="text-base font-semibold text-[#14213d]">Score factors</h2><p className="mt-1 text-xs text-[#79859a]">Items currently contributing to your score</p></div>
        <div className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">{activeFactors.slice(0, 6).map((item) => <div key={item.ruleId} className="flex items-center justify-between gap-3 rounded-xl border border-[#e7edf6] bg-[#fbfcff] px-3.5 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium text-[#263754]">{item.name}</p><p className="mt-1 truncate text-[11px] text-[#8290a6]">{rentScoreDriverDetail(item)}</p></div><span className={`shrink-0 text-sm font-semibold ${item.contribution >= 0 ? "text-[#21754b]" : "text-[#a13c44]"}`}>{item.contribution > 0 ? "+" : ""}{item.contribution}</span></div>)}</div>
      </section> : null}
    </div>
  );
}

function SummaryTile({ label, value, detail, icon: Icon, accent = false }: { label: string; value: string; detail: string; icon: typeof BadgeCheck; accent?: boolean }) {
  return <article className={`rounded-2xl border p-4 sm:p-5 ${accent ? "border-[var(--rentsure-blue)] bg-[var(--rentsure-blue)] text-white shadow-[0_16px_30px_-24px_rgba(18,0,255,.8)]" : "border-[#e0e7f2] bg-white text-[#14213d] shadow-[0_8px_24px_-22px_rgba(20,33,61,.35)]"}`}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className={`text-sm font-medium ${accent ? "text-white/80" : "text-[#64718b]"}`}>{label}</p><p className="mt-2 truncate text-2xl font-semibold tracking-[-0.035em]">{value}</p></div><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${accent ? "bg-white/15 text-white" : "bg-[#edf2ff] text-[var(--rentsure-blue)]"}`}><Icon className="h-[18px] w-[18px]" aria-hidden="true" /></span></div><p className={`mt-3 text-xs ${accent ? "text-white/70" : "text-[#8792a5]"}`}>{detail}</p></article>;
}

function ScoreMini({ label, value, tone }: { label: string; value: string; tone?: "positive" }) {
  return <div className="rounded-xl border border-[#e5ebf4] bg-[#fafcff] px-3 py-2.5"><p className="text-[11px] text-[#8190a6]">{label}</p><p className={`mt-1 text-sm font-semibold ${tone === "positive" ? "text-[#21754b]" : "text-[#263754]"}`}>{value}</p></div>;
}

function NextStep({ icon: Icon, title, detail, href, action }: { icon: typeof ShieldCheck; title: string; detail: string; href: string; action: string }) {
  return <Link to={href} className="group flex items-center gap-3 py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--rentsure-blue)]"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#edf2ff] text-[var(--rentsure-blue)]"><Icon className="h-4 w-4" aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-[#263754]">{title}</span><span className="mt-0.5 block truncate text-xs text-[#8190a6]">{detail}</span></span><span className="text-xs font-semibold text-[var(--rentsure-blue)]">{action}<ArrowRight className="ml-1 inline h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></span></Link>;
}

function EmptyPanel({ icon: Icon, title, body }: { icon: typeof Building2; title: string; body: string }) {
  return <div className="flex min-h-40 flex-col items-center justify-center px-5 py-7 text-center"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf2ff] text-[var(--rentsure-blue)]"><Icon className="h-5 w-5" aria-hidden="true" /></span><p className="mt-3 text-sm font-semibold text-[#263754]">{title}</p><p className="mt-1 max-w-sm text-xs leading-5 text-[#8190a6]">{body}</p></div>;
}
