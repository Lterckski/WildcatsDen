export default function ShopLoading() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse px-4 py-12 md:px-8">
      <div className="grid gap-10 md:grid-cols-[1fr_420px]">
        <div className="aspect-[3/4] rounded-3xl bg-secondary" />
        <div className="space-y-4 pt-4">
          <div className="h-6 w-20 rounded-full bg-secondary" />
          <div className="h-12 w-3/4 rounded-2xl bg-secondary" />
          <div className="h-8 w-28 rounded-xl bg-secondary" />
          <div className="h-20 w-full rounded-2xl bg-secondary/70" />
          <div className="grid grid-cols-3 gap-2 pt-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-14 rounded-2xl bg-secondary" />
            ))}
          </div>
          <div className="mt-6 h-14 w-full rounded-full bg-secondary" />
        </div>
      </div>
    </div>
  );
}
