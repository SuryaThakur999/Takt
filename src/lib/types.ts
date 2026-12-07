export type MediaKind = "video" | "image" | "audio";

export interface MediaAsset {
  id: string;
  name: string;
  kind: MediaKind;
  url: string; // object URL
  duration: number; // seconds (audio/video); images get a default hold
  width: number;
  height: number;
  size: number;
  placeholder?: boolean; // generated sample clip, not the user's footage
}

export type SceneKind =
  | "wordCard" // iphone-17e word-card montage: 2-4 words per beat, hard advances
  | "heroReveal" // held take, in-shot transformation, slow push
  | "buildTeardown" // sentence assembled word by word, reversed at the end
  | "captionFeature" // media shot with in-scene slide/fade captions
  | "lockCard" // device lock screen: signature or story clock (R-SIG-01, CE-06)
  | "endCard" // quiet wordmark + fine print
  | "motif"; // story-first: procedural motion graphic (anchor object in one of its states) + letter-fill type

// The 13 video types the two Apple studies support. Every regime traces to
// verified findings; see planner.ts REGIMES for the per-type citations.
export type RegimeId =
  | "hero-reveal" // film 1 Mac mini (T1): held take, morph chain, anchor match cut
  | "screen-bridge" // film 2 MacBook Air (T2): content handoffs +-20px, window peel
  | "build-teardown" // film 3 AirPods (T3): word build/teardown, typographic translation
  | "playful-reveal" // film 4 iPad Air (T4): rotated shots, escalation->display reveal
  | "word-volley" // film 5 iPhone 17e (T5): 0.584s cards, black beats, word-perform
  | "world-morph" // film 6 iPad mini (T6): match-morphs 10-20f, slow 3.2s shots
  | "spec-slam" // film 7 Mac Studio (T7): spec-stack builds, flash insert, code vignette
  | "teardown-bookend" // film 8 iPhone 18 Pro (T8): teardown/assembly, centerpiece morph, reprise
  | "levitation" // film 9 iPhone Air (T9): punch reframes, 8% pulse end card
  | "home-story" // film 10 HomeView (T10): captions, story clocks, one fade max
  | "one-take" // film 11 MacBook Neo (T11): continuous flow, blur swaps, dim-room beat
  | "posture-chain" // film 12 iPhone Duo (T12): posture swaps, day-night cycle, wipe card
  | "before-after";

export type TransitionKind =
  | "hardCut"
  | "blurSwap" // blur-masked 1-frame swap (R-TR-01)
  | "matchCut" // shape/position/motion match across the boundary (R-TR-03)
  | "blackBeat" // exactly 1 frame black, hard edges = cut species (R-TR-06)
  | "morphZoom" // push-into-screen content bridge (R-UI-04)
  | "morph" // 10-20 frame matched-state interpolation (R-TR-04); not a dissolve
  | "fadeBlack" // multi-frame fade resume = dissolve species (R-TR-06); Home Story only, max 1
  | "punchReframe"; // instant scale/crop change banked as a boundary (R-TR-08)

// Per-scene verified moves. Every flag names its finding.
export interface SceneFlags {
  anchor?: "rings" | "wave" | "cards"; // story-first anchor object, the same one in every scene of a film
  art?: number; // code-drawn art family 0-5 (depth cards, orbit, ribbons, tiles, sweep, blobs) for scenes without footage
  stage?: number; // 0 form, 1 change, 2 change again, 3 settle
  extraBeat?: boolean; // length-filling footage beat: nothing to say, so no words slot
  draft?: boolean; // line written by Takt from a fixed copy bank: a draft, not a fact about the business
  nameScene?: boolean; // the name lands: drawn as large as the end card
  slot?: boolean; // proof slot: stays open until the user types a real fact
  rotate180?: boolean; // rotated-shot presentation within 16:9 (R-TR-05)
  dayNight?: boolean; // lighting as narrative: bright->dim->night->restore (R-COL-04)
  flashAt?: number; // single-frame in-shot flash insert, seconds into scene (R-TR-07)
  flashColor?: string;
  pulse?: number; // end-card brightness pulse amount (iphone-air: 8% over ~2s)
  typeOn?: boolean; // title characters appear sequentially over ~4 frames (Neo f5105-5109)
  qualifier?: string; // qualify at the claim, inside the card (frame-grid findings p.3)
  clock?: "signature" | "story"; // 41/Wed Apr 1 vs diegetic story time (R-SIG-01, CE-06)
  clockTime?: string; // rendered story-time value
  tints?: string[]; // colorway set for blur-masked swaps (R-TR-01)
  tintAt?: number[]; // swap points inside a held take, seconds
  deviceFrame?: boolean; // same content inside a device frame (R-UI-04 post-state)
  wordPerform?: "stretch" | "pile" | "fill"; // the word performs its meaning
  cardTheme?: "dark" | "light"; // off-white card, black type (Duo/AirPods end cards)
  dim?: boolean; // dim-room contrast beat (Neo: the film's only hard cuts)
  gradientText?: boolean; // chromatic gradient keyword fill (AirPods Hello)
  swapToAt?: number; // in-shot physical/posture swap to assetIds[1] (R-TR-09)
  monospace?: boolean; // code/data content (Mac Studio vignettes)
  punch?: boolean; // this scene is the zoomed side of a punch reframe
  eraseGag?: boolean; // type-on title is wiped away again at the scene end (R-END-03, Neo gag)
  capPos?: "lower_left" | "center" | "right"; // caption placement variant axis
  popCaption?: boolean;
  nameLabel?: boolean; // the name card as a small plain label (film 7 R04: the reference name card is a label, not a stack)
  buildLines?: string[]; // explicit stack lines added one by one with no cut (film 7 R11: UP TO / 40 / CORE GPU is one continuous build)
  soloR06?: boolean; // the first WITH card (R06, 11 frames): same card, its own zoom and light tables
  soloFade?: boolean; // a lone-word card fades in in place at full size instead of the slide-up entrance (film 7 second WITH, 0.4 s)
  stack?: boolean; // heavy condensed stacked type, each line fitted edge to edge, grey-to-white vertical light, hard line cuts (film 7 type)
  letterMs?: number[]; // measured per-character onset offsets in ms (DNA data); falls back to the linear reveal when absent
  yoki?: "type" | "number"; // ref-yoki scene: typed line with block cursor, or count-up number with chip fly-in
  uiOnBlack?: boolean; // isolated UI on black, border keyed to the film accent (R-UI-02)
  openSlot?: boolean; // no-footage [NEED] gap: renders plain dark with its [NEED] line, never a glowing field
}

