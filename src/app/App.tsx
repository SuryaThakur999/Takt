import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Sidebar, { type View } from "../components/Sidebar";
import TopBar from "../components/TopBar";
import Home from "../features/home/Home";
import TemplatesView from "../features/projects/TemplatesView";
import Editor from "../features/editor/Editor";
import BottomBar from "../features/editor/BottomBar";
import ProjectsView from "../features/projects/ProjectsView";
import type { Aspect, EditPlan, MediaAsset, Project } from "../lib/types";
import { loadKit } from "../stores/kit";
import { personalize } from "../lib/plan/personalize";
import { storyPlan, ANCHORS, TXT } from "../lib/plan/story";
import type { StoryInput } from "../lib/types";
import { briefTitle, planEdit, REGIME_CYCLE, REGIMES, understand } from "../lib/plan/planner";
import {
  builtInTemplates,
  loadFlags,
  loadProfile,
  loadProjects,
  loadTemplates,
  saveProfile,
  saveProjects,
  setFlag,
  type Profile,
} from "../stores/store";
import AccountPanel from "../features/billing/AccountPanel";
import PricingView from "../features/billing/PricingView";
import { BILLING, creditsLeft, isLive, loadEntitlement, saveEntitlement, type Entitlement } from "../stores/billing";
import Toasts, { type Toast } from "../components/Toasts";
import CoachMarks, { type CoachStep } from "../features/home/CoachMarks";
import { downloadBlob, exportPlan, exportSupport, EXPORT_UNSUPPORTED_NOTE } from "../lib/render/exporter";
import { exportSize, fileSafeName } from "../lib/render/media";
import { zipFiles } from "../lib/render/zip";
import type { SeekRequest } from "../features/editor/Preview";

const uid = () => Math.random().toString(36).slice(2, 10);

