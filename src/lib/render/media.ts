import type { Aspect, MediaAsset } from "../types";

const uid = () => Math.random().toString(36).slice(2, 10);

export const ASPECTS: { id: Aspect; label: string; hint: string }[] = [
  { id: "16:9", label: "16:9", hint: "Landscape: YouTube, websites, presentations" },
  { id: "9:16", label: "9:16", hint: "Vertical: TikTok, Reels, Shorts" },
  { id: "1:1", label: "1:1", hint: "Square: feed posts" },
];

export function exportSize(aspect: Aspect, res: "720" | "1080" | "2160"): { w: number; h: number } {
  const s = res === "2160" ? 2160 : res === "1080" ? 1080 : 720;
  const l = res === "2160" ? 3840 : res === "1080" ? 1920 : 1280;
  if (aspect === "9:16") return { w: s, h: l };
  if (aspect === "1:1") return { w: s, h: s };
  return { w: l, h: s };
}
export function previewSize(aspect: Aspect): { w: number; h: number } {
  return aspect === "9:16" ? { w: 540, h: 960 } : aspect === "1:1" ? { w: 720, h: 720 } : { w: 960, h: 540 };
}

export const RES_LABEL: Record<"720" | "1080" | "2160", string> = {
  "2160": "4K - largest file",
  "720": "720p - good for social",
  "1080": "1080p - sharper, bigger file",
};

export function fileSafeName(name: string): string {
  // ASCII-only file name: umlauts are transliterated (the film keeps them), so every browser saves a proper .mp4.
  const ascii = name
    .trim()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/Ä/g, "Ae")
    .replace(/Ö/g, "Oe")
    .replace(/Ü/g, "Ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const base = ascii.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return (base || "takt-film").slice(0, 60);
}

const SAMPLES: [string, string, string][] = [
  ["#1db954", "#0b3d1d", "Sample clip 1"],
  ["#3a7bfd", "#0d1f4d", "Sample clip 2"],
  ["#e6432d", "#4a120b", "Sample clip 3"],
];

// Three labelled sample clips, drawn locally. They stand in for footage until the
// user adds their own. Marked as placeholders so the plan can say so.
export async function makePlaceholderClips(): Promise<MediaAsset[]> {
  const out: MediaAsset[] = [];
  for (const [c1, c2, label] of SAMPLES) {
    const c = document.createElement("canvas");
    c.width = 1280;
    c.height = 720;
    const g = c.getContext("2d")!;
    const rgb = [1, 3, 5].map((k) => parseInt(c1.slice(k, k + 2), 16)).join(",");
    const base = g.createLinearGradient(0, 0, 1280, 720);
    base.addColorStop(0, c1);
    base.addColorStop(1, c2);
    g.fillStyle = base;
    g.fillRect(0, 0, 1280, 720);
    // Soft light blobs give the sample a lit, filmic look instead of a flat card.
    for (const [x, y, r, a] of [
      [980, 170, 420, 0.35],
      [260, 600, 380, 0.28],
      [640, 360, 300, 0.16],
    ] as const) {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, `rgba(255,255,255,${a})`);
      rg.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = rg;
      g.fillRect(0, 0, 1280, 720);
    }
    const vg = g.createRadialGradient(640, 360, 220, 640, 360, 760);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.45)");
    g.fillStyle = vg;
    g.fillRect(0, 0, 1280, 720);
    // One small tag so nobody exports a sample by mistake. Everything else stays clean.
    g.font = "700 26px Inter, system-ui, sans-serif";
    g.textAlign = "center";
    const tag = label.replace(" clip ", " ");
    const tw = g.measureText(tag).width + 36;
    g.fillStyle = "rgba(0,0,0,0.42)";
    g.beginPath();
    g.roundRect(640 - tw / 2, 640, tw, 44, 22);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.92)";
    g.fillText(tag, 640, 671);
    const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
    out.push({
      id: uid(),
      name: label,
      kind: "image",
      url: URL.createObjectURL(blob),
      duration: 3,
      width: 1280,
      height: 720,
      size: blob.size,
      placeholder: true,
    });
  }
  return out;
}
