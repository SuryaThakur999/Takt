export interface Toast {
  id: string;
  text: string;
  tone?: "ok" | "info";
}

// Quiet, useful notices only: media added, plan ready, template saved, export done.
export default function Toasts({ items }: { items: Toast[] }) {
  if (!items.length) return null;
  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
      {items.map((t) => (
        <div
          key={t.id}
          className="anim-fade-up rounded-full bg-[#e8e8e8] px-4 py-2 text-xs font-bold text-black shadow-xl"
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}
