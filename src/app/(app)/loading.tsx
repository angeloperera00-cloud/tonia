export default function Loading() {
  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-4" aria-busy="true" aria-label="Caricamento">
      <div className="h-9 w-56 animate-pulse rounded-xl bg-muted" />
      <div className="h-32 animate-pulse rounded-[24px] bg-muted" />
      <div className="h-20 animate-pulse rounded-[24px] bg-muted" />
    </div>
  );
}
