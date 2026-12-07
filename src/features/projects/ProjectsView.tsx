import { useState } from "react";
import type { Project } from "../../lib/types";
import { filmLabel } from "../../lib/types";
import Thumb from "../../components/Thumb";

interface Props {
  projects: Project[];
  openProject: (id: string) => void;
  deleteProject: (id: string) => void;
}

const SearchBox = ({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) => (
  <div className="relative mt-4 max-w-md">
    <svg
      viewBox="0 0 24 24"
      className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a8a8a]"
      fill="currentColor"
    >
      <path d="M10 2a8 8 0 1 0 4.9 14.3l5.4 5.4 1.4-1.4-5.4-5.4A8 8 0 0 0 10 2zm0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12z" />
    </svg>
    <input
      type="search"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={label}
      className="w-full rounded-full bg-[#242424] py-3 pl-11 pr-4 text-sm text-white outline-none ring-1 ring-transparent placeholder:text-[#8a8a8a] focus:ring-2 focus:ring-white"
    />
  </div>
);
export { SearchBox };

export default function ProjectsView({ projects, openProject, deleteProject }: Props) {
  const [q, setQ] = useState("");
  const sorted = [...projects].sort((a, b) => b.updatedAt - a.updatedAt);
  const shown = sorted.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="px-4 pb-8 pt-20 md:px-8">
      <h1 className="text-3xl font-black tracking-tight">Your Projects</h1>
      {sorted.length === 0 ? (
        <p className="mt-6 rounded-lg bg-[#181818] p-6 text-sm text-[#6a6a6a]">No projects yet. Start from Home.</p>
      ) : (
        <>
          <SearchBox value={q} onChange={setQ} label="Search your projects" />
          {shown.length === 0 && <p className="mt-6 text-sm text-[#b3b3b3]">No project matches "{q}".</p>}
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            {shown.map((p) => (
              <div key={p.id} className="card-lift group relative rounded-lg bg-[#181818] p-3 text-left">
                <button
                  onClick={() => openProject(p.id)}
                  className="block w-full text-left"
                  aria-label={`Open ${p.name}`}
                >
                  <div className="relative mb-3 overflow-hidden rounded-md">
                    {p.plan ? (
                      <Thumb live plan={p.plan} width={480} height={270} className="aspect-video w-full" />
                    ) : (
                      <div className="aspect-video bg-[#282828]" />
                    )}
                    <span className="absolute bottom-2 right-2 flex h-9 w-9 translate-y-2 items-center justify-center rounded-full bg-[#1db954] text-black opacity-0 shadow-xl transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                      <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4" fill="currentColor">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                  </div>
                  <p className="truncate text-sm font-bold">{p.name}</p>
                  <p className="mt-0.5 text-xs text-[#b3b3b3]">
                    {p.plan ? filmLabel(p.plan) : "Draft"} · {new Date(p.updatedAt).toLocaleDateString()}
                  </p>
                </button>
                <button
                  onClick={() => deleteProject(p.id)}
                  className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-[#d0d0d0] opacity-0 transition group-hover:opacity-100 hover:text-white focus:opacity-100"
                  title="Delete"
                  aria-label={`Delete ${p.name}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
