// Deterministic sound-event layer. Events are placed by fixed rules:
// - whoosh: the transition sound (83% of whooshes sit in shots with a cut)
// - hit: text pops and spec slams (short, low band)
// - riser: pre-cut build-up into the end card
// - about half of the cuts carry an accent; accenting every cut is not the Apple pattern
// Per-event levels are unknown in the corpus, so gains below are Takt's own quiet defaults, not measured.
import type { EditPlan } from "../types";
export type SoundEvent = { t: number; kind: "hit" | "whoosh" | "riser" | "tick"; gain: number };
export const ENDING_DUCK_DB = -7;
export function planSoundEvents(plan: EditPlan): SoundEvent[] {
  if (plan.soundEvents && plan.soundEvents.length) return plan.soundEvents; // measured events win when supplied
  const ev: SoundEvent[] = [];
  let acc = 0;
  plan.scenes.forEach((s, i) => {
    const start = acc;
    acc += s.duration;
    if (i === 0) return;
    const prev = plan.scenes[i - 1];
    const reveal = s.kind === "heroReveal" || (s.assetIds.length > 0 && !prev.assetIds.length);
    if (s.kind === "endCard") {
      ev.push({ t: Math.max(start - 0.45, 0.2), kind: "riser", gain: 0.5 });
      return;
    }
    if (!(reveal || i % 2 === 1)) return; // roughly half of the cuts
    const pop = s.kind === "wordCard" && (s.flags?.stack || s.flags?.qualifier || s.duration <= 1);
    ev.push({ t: start, kind: pop ? "hit" : "whoosh", gain: 1 });
  });
  return ev;
}
