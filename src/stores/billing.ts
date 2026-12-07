// Billing and plan limits. ONE SWITCH controls everything here: BILLING.mode.
// "test" (shipped): nothing is charged and no card is asked for. "Start Pro" flips a local
// switch in this browser so the paywall and the Pro features can be tried.
// "live":           "Start Pro" sends the user to BILLING.liveCheckoutUrl (a Stripe Payment Link
// the owner creates in his own Stripe account). If that URL is empty, the app
// stays in test mode, so a half-set switch can never charge or fake a charge.
// To go live: create the Stripe Payment Link, paste it into liveCheckoutUrl, set mode
// to "live", rebuild. Without a server, Takt cannot confirm a payment by itself: a webhook
// or a return page that marks the user as Pro needs a small backend (not built, no cost incurred).
// Prices: Pro EUR 5.99 a month or EUR 39.99 a year. Free: no watermark, no credits, 720p, 5 exports a day.
export const BILLING = {
  mode: "test" as "test" | "live",
  liveCheckoutUrl: "",
  currency: "EUR",
  proMonthly: 5.99, // decided by the owner from market research
  proYearly: 39.99, // decided by the owner from market research
  studioMonthly: 11.99, // PLACEHOLDER: not checked against competitors yet. Test mode only, nothing is charged.
  freeExportsPerDay: 5, // Free cap, resets every day (rendering is on the user's device, so it costs nothing to run)
};

export const isLive = () => BILLING.mode === "live" && BILLING.liveCheckoutUrl.startsWith("https://");

export interface Entitlement {
  tier: "free" | "pro" | "studio";
  day: string; // YYYY-MM-DD (local) of the export count
  used: number; // free exports used today
  testPro?: boolean; // Pro was switched on in test mode (no payment)
}
const KEY = "takt.plan.v1";
const dayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function loadEntitlement(): Entitlement {
  try {
    const e = JSON.parse(localStorage.getItem(KEY) ?? "null") as Entitlement | null;
    if (e && (e.tier === "free" || e.tier === "pro" || e.tier === "studio"))
      return e.day === dayKey() ? e : { ...e, day: dayKey(), used: 0 };
  } catch {
    /* storage unavailable */
  }
  return { tier: "free", day: dayKey(), used: 0 };
}
export function saveEntitlement(e: Entitlement) {
  try {
    localStorage.setItem(KEY, JSON.stringify(e));
  } catch {
    /* storage unavailable */
  }
}
export const creditsLeft = (e: Entitlement) =>
  e.tier !== "free" ? Infinity : Math.max(0, BILLING.freeExportsPerDay - e.used);
const sym = () => (BILLING.currency === "EUR" ? "€" : "$");
export const money = (n: number) => `${sym()}${n.toFixed(2)}`;
export const price = () => money(BILLING.proMonthly);
export const studioPrice = () => money(BILLING.studioMonthly);
export const yearlyPerMonth = () => money(BILLING.proYearly / 12);
export const yearlySavings = () => money(BILLING.proMonthly * 12 - BILLING.proYearly);
export const yearlySavingsPct = () => Math.round((1 - BILLING.proYearly / (BILLING.proMonthly * 12)) * 100);
