interface Props {
  canBack: boolean;
  onBack: () => void;
  profile: { name: string; color: string } | null;
  onAccount: () => void;
  onHelp: () => void;
  onPlans: () => void;
  planLabel: string;
}

export default function TopBar({ canBack, onBack, profile, onAccount, onHelp, onPlans, planLabel }: Props) {
  return (
    <div className="sticky top-0 z-10 flex h-14 items-center justify-between bg-[#121212]/95 backdrop-blur px-4 md:px-6">
      <div className="flex gap-2">
        <button
          onClick={onBack}
          disabled={!canBack}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition disabled:opacity-40"
          title="Back to Home"
          aria-label="Back to Home"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
            <path d="M15.5 19.5 8 12l7.5-7.5 1.4 1.4L10.8 12l6.1 6.1-1.4-1.4z" />
          </svg>
        </button>
      </div>
      <div className="flex items-center gap-3">
        <span
          className="hidden items-center gap-1.5 text-xs font-bold text-[#b3b3b3] sm:flex"
          title="No account, no payment, no uploads"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#1ed760]" />
          Free · runs on your device
        </span>
        <button
          onClick={onPlans}
          className="flex h-8 items-center rounded-full bg-black/70 px-3 text-xs font-bold text-white transition hover:bg-black"
          title="See plans"
        >
          {planLabel}
        </button>
        <button
          onClick={onHelp}
          className="flex h-8 items-center gap-1.5 rounded-full bg-black/70 px-3 text-xs font-bold text-white transition hover:bg-black"
          title="Replay the quick tour"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
            <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-2h2v2zm1.1-5.2-.9.9c-.5.5-.7.9-.7 1.8h-2v-.5c0-.8.3-1.5.9-2.1l1.2-1.2c.3-.3.5-.7.5-1.2 0-1-.8-1.8-1.8-1.8s-1.8.8-1.8 1.8H8c0-2.1 1.7-3.8 3.8-3.8s3.8 1.7 3.8 3.8c0 .9-.4 1.7-1.5 2.4z" />
          </svg>
          <span className="hidden sm:inline">Quick tour</span>
        </button>
        <button
          onClick={onAccount}
          className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-black text-black ring-2 ring-black transition hover:scale-105"
          style={{ background: profile?.color ?? "#535353" }}
          title={profile ? `${profile.name} · your profile` : "Your profile (optional)"}
          aria-label="Your profile"
        >
          {profile ? (
            profile.name[0].toUpperCase()
          ) : (
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="currentColor">
              <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4 0-8 2-8 5v2h16v-2c0-3-4-5-8-5z" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