export default function App() {
  const [view, setView] = useState<View>("home");
  const [projects, setProjects] = useState<Project[]>(loadProjects());
  const [currentId, setCurrentId] = useState<string | null>(null);
  useEffect(() => {
    setUndoPlan(null);
  }, [currentId]);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [plan, setPlan] = useState<EditPlan | null>(null);
  const [undoPlan, setUndoPlan] = useState<EditPlan | null>(null);
  const [brief, setBrief] = useState("");
  const [playing, setPlaying] = useState(false);
  const loop = false;
  const [askKind, setAskKind] = useState(false);
  const [exportDone, setExportDone] = useState<string | null>(null);
  const [exportOk, setExportOk] = useState<boolean | null>(null);
  const [k4Ok, setK4Ok] = useState(false);
  useEffect(() => {
    exportSupport().then((r) => {
      setExportOk(r.ok);
      setK4Ok(r.k4);
    });
  }, []);
  const [playhead, setPlayhead] = useState(0);
  const [seekReq, setSeekReq] = useState<SeekRequest | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportRes, setExportRes] = useState<"720" | "1080" | "2160">("720");
  const [exportFps, setExportFps] = useState<24 | 30>(30);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const mediaRef = useRef(new Map<string, HTMLImageElement | HTMLVideoElement>());
  const coachShown = useRef(false);
  const [profile, setProfile] = useState<Profile | null>(loadProfile());
  const [accountOpen, setAccountOpen] = useState(false);
  const [ent, setEnt] = useState<Entitlement>(() => loadEntitlement());
  const [paywall, setPaywall] = useState<null | "quality" | "credits" | "4k">(null);
  const wantRes = useRef<"720" | "1080" | "2160" | null>(null); // the quality the user asked for when the paywall opened
  const startPro = () => {
    if (isLive()) {
      window.location.href = BILLING.liveCheckoutUrl;
      return;
    }
    const e: Entitlement = { ...ent, tier: "pro", testPro: true };
    saveEntitlement(e);
    setEnt(e);
    setPaywall(null);
    if (wantRes.current === "1080") setExportRes("1080");
    wantRes.current = null;
    toast("Pro is on (test mode, nothing charged)");
  };
  const startStudio = () => {
    if (isLive()) {
      window.location.href = BILLING.liveCheckoutUrl;
      return;
    }
    const e: Entitlement = { ...ent, tier: "studio", testPro: true };
    saveEntitlement(e);
    setEnt(e);
    setPaywall(null);
    if (wantRes.current) setExportRes(wantRes.current);
    wantRes.current = null;
    toast("Studio is on (test mode, nothing charged)");
  };
  const endPro = () => {
    const e: Entitlement = { ...ent, tier: "free", testPro: false };
    saveEntitlement(e);
    setEnt(e);
    setExportRes("720");
    toast("Back on Free");
  };
  const planLabel =
    ent.tier !== "free"
      ? `${ent.tier === "studio" ? "Studio" : "Pro"}${ent.testPro ? " (test)" : ""}`
      : `Free · ${creditsLeft(ent)} export${creditsLeft(ent) === 1 ? "" : "s"} left today`;
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [showCoach, setShowCoach] = useState(false);

  const toast = useCallback((text: string) => {
    const id = Math.random().toString(36).slice(2, 8);
    setToasts((ts) => [...ts.slice(-2), { id, text }]);
    setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), 3200);
  }, []);

  const onSaveProfile = useCallback(
    (prof: Profile | null) => {
      setProfile(prof);
      saveProfile(prof);
      if (prof) toast(`Welcome, ${prof.name}`);
    },
    [toast],
  );

  // Release decoders and object URLs before dropping a media set (leak fix).
  const releaseMedia = useCallback((list: MediaAsset[]) => {
    for (const el of mediaRef.current.values()) {
      if (el instanceof HTMLVideoElement) {
        try {
          el.pause();
          el.removeAttribute("src");
          el.load();
        } catch {
          /* element already released */
        }
      }
    }
    mediaRef.current = new Map();
    for (const a of list) URL.revokeObjectURL(a.url);
  }, []);

  const storedName = projects.find((pr) => pr.id === currentId)?.name;
  const projectName =
    plan?.name ?? (brief ? briefTitle(brief) || storedName || "Untitled project" : storedName || "Untitled project");
  const persist = useCallback((next: Project[]) => {
    setProjects(next);
    saveProjects(next);
  }, []);

  const untitledFilm = () =>
    `Untitled film ${new Date().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
  const persistCurrent = useCallback(
    (name: string, p: EditPlan | null, assetList: MediaAsset[]) => {
      if (!currentId) return;
      const next = projects.map((pr) =>
        pr.id === currentId
          ? {
              ...pr,
              name:
                name === "Untitled project" && p ? (pr.name !== "Untitled project" ? pr.name : untitledFilm()) : name,
              plan: p,
              assetMeta: assetList.map((a) => ({ id: a.id, name: a.name, kind: a.kind, duration: a.duration })),
              updatedAt: Date.now(),
            }
          : pr,
      );
      persist(next);
    },
    [currentId, projects, persist],
  );

  const newProject = useCallback(
    (briefText?: string): string => {
      releaseMedia(assets);
      const id = uid();
      const name = briefText ? briefTitle(briefText) || "Untitled project" : "Untitled project";
      const proj: Project = { id, name: name || "Untitled project", assetMeta: [], plan: null, updatedAt: Date.now() };
      const kept = projects.filter((x) => !(x.plan === null && x.name === "Untitled project" && !x.assetMeta?.length));
      persist([proj, ...kept]);
      setCurrentId(id);
      setAssets([]);
      setBrief(briefText ?? "");
      if (briefText && understand(briefText).confidence === "high") {
        const pl = personalize(planEdit(briefText, []), null, loadKit());
        setPlan(pl);
        persist([{ ...proj, name: pl.name || briefTitle(briefText) || untitledFilm(), plan: pl }, ...kept]);
        setAskKind(false);
      } else {
        setPlan(null);
        setAskKind(!!briefText);
      }
      setPlaying(false);
      setPlayhead(0);
      setView("editor");
      return id;
    },
    [projects, persist, assets, releaseMedia],
  );

  const newStory = useCallback(
    (input: StoryInput) => {
      releaseMedia(assets);
      const id = uid();
      const pl = storyPlan(input);
      const proj: Project = { id, name: pl.name || untitledFilm(), assetMeta: [], plan: pl, updatedAt: Date.now() };
      persist([
        proj,
        ...projects.filter((x) => !(x.plan === null && x.name === "Untitled project" && !x.assetMeta?.length)),
      ]);
      setCurrentId(id);
      setAssets([]);
      setBrief("");
      setPlan(pl);
      setAskKind(false);
      setPlaying(false);
      setPlayhead(0);
      setView("editor");
    },
    [projects, persist, assets, releaseMedia],
  );

  const useTemplate = useCallback(
    (templateId: string) => {
      const t = [...(builtInTemplates() as any[]), ...loadTemplates()].find((x) => x.id === templateId);
      if (!t) return;
      releaseMedia(assets);
      const id = uid();
      const pl: EditPlan = {
        id: uid(),
        brief: t.name,
        style: t.style,
        regime: t.regime,
        scenes: t.scenes.map((s: any) => ({ ...s, id: uid(), assetIds: [] })),
        totalDuration: t.scenes.reduce((a: number, s: any) => a + s.duration, 0),
        createdAt: Date.now(),
        rationale: [
          `Started from the "${t.name}" style. Add media, describe your film and press Re-plan to make it yours.`,
        ],
        advanced: [
          `${REGIMES[t.regime as keyof typeof REGIMES].name}: ${REGIMES[t.regime as keyof typeof REGIMES].cite}`,
          "Shared structure: a hook inside 5 seconds, claims shown on screen, a restatement, a quiet end card, and one accent color throughout.",
        ],
        name: t.name,
        aspect: "16:9" as const,
      };
      pl.totalDuration = Math.round(pl.totalDuration * 10) / 10;
      const proj: Project = { id, name: t.name, assetMeta: [], plan: pl, updatedAt: Date.now() };
      persist([proj, ...projects]);
      setCurrentId(id);
      setAssets([]);
      setBrief("");
      setPlan(pl);
      setPlaying(false);
      setPlayhead(0);
      setView("editor");
    },
    [projects, persist, assets, releaseMedia],
  );

  const openProject = useCallback(
    (id: string) => {
      const proj = projects.find((p) => p.id === id);
      if (!proj) return;
      releaseMedia(assets);
      setCurrentId(id);
      setAssets([]); // media is session-local; re-add files to re-link (metadata kept on the project)
      setPlan(proj.plan);
      setBrief(proj.plan?.brief ?? "");
      setPlaying(false);
      setPlayhead(0);
      setView("editor");
    },
    [projects, assets, releaseMedia],
  );

  const deleteProject = useCallback(
    (id: string) => {
      persist(projects.filter((p) => p.id !== id));
      if (currentId === id) setCurrentId(null);
    },
    [projects, persist, currentId],
  );

  const wrappedSetPlan = useCallback(
    (p: EditPlan | null) => {
      setPlan(p);
      persistCurrent(p?.name || (p?.brief ? briefTitle(p.brief) : "") || projectName, p, assets);
    },
    [assets, projectName, persistCurrent],
  );
  const wrappedSetAssets = useCallback(
    (a: MediaAsset[]) => {
      setAssets(a);
      persistCurrent(projectName, plan, a);
    },
    [projectName, plan, persistCurrent],
  );

  const onPlayhead = useCallback((t: number) => setPlayhead(t), []);

  // First-run guide: on first entry to the editor, once per browser.
  useEffect(() => {
    // The tour never opens by itself: a bubble over the first screen got in people's way. "Quick tour" starts it.
    if (view === "editor" && !coachShown.current && !loadFlags().onboarded) {
      coachShown.current = true;
      setFlag("onboarded");
    }
  }, [view]);

  const coachSteps: CoachStep[] = [
    {
      id: "media",
      target: '[data-coach="media"]',
      title: "Add your media",
      body: "Drop in videos, photos or music. No footage yet? Press Use placeholder clips.",
      done: assets.length > 0,
    },
    {
      id: "brief",
      target: '[data-coach="brief"]',
      title: "Describe your film",
      body: "Say who it is for, how it should feel and how it should end. Plain words are fine.",
      done: brief.trim().length > 0 || !!plan,
    },
    {
      id: "plan",
      target: '[data-coach="plan"]',
      title: "Plan it, watch it, export it",
      body: "Press Make my video. Takt lays out every part. Watch the preview, then export your MP4.",
      done: !!plan,
    },
  ];

  const onSeek = useCallback((t: number) => {
    if (!Number.isFinite(t)) return; // a bad scrub value must never blank the preview
    setPlayhead(t);
    setSeekReq({ t, n: Date.now() });
  }, []);

  // Shuffle: re-plan the same brief with the next video type (13 regime cycle).
  const onShuffleStyle = useCallback(() => {
    if (!plan) return;
    if (plan.story) {
      const nextAnchor = ANCHORS[(ANCHORS.indexOf(plan.story.anchor ?? "rings") + 1) % ANCHORS.length];
      setUndoPlan(plan);
      const np = storyPlan({ ...plan.story, anchor: nextAnchor });
      wrappedSetPlan({ ...np, id: plan.id });
      setPlayhead(0);
      setSeekReq({ t: 0, n: Date.now() });
      return;
    }
    const cur = plan.regime ?? "word-volley";
    const next = REGIME_CYCLE[(REGIME_CYCLE.indexOf(cur) + 1) % REGIME_CYCLE.length];
    setUndoPlan(plan);
    wrappedSetPlan(personalize(planEdit(plan.brief, assets, undefined, next), plan, loadKit()));
    setPlayhead(0);
    setSeekReq({ t: 0, n: Date.now() });
  }, [plan, assets, wrappedSetPlan]);

  useEffect(() => {
    setExportDone(null);
    setExportNotice(null);
  }, [view]);
  const [exportAsk, setExportAsk] = useState<string[] | null>(null);
  const [exportHard, setExportHard] = useState(false);
  useEffect(() => {
    if (paywall || exportAsk) setAccountOpen(false);
  }, [paywall, exportAsk]);
  const packRef = useRef(false);
  const doExport = useCallback(
    async (force = false, pack = false) => {
      if (!plan || exporting) return;
      if (exportOk === false) {
        toast(EXPORT_UNSUPPORTED_NOTE);
        return;
      }
      packRef.current = pack;
      if (!force) {
        const left: string[] = [];
        const hard: string[] = [];
        plan.scenes.forEach((sc, i) => {
          const txt = [...sc.words, sc.caption ?? ""].join(" ");
          const T = TXT[plan.story?.resolvedLang === "de" ? "de" : "en"];
          if (plan.story && /\[NEED/.test(sc.vo ?? "")) {
            const what = sc.flags?.slot ? T.gProof : sc.kind === "endCard" ? T.gEnd : T.gName;
            hard.push(`${T.scene} ${i + 1}: ${what}`);
          } else if (!plan.story && /\[NEED/.test(sc.vo ?? "")) {
            // Media flow: footage without text is fine, so this is a soft confirm only (never a hard block).
            left.push(
              `Scene ${i + 1}: words to say still has a placeholder. It is not in the film, but you may want to fill it in`,
            );
          } else if (sc.flags?.draft) left.push(`${T.scene} ${i + 1}: ${T.gDraft(txt.replace(/\s+/g, " ").trim())}`);
          else if (/\[[^\]]*\]/.test(txt) || /Your name here|Ihr Name hier|Your film starts here/i.test(txt))
            left.push(`Scene ${i + 1}: ${txt.replace(/\s+/g, " ").trim()}`);
          else if (sc.assetIds.some((id) => assets.find((a) => a.id === id)?.placeholder))
            left.push(`Scene ${i + 1}: a sample clip, not yours`);
        });
        if (hard.length) {
          setExportHard(true);
          setExportAsk([...hard, ...left]);
          return;
        }
        setExportHard(false);
        if (left.length) {
          setExportAsk(left);
          return;
        }
      }
      if (ent.tier === "free" && exportRes === "1080") {
        setPaywall("quality");
        return;
      }
      if (exportRes === "2160" && ent.tier !== "studio") {
        setPaywall("4k");
        return;
      }
      if (creditsLeft(ent) <= 0) {
        setPaywall("credits");
        return;
      }
      setPlaying(false); // the exporter owns the shared video elements now
      setExportError(null);
      setExportNotice(null);
      setExporting(true);
      setExportDone(null);
      setExportProgress(0);
      try {
        const clean = (t: string) =>
          t
            .replace(/\[[^\]]*\]/g, "")
            .replace(/\s{2,}/g, " ")
            .trim();
        const safePlan = {
          ...plan,
          scenes: plan.scenes.map((sc) => ({
            ...sc,
            words: sc.words.map(clean).filter(Boolean),
            caption: sc.caption ? clean(sc.caption) : sc.caption,
          })),
        };
        const state = {
          plan: safePlan,
          assets: new Map(assets.map((a) => [a.id, a])),
          media: mediaRef.current,
          mode: "export" as const,
        };
        const audioUrl = assets.find((a) => a.kind === "audio")?.url;
        const sizes: Aspect[] = pack ? ["16:9", "9:16", "1:1"] : [plan.aspect ?? "16:9"];
        const LABEL: Record<Aspect, string> = { "16:9": "wide", "9:16": "vertical", "1:1": "square" };
        const made: { name: string; blob: Blob }[] = [];
        for (let k = 0; k < sizes.length; k++) {
          const a = sizes[k];
          const stateK = { ...state, plan: { ...safePlan, aspect: a } };
          const blob = await exportPlan(stateK, {
            fps: exportFps,
            size: exportSize(a, exportRes),
            audioUrl,
            soundBed: plan.soundBed !== false,
            onProgress: (v: number) => setExportProgress((k + v) / sizes.length),
            onAudioSkipped: () =>
              setExportNotice("Your music could not be read, so the film was exported without sound"),
            onAudioCodec: (c) => {
              if (audioUrl && c === "opus")
                setExportNotice(
                  "Music is saved in a format that plays on Windows, Android and most phones. If the film will not play on an iPhone or Mac, tell us.",
                );
              if (!audioUrl && !c)
                setExportNotice("This browser cannot encode sound, so the film was exported without its sound bed");
              if (audioUrl && !c)
                setExportNotice("This browser cannot encode sound, so the film was exported without it");
            },
          });
          made.push({ name: `${fileSafeName(projectName)}-${LABEL[a]}.mp4`, blob });
        }
        const fileName = pack ? `${fileSafeName(projectName)}-all-sizes.zip` : `${fileSafeName(projectName)}.mp4`;
        downloadBlob(pack ? await zipFiles(made) : made[0].blob, fileName);
        setExportDone(fileName);
        if (ent.tier === "free") {
          const e = { ...ent, used: ent.used + 1 };
          saveEntitlement(e);
          setEnt(e);
        }
      } catch (e) {
        console.error("Export failed", e);
        setExportError("Export failed: " + (e as Error).message);
      } finally {
        setExporting(false);
        setExportProgress(0);
      }
    },
    [plan, assets, projectName, exporting, exportRes, exportFps, ent, exportOk, toast],
  );

  // Self-check harness hooks (dev builds only; never shipped in the production bundle).
  if (import.meta.env.DEV) {
    (window as any).__exportTest = async () => {
      if (!plan) return { ok: false, error: "no plan" };
      const started = performance.now();
      try {
        const state = {
          plan,
          assets: new Map(assets.map((a) => [a.id, a])),
          media: mediaRef.current,
          mode: "export" as const,
        };
        const audioUrl = assets.find((a) => a.kind === "audio")?.url;
        const blob = await exportPlan(state, {
          fps: 24,
          size: { w: 640, h: 360 },
          maxDuration: 3,
          audioUrl,
          soundBed: plan.soundBed !== false,
        });
        const buf = new Uint8Array(await blob.arrayBuffer());
        let bin = "";
        for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
        return { ok: true, bytes: blob.size, ms: Math.round(performance.now() - started), base64: btoa(bin) };
      } catch (e) {
        return { ok: false, error: (e as Error).message };
      }
    };
    (window as any).__exportFullTest = async (
      maxDuration?: number,
      w = 1920,
      h = 1080,
      fps = 30,
      format?: "mp4" | "webm",
    ) => {
      if (!plan) return { ok: false, error: "no plan" };
      const started = performance.now();
      try {
        const state = {
          plan,
          assets: new Map(assets.map((a) => [a.id, a])),
          media: mediaRef.current,
          mode: "export" as const,
        };
        const audioUrl = assets.find((a) => a.kind === "audio")?.url;
        const blob = await exportPlan(state, {
          fps,
          size: { w, h },
          audioUrl,
          maxDuration,
          soundBed: state.plan.soundBed !== false,
          format,
        });
        const buf = new Uint8Array(await blob.arrayBuffer());
        let bin = "";
        const CHUNK = 32768;
        for (let i = 0; i < buf.length; i += CHUNK) bin += String.fromCharCode(...buf.subarray(i, i + CHUNK));
        return {
          ok: true,
          bytes: blob.size,
          seconds: Math.min(plan.totalDuration, maxDuration ?? Infinity),
          ms: Math.round(performance.now() - started),
          base64: btoa(bin),
        };
      } catch (e) {
        return { ok: false, error: (e as Error).message };
      }
    };
  }

  const onSeek0 = useCallback(() => {
    setPlayhead(0);
    setSeekReq({ t: 0, n: Date.now() });
  }, []);

  const setAspect = useCallback(
    (a: Aspect) => {
      if (plan) wrappedSetPlan({ ...plan, aspect: a });
    },
    [plan, wrappedSetPlan],
  );

  // Quick tour: if it needs a fresh project to point at, that project is throwaway -
  // it is removed again when the tour ends unless the user actually used it.
  const tourTempId = useRef<string | null>(null);
  const onHelp = useCallback(() => {
    if (view !== "editor") {
      tourTempId.current = newProject();
    }
    coachShown.current = true;
    setTimeout(() => setShowCoach(true), 400);
  }, [view, newProject]);

  const onCoachDone = useCallback(() => {
    setShowCoach(false);
    setFlag("onboarded");
    const id = tourTempId.current;
    tourTempId.current = null;
    if (id) {
      const proj = projects.find((pr) => pr.id === id);
      if (proj && !proj.plan && proj.assetMeta.length === 0) {
        persist(projects.filter((pr) => pr.id !== id));
        if (currentId === id) setCurrentId(null);
        setView("home");
      }
    }
  }, [projects, persist, currentId]);

  const content = useMemo(() => {
    switch (view) {
      case "home":
        return (
          <Home
            projects={projects}
            onNewProject={newProject}
            onStory={newStory}
            onUseTemplate={useTemplate}
            openProject={openProject}
            profileName={profile?.name ?? null}
          />
        );
      case "pricing":
        return (
          <PricingView ent={ent} onStartPro={startPro} onStartStudio={startStudio} show4k={k4Ok} onEndPro={endPro} />
        );
      case "templates":
        return (
          <TemplatesView
            onUseTemplate={useTemplate}
            onUseRecipe={(rid: string) => {
              try {
                sessionStorage.setItem("takt.recipeIntent", rid);
              } catch {
                /* private mode */
              }
              newProject();
            }}
          />
        );
      case "projects":
        return <ProjectsView projects={projects} openProject={openProject} deleteProject={deleteProject} />;
      case "editor":
        return (
          <Editor
            key={currentId ?? "none"}
            initialBrief={brief}
            assets={assets}
            setAssets={wrappedSetAssets}
            plan={plan}
            undoPlan={undoPlan}
            setUndoPlan={setUndoPlan}
            setPlan={wrappedSetPlan}
            playing={playing}
            setPlaying={setPlaying}
            loop={loop}
            exporting={exporting}
            seekReq={seekReq}
            onPlayhead={onPlayhead}
            projectName={projectName}
            mediaRef={mediaRef}
            onToast={toast}
            askKind={askKind}
            onAskHandled={() => setAskKind(false)}
            onShuffle={onShuffleStyle}
            onSeek0={onSeek0}
          />
        );
    }
  }, [
    view,
    projects,
    assets,
    plan,
    brief,
    playing,
    loop,
    exporting,
    seekReq,
    newProject,
    useTemplate,
    openProject,
    deleteProject,
    wrappedSetAssets,
    wrappedSetPlan,
    onPlayhead,
    profile,
    toast,
    projectName,
    askKind,
    onShuffleStyle,
    onSeek0,
    ent,
  ]);

  return (
    <div className="flex h-full flex-col md:flex-row">
      <Sidebar view={view} setView={setView} projects={projects} openProject={openProject} onNew={() => newProject()} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <main className="relative min-h-0 flex-1 overflow-y-auto bg-[#121212]">
          <TopBar
            canBack={view !== "home"}
            onBack={() => setView("home")}
            profile={profile}
            onAccount={() => setAccountOpen(true)}
            onHelp={onHelp}
            onPlans={() => setView("pricing")}
            planLabel={planLabel}
          />
          <div className={view === "editor" || view === "pricing" ? "" : "-mt-14"}>{content}</div>
        </main>
        {exportDone && (
          <div
            className="flex items-center justify-between gap-3 border-t border-[#1db954]/30 bg-[#0e2a18] px-4 py-2 text-sm text-[#b8f5cd]"
            role="status"
          >
            <span>
              Your film is ready. Saved to Downloads as <b>{exportDone}</b>
              {exportNotice ? <span className="mt-1 block text-xs font-normal opacity-90">{exportNotice}</span> : null}
            </span>
            <button
              onClick={() => setExportDone(null)}
              className="text-xs font-bold text-[#b8f5cd] hover:text-white"
              aria-label="Dismiss"
            >
              Dismiss
            </button>
          </div>
        )}
        {exportOk === false && plan && view === "editor" && (
          <div className="border-t border-amber-300/30 bg-[#2a2208] px-4 py-2 text-xs text-amber-100" role="status">
            {EXPORT_UNSUPPORTED_NOTE}
          </div>
        )}
        {plan && view === "editor" && (
          <BottomBar
            plan={plan}
            title={projectName}
            playing={playing}
            playhead={playhead}
            onTogglePlay={() => setPlaying(!playing)}
            onSeek={onSeek}
            onExport={() => doExport(false)}
            onExportAll={() => doExport(false, true)}
            proLock={ent.tier === "free"}
            exporting={exporting}
            exportProgress={exportProgress}
            exportRes={exportRes}
            setExportRes={(r) => {
              if ((ent.tier === "free" && r !== "720") || (r === "2160" && ent.tier !== "studio")) wantRes.current = r;
              if (ent.tier === "free" && r !== "720") setPaywall(r === "2160" ? "4k" : "quality");
              else if (r === "2160" && ent.tier !== "studio") setPaywall("4k");
              else setExportRes(r);
            }}
            show4k={k4Ok}
            exportFps={exportFps}
            setExportFps={setExportFps}
            aspect={plan.aspect ?? "16:9"}
            setAspect={setAspect}
            exportError={exportError}
            exportNotice={exportDone ? null : exportNotice}
          />
        )}
      </div>
      <Toasts items={toasts} />
      {exportAsk && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-label="Unfinished text"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#181818] p-6 ring-1 ring-white/10">
            <h2 className="text-lg font-black">
              {(() => {
                const T = TXT[plan?.story?.resolvedLang === "de" ? "de" : "en"];
                return exportHard
                  ? T.gTitleHard
                  : plan?.story
                    ? T.gTitleSoft(exportAsk.length)
                    : `${exportAsk.length} spot${exportAsk.length === 1 ? "" : "s"} still unfinished`;
              })()}
            </h2>
            <p className="mt-2 text-sm text-[#b3b3b3]">
              {(() => {
                const T = TXT[plan?.story?.resolvedLang === "de" ? "de" : "en"];
                return exportHard ? T.gBodyHard : T.gBodySoft;
              })()}
            </p>
            <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto text-xs text-[#d0d0d0]">
              {exportAsk.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setExportAsk(null)}
                className="flex-1 rounded-full bg-[#1db954] py-2 text-sm font-black text-black"
              >
                {TXT[plan?.story?.resolvedLang === "de" ? "de" : "en"].back}
              </button>
              {!exportHard && (
                <button
                  onClick={() => {
                    setExportAsk(null);
                    void doExport(true, packRef.current);
                  }}
                  className="flex-1 rounded-full bg-[#2a2a2a] py-2 text-sm font-bold"
                >
                  {TXT[plan?.story?.resolvedLang === "de" ? "de" : "en"].anyway}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {paywall && (
        <PricingView
          modal
          ent={ent}
          reason={paywall}
          onStartPro={startPro}
          onStartStudio={startStudio}
          show4k={k4Ok}
          onEndPro={endPro}
          onClose={() => setPaywall(null)}
        />
      )}
      {accountOpen && <AccountPanel profile={profile} onSave={onSaveProfile} onClose={() => setAccountOpen(false)} />}
      {showCoach && view === "editor" && <CoachMarks steps={coachSteps} onDone={onCoachDone} />}
    </div>
  );
}
