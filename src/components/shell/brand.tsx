import { cn } from "@/lib/utils";

/** The "T" mark: rounded forest square. */
export function BrandMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center bg-forest-2 text-white shadow-[0_1px_2px_rgb(18_62_48/0.25)]", className)}
      style={{ width: size, height: size, borderRadius: size * 0.3 }}
      aria-hidden
    >
      <svg viewBox="0 0 32 32" width={size * 0.62} height={size * 0.62}>
        <path d="M9 9.5h14M16 9.5v14" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" fill="none" />
      </svg>
    </span>
  );
}

export function Brand({ compact, className }: { compact?: boolean; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-3", className)}>
      <BrandMark size={compact ? 36 : 42} />
      <span className="min-w-0 leading-tight">
        <span className="block text-[18px] font-bold tracking-[0.08em] text-forest">TONIA</span>
        <span className="block truncate text-[12.5px] text-muted-foreground">Allenamento &amp; Alimentazione</span>
      </span>
    </span>
  );
}
