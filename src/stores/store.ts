import type { Project, Template, PlanStyle, RegimeId } from "../lib/types";
import { planEdit, REGIMES } from "../lib/plan/planner";

const PROJECTS_KEY = "takt.projects.v1";
const TEMPLATES_KEY = "takt.templates.v1";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable; session continues without persistence */
  }
}

export function loadProjects(): Project[] {
  const all = read<Project[]>(PROJECTS_KEY, []);
  // Auto-clean junk: untouched "Untitled project" shells (no plan, no media, default name).
  const keep = all.filter((p) => p.plan || p.assetMeta.length > 0 || p.name !== "Untitled project");
  if (keep.length !== all.length) write(PROJECTS_KEY, keep);
  return keep;
}
export function saveProjects(projects: Project[]) {
  write(PROJECTS_KEY, projects);
}

export function loadTemplates(): Template[] {
  return read<Template[]>(TEMPLATES_KEY, []);
}
export function saveTemplates(t: Template[]) {
  write(TEMPLATES_KEY, t);
}

// Built-in DNA templates: the Apple film regimes as reusable styles.
// These are the retention loop's seed content (Kozy direction: templates first, never a blank screen).
export function builtInTemplates(): Template[] {
  return (Object.keys(REGIMES) as RegimeId[]).map((regime) => {
    const meta = REGIMES[regime];
    const plan = planEdit(meta.name, [], meta.style, regime, { templateName: meta.name });
    return {
      id: `builtin-${regime}`,
      name: meta.name,
      style: meta.style,
      regime,
      scenes: plan.scenes.map((sc) => ({ ...sc, assetIds: [] })),
      builtIn: true,
      createdAt: Date.now(),
      description: meta.blurb,
    } as Template & { description: string };
  });
}

export function saveAsTemplate(
  name: string,
  plan: { style: PlanStyle; regime?: RegimeId; scenes: Template["scenes"] },
): Template {
  const t: Template = {
    id: Math.random().toString(36).slice(2, 10),
    name,
    style: plan.style,
    regime: plan.regime,
    scenes: plan.scenes.map((s) => ({ ...s, assetIds: [] })),
    createdAt: Date.now(),
  };
  saveTemplates([t, ...loadTemplates()]);
  return t;
}

// ---- Local profiles + flags (free, in-browser accounts: no server, no password) ----
export interface Profile {
  name: string;
  color: string;
  createdAt: number;
}
const PROFILE_KEY = "takt.profile.v1";
const FLAGS_KEY = "takt.flags.v1";

export function loadProfile(): Profile | null {
  return read<Profile | null>(PROFILE_KEY, null);
}
export function saveProfile(p: Profile | null) {
  if (p) write(PROFILE_KEY, p);
  else {
    try {
      localStorage.removeItem(PROFILE_KEY);
    } catch {
      /* storage unavailable */
    }
  }
}
export function loadFlags(): Record<string, boolean> {
  return read<Record<string, boolean>>(FLAGS_KEY, {});
}
export function setFlag(key: string) {
  write(FLAGS_KEY, { ...loadFlags(), [key]: true });
}