export interface Scene {
  id: string;
  kind: SceneKind;
  assetIds: string[]; // media used in this scene (empty for pure type scenes)
  duration: number; // seconds
  words: string[]; // type content for word scenes / captions
  caption?: string;
  transitionIn: TransitionKind;
  accent: string; // scene accent color (stable grade + accent system)
  intent: string; // why this scene exists (shown in blueprint)
  flags?: SceneFlags;
  tech?: string; // the technical reason (finding codes), shown only under Advanced details
  vo?: string; // spoken line for this scene (script writer; brief facts only, gaps marked [NEED: ...])
}

export type Aspect = "16:9" | "9:16" | "1:1";

export interface Heard {
  brand: string | null;
  subject: string | null;
  tone: string[];
  duration: number | null;
  ending: string | null;
  features: string[];
  aspectHint: Aspect | null;
  styleWhy: string;
  style: PlanStyle;
  confidence: "high" | "low";
  line: string; // the one-line readback: "flower shop, warm, 30s, ends with opening hours"
}

export type PlanStyle = "energetic" | "premium" | "minimal";

export interface StoryInput {
  name: string;
  what?: string; // the user's own words: what the business is
  feel?: "calm" | "bold" | "playful" | "";
  line?: string; // a line the user wants said, used as typed
  ending?: string; // closing line (website, hours, offer), used as typed
  anchor?: "rings" | "wave" | "cards";
  type?: "cafe" | "software" | "stay" | "other"; // picked by the user from a list, never guessed from the name
  lang?: "auto" | "en" | "de"; // draft-line language: auto picks German when the text looks German
  resolvedLang?: "en" | "de";
  seed?: number; // Rewrite lines bumps it
  label?: boolean; // show "Draft by Takt" on lines the user has not edited (default on)
}

export interface EditPlan {
  story?: StoryInput; // set when the film was made from a name (story-first)
  id: string;
  brief: string;
  style: PlanStyle;
  regime?: RegimeId;
  scenes: Scene[];
  totalDuration: number;
  createdAt: number;
  rationale: string[]; // plain-language reasons shown on the plan screen
  advanced?: string[]; // technical notes (finding codes), behind the Advanced details toggle
  name?: string; // project name derived from the brief (brand first)
  brandColor?: string; // brand color applied to every scene accent
  facts?: string; // facts the user approved, one per line
  userName?: string; // a name the user typed in the name field: it survives Re-plan
  aspect?: Aspect;
  heard?: Heard;
  recipe?: { id: string; rhythm: number; entrance: string }; // Apple-film study recipe applied, with its variant axes
  soundEvents?: { t: number; kind: "hit" | "whoosh" | "riser" | "tick"; gain: number }[]; // measured sound events (DNA data); the synth bed is the fallback when absent
  soundDuckDb?: number;
  soundBed?: boolean; // soft bed made by Takt when no music file is added; on unless switched off
  madeWith?: boolean; // end-card credit "Made with Takt"; default off, user can switch on
  onsetLock?: { assetId: string; locked: number; boundaries: number }; // R-AUD-02: cuts snapped to the bed
}

export interface Template {
  id: string;
  name: string;
  style: PlanStyle;
  regime?: RegimeId;
  scenes: Scene[]; // assetIds stripped to roles on save
  builtIn?: boolean;
  createdAt: number;
}

export interface Project {
  id: string;
  name: string;
  assetMeta: { id: string; name: string; kind: MediaKind; duration: number }[];
  plan: EditPlan | null;
  updatedAt: number;
}

// the length shown in the app is the length of the exported file. Open [NEED] slots are shown in the editor but not exported, so they do not count.
export function filmLabel(plan: EditPlan): string {
  const kept = plan.scenes.filter((s) => !s.flags?.openSlot),
    open = plan.scenes.length - kept.length;
  const secs = Math.round(kept.reduce((a, s) => a + s.duration, 0) * 10) / 10;
  return `${kept.length} scenes · ${secs}s${open ? ` (+${open} open slot${open > 1 ? "s" : ""}, not in the file)` : ""}`;
}
