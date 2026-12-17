/** Shown instantly while a page's data loads, so every click gets immediate feedback. */
export function PageLoading() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-64 rounded-lg bg-card" />
      <div className="h-4 w-96 max-w-full rounded bg-card" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-28 rounded-xl bg-card" />
        <div className="h-28 rounded-xl bg-card" />
        <div className="h-28 rounded-xl bg-card" />
      </div>
      <div className="h-48 rounded-xl bg-card" />
    </div>
  );
}
