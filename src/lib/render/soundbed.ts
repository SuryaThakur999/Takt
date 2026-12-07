// A soft sound bed made by Takt on the device: a slow chord pad plus a quiet whoosh and thump at every cut.
// No samples, no downloads, nothing licensed. It fades in, drops under the end card and fades out.
const NOTES_MAJOR = [130.81, 196.0, 246.94, 329.63]; // C3 G3 B3 E4 (Cmaj7)
const NOTES_MINOR = [110.0, 164.81, 196.0, 261.63]; // A2 E3 G3 C4 (Am7)

import type { SoundEvent } from "./soundevents";
export const BED_LEVEL = 1.5;
export async function synthBed(
  cuts: number[],
  total: number,
  endCardStart: number,
  minor: boolean,
  events?: SoundEvent[],
  duckDb = -5,
): Promise<AudioBuffer> {
  const sr = 48000;
  const ac = new OfflineAudioContext(2, Math.max(1, Math.ceil(sr * total)), sr);
  const master = ac.createGain();
  const fadeEnd = Math.max(total - 1.2, 0.5);
  master.gain.setValueAtTime(0, 0);
  master.gain.linearRampToValueAtTime(1, Math.min(0.9, total / 3));
  const endAt = Math.min(Math.max(endCardStart, 0.5), fadeEnd);
  master.gain.setValueAtTime(1, endAt);
  const duck = Math.pow(10, duckDb / 20);
  master.gain.linearRampToValueAtTime(duck, Math.min(endAt + 0.6, fadeEnd));
  master.gain.setValueAtTime(duck, fadeEnd);
  master.gain.linearRampToValueAtTime(0, total);
  const lvl = ac.createGain();
  lvl.gain.value = BED_LEVEL;
  lvl.connect(ac.destination);
  master.connect(lvl);
  // pad
  const lp = ac.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1100;
  lp.Q.value = 0.4;
  lp.connect(master);
  (minor ? NOTES_MINOR : NOTES_MAJOR).forEach((f, i) => {
    [-4, 4].forEach((det, j) => {
      const o = ac.createOscillator();
      o.type = i % 2 ? "triangle" : "sine";
      o.frequency.value = f;
      o.detune.value = det;
      const g = ac.createGain();
      g.gain.value = 0.045;
      const lfo = ac.createOscillator();
      lfo.frequency.value = 0.12 + i * 0.03 + j * 0.02;
      const lg = ac.createGain();
      lg.gain.value = 0.02;
      lfo.connect(lg);
      lg.connect(g.gain);
      lfo.start();
      const pan = ac.createStereoPanner();
      pan.pan.value = (j ? 1 : -1) * (0.15 + i * 0.1);
      o.connect(g);
      g.connect(pan);
      pan.connect(lp);
      o.start();
    });
  });
  // noise buffer for whooshes
  const nb = ac.createBuffer(1, sr, sr);
  const d = nb.getChannelData(0);
  let seed = 12345;
  for (let i = 0; i < d.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    d[i] = (seed / 4294967296) * 2 - 1;
  }
  const evs: SoundEvent[] = events ?? cuts.map((t) => ({ t, kind: "whoosh" as const, gain: 1 }));
  evs
    .filter((e) => e.t > 0.2 && e.t < total - 0.3)
    .forEach((e) => {
      const c = e.t,
        k = e.gain;
      const noise = (len: number, f0: number, f1: number, peak: number, up: boolean) => {
        const n = ac.createBufferSource();
        n.buffer = nb;
        n.loop = true;
        const bp = ac.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.value = 0.9;
        bp.frequency.setValueAtTime(up ? f0 : f1, c - len);
        bp.frequency.exponentialRampToValueAtTime(up ? f1 : f0, c);
        const g = ac.createGain();
        g.gain.setValueAtTime(0, c - len);
        g.gain.linearRampToValueAtTime(peak * k, c - 0.02);
        g.gain.linearRampToValueAtTime(0, c + 0.12);
        n.connect(bp);
        bp.connect(g);
        g.connect(master);
        n.start(c - len);
        n.stop(c + 0.15);
      };
      const thump = (f0: number, f1: number, peak: number, dur: number) => {
        const t = ac.createOscillator();
        t.type = "sine";
        t.frequency.setValueAtTime(f0, c);
        t.frequency.exponentialRampToValueAtTime(f1, c + dur * 0.7);
        const tg = ac.createGain();
        tg.gain.setValueAtTime(0, c);
        tg.gain.linearRampToValueAtTime(peak * k, c + 0.01);
        tg.gain.exponentialRampToValueAtTime(0.001, c + dur);
        t.connect(tg);
        tg.connect(master);
        t.start(c);
        t.stop(c + dur + 0.02);
      };
      if (e.kind === "whoosh") {
        noise(0.3, 400, 3200, 0.05, true);
        thump(90, 48, 0.12, 0.28);
      } else if (e.kind === "hit") {
        thump(120, 40, 0.2, 0.22);
        noise(0.04, 800, 2400, 0.03, true);
      } else if (e.kind === "riser") {
        noise(0.45, 300, 4200, 0.045, true);
      } else {
        thump(1800, 1200, 0.03, 0.05);
      }
    });
  return ac.startRendering();
}
