import Thumb from "./Thumb";
import type { Project } from "../lib/types";

export type View = "home" | "templates" | "projects" | "editor" | "pricing";

interface Props {
  view: View;
  setView: (v: View) => void;
  projects: Project[];
  openProject: (id: string) => void;
  onNew: () => void;
}

function NavItem({
  active,
  label,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center justify-center gap-4 rounded-md px-1 py-2 text-sm font-bold transition-colors duration-150 lg:justify-start lg:px-3 ${
        active ? "text-white" : "text-[#b3b3b3] hover:text-white"
      }`}
    >
      <span className="h-6 w-6">{icon}</span>
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}

const icons = {
  home: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.5 3.247a1 1 0 0 0-1 0L4 7.577V20h4.5v-6a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v6H20V7.577l-7.5-4.33zm-2-1.732a3 3 0 0 1 3 0l7.5 4.33a2 2 0 0 1 1 1.732V21a1 1 0 0 1-1 1h-6.5a1 1 0 0 1-1-1v-6h-3v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7.577a2 2 0 0 1 1-1.732l7.5-4.33z" />
    </svg>
  ),
  templates: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M3 3h8v8H3V3zm0 10h8v8H3v-8zm10-10h8v8h-8V3zm0 10h8v8h-8v-8z" opacity=".9" />
    </svg>
  ),
  library: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M3 22a1 1 0 0 1-1-1V3a1 1 0 0 1 2 0v18a1 1 0 0 1-1 1zM8 2a1 1 0 0 1 2 0v19a1 1 0 1 1-2 0V2zm7 0a1 1 0 0 0-1 1v18a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1h-6zm1 2h4v16h-4V4z" />
    </svg>
  ),
  plus: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M11 11V5h2v6h6v2h-6v6h-2v-6H5v-2h6z" />
    </svg>
  ),
};

function MobileNav({ view, setView, onNew }: { view: View; setView: (v: View) => void; onNew: () => void }) {
  const items: [View | "new", string, React.ReactNode][] = [
    ["home", "Home", icons.home],
    ["templates", "Styles", icons.templates],
    ["projects", "Projects", icons.library],
    ["new", "New", icons.plus],
  ];
  return (
    <nav
      className="flex shrink-0 items-center justify-between gap-1 bg-black px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden"
      aria-label="Main"
    >
      <svg viewBox="0 0 512 512" className="h-8 w-8 shrink-0" role="img" aria-label="Takt">
        <rect width="512" height="512" rx="112" fill="#1db954" />
        <path d="M120 128h272v84H298v188H214V212H120z" fill="#000" />
        <path d="M170 352L342 282" stroke="#1db954" strokeWidth="30" />
      </svg>
      {items.map(([id, label, icon]) => (
        <button
          key={id}
          onClick={() => (id === "new" ? onNew() : setView(id))}
          className={`flex flex-col items-center gap-0.5 rounded-md px-3 py-1 text-[11px] font-bold ${view === id ? "text-white" : "text-[#b3b3b3]"}`}
        >
          <span className="h-5 w-5">{icon}</span>
          {label}
        </button>
      ))}
    </nav>
  );
}

export default function Sidebar({ view, setView, projects, openProject, onNew }: Props) {
  return (
    <>
      <MobileNav view={view} setView={setView} onNew={onNew} />
      <aside className="hidden w-16 shrink-0 flex-col gap-2 bg-black p-2 md:flex lg:w-64">
        <div className="rounded-lg bg-[#121212] p-1 lg:p-3">
          <div className="mb-4 flex items-center justify-center gap-2 px-1 pt-1 lg:justify-start lg:px-3">
            <svg viewBox="0 0 512 512" className="h-8 w-8 shrink-0" role="img" aria-label="Takt">
              <rect width="512" height="512" rx="112" fill="#1db954" />
              <path d="M120 128h272v84H298v188H214V212H120z" fill="#000" />
              <path d="M170 352L342 282" stroke="#1db954" strokeWidth="30" />
            </svg>
            <span className="hidden text-lg font-black tracking-tight lg:inline">Takt</span>
          </div>
          <NavItem active={view === "home"} label="Home" icon={icons.home} onClick={() => setView("home")} />
          <NavItem
            active={view === "templates"}
            label="Templates"
            icon={icons.templates}
            onClick={() => setView("templates")}
          />
        </div>

        <div className="flex min-h-0 flex-1 flex-col rounded-lg bg-[#121212] p-1 lg:p-3">
          <div className="mb-2 flex items-center justify-center px-1 lg:justify-between lg:px-3">
            <button
              onClick={() => setView("projects")}
              className={`flex items-center gap-3 text-sm font-bold ${view === "projects" ? "text-white" : "text-[#b3b3b3] hover:text-white"}`}
            >
              <span className="h-6 w-6">{icons.library}</span>
              <span className="hidden lg:inline">Your Projects</span>
            </button>
            <button
              onClick={onNew}
              title="New project"
              className="hidden rounded-full p-1 text-[#b3b3b3] transition hover:bg-[#1a1a1a] hover:text-white lg:block"
            >
              <span className="block h-5 w-5">{icons.plus}</span>
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {projects.length === 0 && view !== "home" && view !== "editor" && (
              <div className="mt-2 hidden rounded-md bg-[#1f1f1f] p-4 lg:block">
                <p className="text-sm font-bold">No projects yet</p>
                <p className="mt-1 text-xs text-[#b3b3b3]">Add media, describe the film, preview it, then export.</p>
              </div>
            )}
            {projects.map((p) => (
              <button
                key={p.id}
                onClick={() => openProject(p.id)}
                className="flex w-full items-center justify-center gap-3 rounded-md p-1 text-left hover:bg-[#1a1a1a] lg:justify-start lg:p-2"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded bg-[#282828] text-[#b3b3b3]">
                  {p.plan ? (
                    <Thumb plan={p.plan} width={80} height={80} className="h-10 w-10 object-cover" />
                  ) : (
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                      <path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
                    </svg>
                  )}
                </span>
                <span className="hidden min-w-0 lg:block">
                  <span className="block truncate text-sm font-bold text-white">{p.name}</span>
                  <span className="block truncate text-xs text-[#6a6a6a]">
                    Project · {p.plan ? `${p.plan.scenes.length} scenes` : "no plan yet"}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}
