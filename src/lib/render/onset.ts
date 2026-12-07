// Onset-locked cutting (R-AUD-02 / P-07): cut-to-onset locking is a per-film
// creative choice, 0%..90%. Takt locks ~2/3 of scene boundaries in energetic
// regimes (17e-style) and 0% in held-take regimes. Onsets are detected locally
// from the user's own music bed with Web Audio: RMS-energy peaks, no service, $0.
import type { Scene } from "../types";

export const ONSET_LOCK_RATIO = 2 / 3;
const SNAP_WINDOW = 0.3; // seconds; a cut moves at most this far to meet a beat

export async function detectOnsets(url: string): Promise<number[]> {
  const raw = await (await fetch(url)).arrayBuffer();
  const ac = new OfflineAudioContext(1, 44100, 44100);
  const buf = await ac.decodeAudioData(raw);
  const data = buf.getChannelData(0);
  const sr = buf.sampleRate;
  const win = 1024;
  const hop = 512;
  const n = Math.floor((data.length - win) / hop);
  if (n <= 0) return [];
  const energy = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let e = 0;
    const off = i * hop;
    for (let j = 0; j < win; j++) e += data[off + j] * data[off + j];
    energy[i] = e / win;
  }
  // Local peaks well above a short moving average, at least 0.15s apart.
  const onsets: number[] = [];
  const avgWin = 43; // ~0.5s of context each side
  let lastT = -1;
  for (let i = 2; i < n - 2; i++) {
    if (energy[i] <= energy[i - 1] || energy[i] < energy[i + 1]) continue;
    let avg = 0;
    let cnt = 0;
    for (let j = Math.max(0, i - avgWin); j <= Math.min(n - 1, i + avgWin); j++) {
      avg += energy[j];
      cnt++;
    }
    avg /= cnt;
    if (avg <= 0 || energy[i] < avg * 1.6) continue;
    const t = (i * hop) / sr;
    if (t - lastT < 0.15) continue;
    lastT = t;
    onsets.push(t);
  }
  return onsets;
}

function nearestOnset(onsets: number[], t: number): number | null {
  let best: number | null = null;
  let bestD = SNAP_WINDOW;
  for (const o of onsets) {
    const d = Math.abs(o - t);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

// Snap a fraction (ONSET_LOCK_RATIO) of internal scene boundaries to the nearest
// detected onset. Durations telescope, so the total never moves. Returns null
// when nothing can lock (no onsets, or boundaries already on the grid).
export function snapScenesToOnsets(
  scenes: Scene[],
  onsets: number[],
): { scenes: Scene[]; locked: number; boundaries: number } | null {
  if (!onsets.length || scenes.length < 2) return null;
  const boundaries: number[] = [];
  let acc = 0;
  for (let i = 0; i < scenes.length - 1; i++) {
    acc += scenes[i].duration;
    boundaries.push(acc);
  }
  // Candidates: boundary index -> onset it would move to.
  const cand = boundaries
    .map((b, i) => ({ i, to: nearestOnset(onsets, b) }))
    .filter((c): c is { i: number; to: number } => c.to !== null && Math.abs(c.to - boundaries[c.i]) > 0.01)
    .sort((a, b) => Math.abs(a.to - boundaries[a.i]) - Math.abs(b.to - boundaries[b.i]));
  if (!cand.length) return null;
  const take = Math.max(1, Math.round(cand.length * ONSET_LOCK_RATIO));
  const deltas = new Map<number, number>();
  for (const c of cand.slice(0, take)) deltas.set(c.i, c.to - boundaries[c.i]);
  const out = scenes.map((s, i) => {
    const dIn = deltas.get(i) ?? 0; // boundary after this scene moves
    const dOut = deltas.get(i - 1) ?? 0; // boundary before this scene moved
    const dur = Math.max(0.4, Math.round((s.duration + dIn - dOut) * 1000) / 1000);
    return { ...s, duration: dur };
  });
  return { scenes: out, locked: deltas.size, boundaries: boundaries.length };
}
