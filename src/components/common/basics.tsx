"use client";

import * as React from "react";
import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/* ---------------------------------- Thumb --------------------------------- */
/** Rounded media square. Local assets are optimized; uploaded/remote images are served as-is. */
export function Thumb({
  src,
  alt = "",
  size,
  className,
  contain,
  sizes = "96px",
  priority,
  fallback,
}: {
  src: string | null | undefined;
  alt?: string;
  size?: number;
  className?: string;
  contain?: boolean;
  sizes?: string;
  priority?: boolean;
  /** shown when there is no image (e.g. a category icon) */
  fallback?: React.ReactNode;
}) {
  const style = size ? { width: size, height: size } : undefined;
  if (!src)
    return (
      <div className={cn("grid shrink-0 place-items-center rounded-xl bg-pale text-forest/60", className)} style={style} aria-hidden>
        {fallback ?? <ImageIcon className="size-1/3 min-h-4 min-w-4" />}
      </div>
    );
  const optimizable = src.startsWith("/") && !src.startsWith("/api/");
  return (
    <div className={cn("relative shrink-0 overflow-hidden rounded-xl bg-muted", contain && "bg-tile", className)} style={style}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} unoptimized={!optimizable} className={contain ? "object-contain p-[12%]" : "object-cover"} />
    </div>
  );
}
