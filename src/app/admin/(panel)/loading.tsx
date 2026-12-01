export default function AdminLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-40 rounded-xl bg-black/[0.06]" />
        <div className="h-4 w-72 rounded-lg bg-black/[0.04]" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl border border-black/[0.05] bg-white p-5">
            <div className="h-3 w-24 rounded-full bg-black/[0.06]" />
            <div className="mt-4 h-7 w-16 rounded-lg bg-black/[0.08]" />
            <div className="mt-3 h-3 w-32 rounded-full bg-black/[0.04]" />
          </div>
        ))}
      </div>
      <div className="h-80 rounded-2xl border border-black/[0.05] bg-white p-6">
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 rounded-xl bg-black/[0.04]" />
          ))}
        </div>
      </div>
    </div>
  );
}
