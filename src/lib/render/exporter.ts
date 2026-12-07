import { synthBed } from "./soundbed";
import { ENDING_DUCK_DB, planSoundEvents } from "./soundevents";
import { Output, Mp4OutputFormat, WebMOutputFormat, BufferTarget, CanvasSource, AudioBufferSource } from "mediabunny";
import { drawFrame, ensureFonts, prepareFrame, type RenderState, type Size } from "./compositor";
import { ENDCARD } from "./dna";

// Local MP4 export: canvas frames -> WebCodecs (via mediabunny CanvasSource) -> MP4,
// music bed decoded and mixed locally via Web Audio. $0, fully in-browser.

export interface ExportOptions {
  fps?: number;
  size?: Size;
  format?: "mp4" | "webm"; // webm is the measurement/listening variant: it carries the Opus bed. mp4 stays the deliverable (never Opus-in-MP4).
  maxDuration?: number; // cap exported seconds (used by the self-check harness)
  soundBed?: boolean; // no music file: a soft bed made by Takt instead of silence
  audioUrl?: string; // music bed (first audio asset)
  onProgress?: (fraction: number) => void;
  onAudioSkipped?: () => void; // bed could not be decoded: the user must hear about it
  onAudioCodec?: (codec: "aac" | "opus" | null) => void; // opus = no QuickTime/Safari playback
}

async function buildBed(url: string, total: number, endCardStart: number): Promise<AudioBuffer | null> {
  try {
    const raw = await (await fetch(url)).arrayBuffer();
    const sr = 48000; // valid for both AAC and Opus, avoids resample mismatches
    const ac = new OfflineAudioContext(2, Math.max(1, Math.ceil(sr * total)), sr);
    const decoded = await ac.decodeAudioData(raw);
    const src = ac.createBufferSource();
    src.buffer = decoded;
    src.loop = decoded.duration < total;
    const gain = ac.createGain();
    const bodyLevel = 0.75;
    const TAIL = 0.8; // terminal silence after the fade completes
    const fadeFrom = Math.max(0, Math.min(endCardStart, total - ENDCARD.endSilenceS - TAIL));
    const fadeEnd = Math.min(fadeFrom + 1.5, total - TAIL);
    gain.gain.setValueAtTime(bodyLevel, 0);
    gain.gain.setValueAtTime(bodyLevel, fadeFrom);
    gain.gain.linearRampToValueAtTime(0, Math.max(fadeFrom + 0.2, fadeEnd));
    src.connect(gain).connect(ac.destination);
    src.start(0);
    src.stop(total);
    return await ac.startRendering();
  } catch {
    return null; // undecodable bed: caller notifies the user
  }
}

// Runtime check before any export: the browser needs WebCodecs video encoding with H.264.
// Audio is checked too, but a missing audio encoder only means a silent film, never a blocked export.
export const EXPORT_UNSUPPORTED_NOTE =
  "Editing works in this browser. Export needs a recent browser (a current Chrome, Edge or Safari). Open this page there to save your film.";
export async function exportSupport(): Promise<{ ok: boolean; audio: boolean; k4: boolean }> {
  try {
    const g = globalThis as any;
    if (typeof g.VideoEncoder === "undefined") return { ok: false, audio: false, k4: false };
    const v = await g.VideoEncoder.isConfigSupported({
      codec: "avc1.640028",
      width: 1280,
      height: 720,
      bitrate: 5_000_000,
      framerate: 30,
    });
    if (!v?.supported) return { ok: false, audio: false, k4: false };
    let k4 = false;
    try {
      k4 = !!(
        await g.VideoEncoder.isConfigSupported({
          codec: "avc1.640033",
          width: 3840,
          height: 2160,
          bitrate: 10_000_000,
          framerate: 30,
        })
      )?.supported;
    } catch {
      k4 = false;
    }
    let audio = false;
    if (typeof g.AudioEncoder !== "undefined") {
      try {
        audio = !!(
          await g.AudioEncoder.isConfigSupported({
            codec: "mp4a.40.2",
            sampleRate: 48000,
            numberOfChannels: 2,
            bitrate: 128000,
          })
        )?.supported;
      } catch {
        audio = false;
      }
    }
    return { ok: true, audio, k4 };
  } catch {
    return { ok: false, audio: false, k4: false };
  }
}

