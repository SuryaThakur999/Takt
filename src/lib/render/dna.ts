// cubic-bezier solver -> easing function (accurate, matches the spec's CSS values)
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1,
    bx = 3 * (x2 - x1) - cx,
    ax = 1 - cx - bx;
  const cy = 3 * y1,
    by = 3 * (y2 - y1) - cy,
    ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number): number => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-6) return sampleY(t);
      const d = sampleDX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0,
      hi = 1;
    t = x;
    while (lo < hi) {
      const v = sampleX(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
      if (hi - lo < 1e-6) break;
    }
    return sampleY(t);
  };
}

export const EASE = {
  slam: cubicBezier(0.16, 1, 0.3, 1), // keyword slam-in, ~400ms, no overshoot
  caption: cubicBezier(0.33, 1, 0.68, 1), // caption slide/fade, ~300ms; also end-card wipe ~400ms
  drift: cubicBezier(0.45, 0.05, 0.55, 0.95), // camera drift / held-take moves
  morph: cubicBezier(0.65, 0, 0.35, 1), // morph 10-20 frames
  linear: (t: number) => t, // luminance ramps
} as const;

// Spec section 2 (VERIFIED rhythm regimes). card_s from iphone-17e (0.584s median);
// montage shot ~0.9s; feature demo ~1.8s/cut (HomeView 105/187s); premium = held takes.
export const RHYTHM = {
  energetic: { wordCardBeat: 0.584, mediaShot: 0.9, captionHold: 1.6, endCard: 2.4 },
  premium: { wordCardBeat: 1.1, mediaShot: 5.0, captionHold: 3.0, endCard: 3.5 },
  minimal: { wordCardBeat: 0.9, mediaShot: 1.8, captionHold: 2.4, endCard: 3.0 },
} as const;

export const TYPE = {
  wordsPerBeatMax: 4,
  volleyWordsPerCard: 1, // fast volleys: one word per card (max two)
  keywordScale: 4, // 3-6x qualifier (R-TYP-01)
  weightKeyword: 800,
  weightQualifier: 500,
  family: 'Inter, system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif',
  typeOnFrames: 4, // type-on title: chars over ~4 frames (MacBook Neo f5105-5109, VERIFIED)
} as const;

export const CAPTION = {
  inDur: 0.3,
  outDur: 0.2,
  slidePx: 18, // 12-24px range at 1080p reference
  holdPerWord: 0.4,
  minHold: 1.5,
} as const;

// Spec section 4 transitions. Black beat: exactly 1 frame, hard edges, fast presets only.
export const TRANSITION = {
  morphFrames: 15, // 10-20 frames
  blurSwapDur: 0.24, // 0.12s blur-out + hard cut + 0.12s blur-in
  flashFrames: 1,
} as const;

// Spec section 6 (VERIFIED): one accent system per film, 2-3 accents, no hue cycling.
export const ACCENTS = [
  { name: "Studio Purple", value: "#8b7cf6" },
  { name: "Copper", value: "#d08a4e" },
  { name: "Teal", value: "#3ec6a7" },
  { name: "Signal Red", value: "#e6432d" },
  { name: "Electric Blue", value: "#3a7bfd" },
  { name: "Lime", value: "#a8e10c" },
] as const;

// Spec section 7 (VERIFIED): wipe-in wordmark, fine print, gentle pulse, holds to last frame.
export const ENDCARD = {
  wipeDur: 0.4,
  finePrintOpacity: 0.7,
  pulseAmount: 0.03,
  endSilenceS: 1.0,
} as const;

export const LUM_RAMP = { amount: 0.12, frames: 24 } as const;

// Spec section 1 (VERIFIED 12/12): Hook -> proof -> restatement -> quiet end card.
export const FILM_SKELETON = ["hook", "proof", "restatement", "endCard"] as const;

// Spec section 11 validation limits, enforced by the planner/compositor:
// - no hue cycling, ever
// - no dissolves by default (fades only on explicit user request)
// - no letter-by-letter-blur end-card entrance (downgraded claim)
// - black beats exactly 1 frame, hard edges, fast presets only
// - captions never straddle a cut (planner keeps captions inside scene spans)
// - end card holds to the last frame, no CTA animation

// ---- Completeness pass: remaining verified moves from both studies ----

// R-TR-04 morph spans: 10-20 frames standard; flagship centerpieces run 17-69
// (iphone-18-pro 69-frame chip-label morph S19 [781,850)).
export const MORPH = { frames: 15, centerpieceFrames: 30 } as const;

// R-TR-08 punch reframe: instant scale change, banked as a boundary (iphone-air f279/839/862).
export const PUNCH = { zoom: 1.25 } as const;

// R-COL-04 lighting as narrative (iphone-duo stand clock f5066-5144):
// bright -> dim -> red night mode -> restore, all inside one held shot.
export const DAYNIGHT = { dimTo: 0.5, night: "#7a1512", nightAlpha: 0.45 } as const;

// R-TR-06 second species: multi-frame fade resume = dissolve, NOT a cut.
// Home Story allows at most one, placed before the restatement (HomeView f4353, 8-12 frames).
export const FADE_BLACK = { frames: 10 } as const;

// R-SIG-01: the 9:41 signature pairs with 'Wed Apr 1' where lock screens appear;
// CE-06: narrative lifestyle films carry story-time clocks instead (HomeView 7:03 -> 7:30).
export const LOCK_CLOCK = { time: "9:41", date: "Wed Apr 1" } as const;
export const STORY_CLOCK_START_MIN = 7 * 60 + 3; // 03

// iphone-air end card: gentle brightness pulse ~8% (T9 recipe, GSAP 8% over 2s).
export const PULSE_AIR = 0.08;

// Content-bridge device frame: the post-state of R-UI-04 (same content, matched position).
export const DEVICE_FRAME = { scale: 0.62, bezel: 0.02 } as const;
