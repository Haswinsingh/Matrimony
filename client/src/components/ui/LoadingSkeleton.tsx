export function LoadingSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="glass-card rounded-[24px] p-5 space-y-4 animate-pulse"
        >
          <div className="h-44 rounded-2xl bg-[#8B2452]/10" />
          <div className="h-4 w-2/3 rounded-lg bg-[#8B2452]/10" />
          <div className="h-3 w-1/2 rounded-lg bg-[#8B2452]/10" />
          <div className="h-9 w-full rounded-xl bg-[#8B2452]/10" />
        </div>
      ))}
    </div>
  );
}
