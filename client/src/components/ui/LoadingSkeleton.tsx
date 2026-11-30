export function LoadingSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl border border-[#D4AF37]/20 p-5 space-y-4 animate-pulse"
        >
          <div className="h-44 rounded-xl bg-stone-200" />
          <div className="h-4 w-2/3 rounded bg-stone-200" />
          <div className="h-3 w-1/2 rounded bg-stone-200" />
          <div className="h-9 w-full rounded-lg bg-stone-200" />
        </div>
      ))}
    </div>
  );
}
