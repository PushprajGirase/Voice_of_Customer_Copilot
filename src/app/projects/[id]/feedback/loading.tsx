export default function FeedbackLoading() {
  return (
    <div className="min-h-screen bg-[#f6f8fc] lg:pl-68">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-20 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl bg-slate-200/70"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-64 animate-pulse rounded-3xl bg-slate-200/70"
            />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    </div>
  );
}
