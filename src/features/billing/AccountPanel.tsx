import { useEffect, useState } from "react";
import type { Profile } from "../../stores/store";

const COLORS = ["#1db954", "#8b7cf6", "#3a7bfd", "#e6432d", "#d08a4e", "#3ec6a7"];

interface Props {
  profile: Profile | null;
  onSave: (p: Profile | null) => void;
  onClose: () => void;
}

// Local profile: no server, no password, no email. It personalizes this browser only.
export default function AccountPanel({ profile, onSave, onClose }: Props) {
  const [name, setName] = useState(profile?.name ?? "");
  const [color, setColor] = useState(profile?.color ?? COLORS[0]);
  const [editing, setEditing] = useState(!profile);
  const clean = name.trim();
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/50 p-4 pt-16" onClick={onClose}>
      <div
        className="w-80 rounded-xl bg-[#1a1a1a] p-5 shadow-2xl ring-1 ring-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-full text-lg font-black text-black"
            style={{ background: color }}
          >
            {(clean || "?")[0].toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">
              {profile && !editing ? profile.name : clean || "Your profile (optional)"}
            </p>
            <p className="text-[11px] text-[#8a8a8a]">Optional · stays on this computer</p>
          </div>
        </div>

        {editing ? (
          <div className="mt-4">
            <p className="text-xs text-[#b3b3b3]">
              Add your name to save projects on this computer. You can use Takt without it.
            </p>
            <label className="mt-3 block text-xs font-bold text-[#b3b3b3]" htmlFor="profile-name">
              Name
            </label>
            <input
              id="profile-name"
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 24))}
              placeholder="What should we call you?"
              className="mt-1 w-full rounded-md bg-[#2a2a2a] px-3 py-2 text-sm outline-none ring-1 ring-white/10 focus:ring-[#1ed760]"
            />
            <div className="mt-3 flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full transition ${color === c ? "ring-2 ring-white ring-offset-2 ring-offset-[#1a1a1a]" : "opacity-70 hover:opacity-100"}`}
                  style={{ background: c }}
                  title={c}
                />
              ))}
            </div>
            <button
              disabled={!clean}
              onClick={() => {
                onSave({ name: clean, color, createdAt: profile?.createdAt ?? Date.now() });
                onClose();
              }}
              className="mt-4 w-full rounded-full bg-[#1db954] py-2 text-sm font-black text-black transition enabled:hover:bg-[#1ed760] disabled:opacity-40"
            >
              {profile ? "Save changes" : "Save my name"}
            </button>
          </div>
        ) : (
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => setEditing(true)}
              className="flex-1 rounded-full bg-[#2a2a2a] py-2 text-xs font-bold transition hover:bg-[#333]"
            >
              Edit
            </button>
            <button
              onClick={() => {
                onSave(null);
                onClose();
              }}
              className="flex-1 rounded-full bg-[#2a2a2a] py-2 text-xs font-bold text-[#ff6b54] transition hover:bg-[#333]"
            >
              Remove
            </button>
          </div>
        )}

        <p className="mt-4 border-t border-white/5 pt-3 text-[11px] leading-relaxed text-[#6a6a6a]">
          No account, no password. Your photos and videos stay on this computer and nothing is uploaded. Your name and
          projects are saved in this browser only.
        </p>
      </div>
    </div>
  );
}