export async function exportPlan(state0: RenderState, opts: ExportOptions = {}): Promise<Blob> {
  // Open gap slots are editor markers: they never export into the film.
  const state: RenderState = state0.plan.scenes.some((s) => s.flags?.openSlot)
    ? { ...state0, plan: { ...state0.plan, scenes: state0.plan.scenes.filter((s) => !s.flags?.openSlot) } }
    : state0;
  const fps = opts.fps ?? 30;
  const size = opts.size ?? { w: 1920, h: 1080 };

  await ensureFonts(); // never export a frame of fallback-face type

  const canvas = document.createElement("canvas");
  canvas.width = size.w;
  canvas.height = size.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2D context");

  const total = Math.min(
    state.plan.scenes.reduce((a, s) => a + s.duration, 0),
    opts.maxDuration ?? Infinity,
  );
  const lastScene = state.plan.scenes[state.plan.scenes.length - 1];
  const endCardStart = lastScene?.kind === "endCard" ? total - lastScene.duration : total;

  const fmt = opts.format ?? "mp4";
  const output = new Output({
    format: fmt === "webm" ? new WebMOutputFormat() : new Mp4OutputFormat(),
    target: new BufferTarget(),
  });
  const source = new CanvasSource(canvas, {
    codec: fmt === "webm" ? "vp9" : "avc", // WebM cannot hold H.264; VP9 carries the measurement variant
    bitrate: 10_000_000,
  });
  output.addVideoTrack(source, { frameRate: fps });

  let audioSource: AudioBufferSource | null = null;
  let bed: AudioBuffer | null = null;
  let audioCodec: "aac" | "opus" | null = null;
  // No music: add a silent AAC track, because some platforms (YouTube, Facebook, WhatsApp uploaders) handle
  // a file with no audio stream badly. If the browser cannot make AAC, the film stays video-only.
  let silent = false,
    generated = false;
  if (!opts.audioUrl) {
    try {
      if (opts.soundBed) {
        let acc = 0;
        const cuts = state.plan.scenes.slice(0, -1).map((sc) => (acc += sc.duration));
        bed = await synthBed(
          cuts,
          total,
          endCardStart,
          state.plan.style === "energetic",
          planSoundEvents(state.plan),
          state.plan.soundDuckDb ?? ENDING_DUCK_DB,
        );
        generated = true;
      }
    } catch {
      bed = null;
    }
    if (!bed)
      try {
        bed = new AudioBuffer({
          length: Math.max(1, Math.ceil(48_000 * total)),
          sampleRate: 48_000,
          numberOfChannels: 2,
        });
        silent = true;
      } catch {
        bed = null;
      }
  }
  if (opts.audioUrl || silent || generated) {
    if (!silent && !generated) bed = await buildBed(opts.audioUrl!, total, endCardStart);
    if (!bed) {
      opts.onAudioSkipped?.();
    } else {
      // Codec fallback: some environments (e.g. codec-stripped Chromium) lack AAC.
      // Pre-flight with WebCodecs isConfigSupported so an unsupported codec never reaches the muxer.
      // Opus-in-MP4 does not play in QuickTime/Safari; the UI surfaces that when it happens.
      const aac = {
        codec: "aac" as const,
        config: { codec: "mp4a.40.2", sampleRate: 48_000, numberOfChannels: 2, bitrate: 128_000 },
      };
      const opus = {
        codec: "opus" as const,
        config: { codec: "opus", sampleRate: 48_000, numberOfChannels: 2, bitrate: 128_000 },
      };
      const all = fmt === "webm" ? [opus] : [aac, opus]; // WebM takes Opus; that is its one job here
      const candidates = fmt === "webm" ? all : silent || generated ? all.slice(0, 1) : all;
      for (const c of candidates) {
        try {
          const support = await AudioEncoder.isConfigSupported(c.config);
          if (support.supported) {
            audioSource = new AudioBufferSource({ codec: c.codec, bitrate: 128_000 });
            output.addAudioTrack(audioSource);
            audioCodec = c.codec;
            break;
          }
        } catch {
          /* try next codec */
        }
      }
      if (!audioCodec) console.warn("No supported audio encoder; exporting silent video.");
      if (!silent) opts.onAudioCodec?.(audioCodec);
    }
  }

  try {
    await output.start();

    if (audioSource && bed) {
      try {
        await audioSource.add(bed);
      } catch (e) {
        console.warn("Audio encode failed, exporting silent:", e);
        opts.onAudioSkipped?.();
      }
      audioSource.close();
    }

    const frames = Math.max(1, Math.round(total * fps));
    for (let f = 0; f < frames; f++) {
      const t = f / fps;
      await prepareFrame(state, t, fps); // exact seeks, awaited (stale frames = missing footage)
      drawFrame(ctx, state, t, size, fps);
      await source.add(t, 1 / fps); // await = encoder backpressure; un-awaited adds OOM the tab
      if (f % 15 === 0) {
        opts.onProgress?.(f / frames);
        await new Promise((r) => setTimeout(r, 0)); // keep the tab responsive
      }
    }
    source.close();
    await output.finalize();
  } catch (e) {
    // Never leak a half-muxed output: cancel releases encoder + buffer resources.
    try {
      source.close();
    } catch {
      /* already closed */
    }
    try {
      await (output as unknown as { cancel?: () => Promise<void> }).cancel?.();
    } catch {
      /* best effort */
    }
    throw e;
  }

  opts.onProgress?.(1);
  const target = output.target as BufferTarget;
  if (!target.buffer) throw new Error("Empty export");
  return new Blob([target.buffer], { type: fmt === "webm" ? "video/webm" : "video/mp4" });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
