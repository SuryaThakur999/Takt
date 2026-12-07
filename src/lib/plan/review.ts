import type { EditPlan } from "../types";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function parseFacts(text: string): string[] {
  return text
    .split(/\n+/)
    .map((l) => l.trim().replace(/^[-*•]\s*/, ""))
    .filter(Boolean);
}

// Fill open proof-point gaps in the spoken lines with the facts the user supplied, one fact each, in order.
export function applyFacts(plan: EditPlan, facts: string[]): EditPlan {
  let k = 0;
  const scenes = plan.scenes.map((s) => {
    if (!s.vo || k >= facts.length) return s;
    const re = /\[NEED: (?:a real proof point|one short line)[^\]]*\]/;
    if (!re.test(s.vo)) return s;
    const f = facts[k++].replace(/[.]+$/, "");
    return { ...s, vo: s.vo.replace(re, f + ".") };
  });
  return { ...plan, scenes, facts: facts.join("\n") };
}

// One standalone page a client or boss can open to approve the film's wording. No Takt needed to read it.
export function approvalHtml(plan: EditPlan): string {
  const facts = parseFacts(plan.facts ?? "");
  const rows = plan.scenes
    .map((s, i) => {
      const onScreen = [...s.words, s.caption ?? ""].join(" ").replace(/\s+/g, " ").trim();
      const open = /\[[^\]]*\]/.test(onScreen + " " + (s.vo ?? "")) || /your name here/i.test(onScreen);
      return `<tr><td>${i + 1}</td><td>${esc(onScreen) || "<i>Picture only</i>"}</td><td>${esc(s.vo ?? "")}</td><td>${s.duration.toFixed(1)} s</td><td>${open ? '<b style="color:#b45309">Still open</b>' : "Ready"}</td></tr>`;
    })
    .join("");
  const sourced = facts.length
    ? `<h2>Facts supplied by the author</h2><ol>${facts.map((f) => `<li>${esc(f)}</li>`).join("")}</ol><p class="n">Every number or claim above this line comes from this list. Nothing else was added.</p>`
    : `<p class="n">No fact list was supplied. Takt wrote no numbers or claims by itself.</p>`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Approval: ${esc(plan.name ?? "Your film")}</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:860px;margin:32px auto;padding:0 16px;color:#111}h1{margin:0}table{border-collapse:collapse;width:100%;margin:16px 0}td,th{border:1px solid #ddd;padding:8px;text-align:left;vertical-align:top}th{background:#f4f4f4}.n{color:#555;font-size:13px}</style>
<h1>${esc(plan.name ?? "Your film")}</h1><p class="n">Wording for approval. ${plan.scenes.length} parts, about ${plan.totalDuration.toFixed(0)} seconds. Reply with changes by part number.</p>
<table><tr><th>#</th><th>On screen</th><th>Words to say</th><th>Time</th><th>Status</th></tr>${rows}</table>${sourced}
<p class="n">Made with Takt. Created on the author's computer, nothing was uploaded.</p></html>`;
}
