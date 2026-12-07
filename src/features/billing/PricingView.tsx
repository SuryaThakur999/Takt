import { useState } from "react";
import {
  BILLING,
  creditsLeft,
  isLive,
  money,
  price,
  yearlyPerMonth,
  yearlySavings,
  yearlySavingsPct,
  studioPrice,
  type Entitlement,
} from "../../stores/billing";

interface Props {
  ent: Entitlement;
  onStartPro: () => void;
  onStartStudio?: () => void;
  show4k?: boolean;
  onEndPro: () => void;
  reason?: "quality" | "credits" | "4k" | null;
  onClose?: () => void;
  modal?: boolean;
}

const Check = () => (
  <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-[#1ed760]" fill="currentColor" aria-hidden>
    <path d="m9.5 17.3-4.8-4.8 1.4-1.4 3.4 3.4 8.4-8.4 1.4 1.4z" />
  </svg>
);

export default function PricingView({
  ent,
  onStartPro,
  onStartStudio,
  show4k,
  onEndPro,
  reason,
  onClose,
  modal,
}: Props) {
  const [yearly, setYearly] = useState(false);
  const left = creditsLeft(ent);
  const pro = ent.tier !== "free";
  const studio = ent.tier === "studio";
  const planName = studio ? "Studio" : "Pro";
  const headline =
    reason === "credits"
      ? "You have used your free exports today"
      : reason === "quality"
        ? "Full HD export is part of Pro"
        : reason === "4k"
          ? "4K export is part of Studio"
          : "Plans";
  const sub =
    reason === "credits"
      ? "Your film is safe. It stays in your project. Pro has no daily limit, or your free exports come back tomorrow."
      : reason === "quality"
        ? "Your film is ready to export at 720p for free. Pro adds 1080p."
        : reason === "4k"
          ? "Your film is ready to export at 720p for free, or 1080p with Pro. Studio adds 4K."
          : "Planning and previewing are always free. Pick a plan when you want to export.";
  const body = (
    <div className={modal ? "" : "mx-auto max-w-4xl px-4 py-8 md:px-8"}>
      {!isLive() && (
        <p
          className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#2a2314] px-3 py-1 text-[11px] font-bold text-[#f0c36b]"
          data-testid="test-badge"
        >
          Test mode · nothing is charged · prices are not final
        </p>
      )}
      <h2 className="text-2xl font-black md:text-3xl">{headline}</h2>
      <p className="mt-2 max-w-xl text-sm text-[#b3b3b3]">{sub}</p>
      <div className={`mt-6 grid gap-4 ${show4k ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
        <div className={`rounded-xl bg-[#181818] p-5 ring-1 ${pro ? "ring-white/5" : "ring-white/20"}`}>
          <p className="text-xs font-bold uppercase tracking-wider text-[#b3b3b3]">Free</p>
          <p className="mt-2 text-3xl font-black">{money(0).replace(".00", "")}</p>
          <ul className="mt-4 space-y-2 text-sm text-[#d0d0d0]">
            <li className="flex gap-2">
              <Check />
              No watermark on the lines you write
            </li>
            <li className="flex gap-2">
              <Check />
              No credits to buy or run out of
            </li>
            <li className="flex gap-2">
              <Check />
              Commercial use is allowed
            </li>
            <li className="flex gap-2">
              <Check />
              Export up to 720p
            </li>
            <li className="flex gap-2">
              <Check />
              {BILLING.freeExportsPerDay} exports every day
            </li>
            <li className="flex gap-2">
              <Check />
              Plan, edit and preview without limits
            </li>
            <li className="flex gap-2">
              <Check />
              Your media stays on your computer
            </li>
          </ul>
          <p className="mt-4 text-xs text-[#8a8a8a]">
            {pro
              ? `Your current plan is ${planName}.`
              : left === 0
                ? "Your free exports come back tomorrow."
                : `${left} of ${BILLING.freeExportsPerDay} free exports left today.`}
          </p>
          {pro && (
            <button
              onClick={onEndPro}
              className="mt-3 w-full rounded-full bg-[#2a2a2a] py-2 text-xs font-bold hover:bg-[#333]"
            >
              Back to Free{!isLive() ? " (test)" : ""}
            </button>
          )}
        </div>
        <div className="rounded-xl bg-[#181818] p-5 ring-2 ring-[#1ed760]">
          <p className="text-xs font-bold uppercase tracking-wider text-[#1ed760]">Pro</p>
          <div
            className="mt-2 inline-flex rounded-full bg-[#2a2a2a] p-0.5 text-[11px] font-bold"
            role="group"
            aria-label="Billing period"
          >
            <button
              onClick={() => setYearly(false)}
              aria-pressed={!yearly}
              className={`rounded-full px-3 py-1 ${!yearly ? "bg-white text-black" : "text-[#b3b3b3]"}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setYearly(true)}
              aria-pressed={yearly}
              className={`rounded-full px-3 py-1 ${yearly ? "bg-white text-black" : "text-[#b3b3b3]"}`}
            >
              Yearly
            </button>
          </div>
          {yearly ? (
            <>
              <p className="mt-2 text-3xl font-black">
                {money(BILLING.proYearly)}
                <span className="text-sm font-bold text-[#b3b3b3]"> / year</span>
              </p>
              <p className="mt-1 text-xs text-[#1ed760]" data-testid="yearly-note">
                That is {yearlyPerMonth()} a month. You save {yearlySavings()} ({yearlySavingsPct()}%) compared with
                paying monthly.
              </p>
            </>
          ) : (
            <p className="mt-2 text-3xl font-black">
              {price()}
              <span className="text-sm font-bold text-[#b3b3b3]"> / month</span>
            </p>
          )}
          <ul className="mt-4 space-y-2 text-sm text-[#d0d0d0]">
            <li className="flex gap-2">
              <Check />
              Everything in Free, plus:
            </li>
            <li className="flex gap-2">
              <Check />
              Export in 1080p full HD
            </li>
            <li className="flex gap-2">
              <Check />
              No daily export limit
            </li>
          </ul>
          {pro ? (
            <p className="mt-4 rounded-full bg-[#1db954]/15 py-2 text-center text-xs font-black text-[#1ed760]">
              {studio ? "Included in Studio" : "You are on Pro"}
              {ent.testPro ? " (test)" : ""}
            </p>
          ) : (
            <button
              onClick={onStartPro}
              className="mt-4 w-full rounded-full bg-[#1db954] py-2.5 text-sm font-black text-black transition hover:scale-[1.02] hover:bg-[#1ed760]"
            >
              {isLive() ? "Continue to checkout" : "Try Pro (test, no card)"}
            </button>
          )}
          <p className="mt-3 text-[11px] text-[#8a8a8a]">
            {isLive()
              ? "You pay on a secure Stripe page. Cancel any time."
              : "In test mode no card is asked for and nothing is charged."}
          </p>
        </div>
        {show4k && (
          <div className="rounded-xl bg-[#181818] p-5 ring-1 ring-white/20" data-testid="studio-card">
            <p className="text-xs font-bold uppercase tracking-wider text-[#b3b3b3]">Studio</p>
            <p className="mt-2 text-3xl font-black">
              {studioPrice()}
              <span className="text-sm font-bold text-[#b3b3b3]"> / month</span>
            </p>
            <p className="mt-1 text-xs text-[#8a8a8a]">Placeholder price, not final.</p>
            <ul className="mt-4 space-y-2 text-sm text-[#d0d0d0]">
              <li className="flex gap-2">
                <Check />
                Everything in Pro, plus:
              </li>
              <li className="flex gap-2">
                <Check />
                Export in 4K (3840 x 2160)
              </li>
            </ul>
            <p className="mt-3 text-[11px] text-[#8a8a8a]">
              4K needs a recent desktop browser and a fast computer. It has been tested in desktop Chrome only. Files
              are much larger.
            </p>
            {studio ? (
              <p className="mt-4 rounded-full bg-[#1db954]/15 py-2 text-center text-xs font-black text-[#1ed760]">
                You are on Studio{ent.testPro ? " (test)" : ""}
              </p>
            ) : (
              <button
                onClick={onStartStudio}
                className="mt-4 w-full rounded-full bg-[#2a2a2a] py-2.5 text-sm font-black transition hover:bg-[#333]"
              >
                {isLive() ? "Continue to checkout" : "Try Studio (test, no card)"}
              </button>
            )}
          </div>
        )}
      </div>
      {modal && onClose && (
        <button
          onClick={onClose}
          className="mt-5 w-full rounded-full py-2 text-xs font-bold text-[#b3b3b3] hover:text-white"
        >
          {reason === "credits" ? "Not now" : reason === "4k" ? "Keep my current size" : "Keep 720p for now"}
        </button>
      )}
    </div>
  );
  if (!modal) return body;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4"
      onClick={onClose}
      role="dialog"
      aria-label={reason === "4k" ? "Upgrade to Studio" : "Upgrade to Pro"}
    >
      <div
        className="w-full max-w-3xl rounded-2xl bg-[#121212] p-5 shadow-2xl ring-1 ring-white/10 md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {body}
      </div>
    </div>
  );
}
