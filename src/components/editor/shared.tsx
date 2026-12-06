"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/* --------------------------------- TileInput -------------------------------- */
interface TileInputProps {
  label: string;
  /** Value shown when not editing (e.g. 90" for 90 seconds) */
  display: string;
  /** Raw value placed in the input while editing */
  raw: string;
  /** Return false to reject the value (the tile reverts and flashes red). */
  onCommit: (raw: string) => boolean;
  onStep?: (direction: 1 | -1) => void;
  inputMode?: "numeric" | "decimal" | "text";
  placeholder?: string;
  className?: string;
  muted?: boolean;
  "aria-label"?: string;
}

/** Grey stat tile from the reference (label above, bold value below) that is also an inline input. */
export function TileInput({ label, display, raw, onCommit, onStep, inputMode = "text", placeholder = "—", className, muted, ...rest }: TileInputProps) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(raw);
  const [invalid, setInvalid] = React.useState(false);
  const id = React.useId();

  const commit = () => {
    setEditing(false);
    if (draft === raw) return;
    const ok = onCommit(draft);
    if (!ok) {
      setInvalid(true);
      setDraft(raw);
      window.setTimeout(() => setInvalid(false), 1200);
    }
  };

  return (
    <label
      htmlFor={id}
      className={cn(
        "group/tile flex min-w-0 cursor-text flex-col items-center justify-center rounded-xl bg-tile px-2 py-1.5 text-center transition-[background-color,box-shadow] duration-150 focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/35 hover:bg-[#ecf1ec]",
        invalid && "bg-danger-soft ring-2 ring-destructive/40",
        className,
      )}
    >
      <span className="text-[11.5px] font-medium text-muted-foreground">{label}</span>
      <input
        id={id}
        aria-label={rest["aria-label"] ?? label}
        aria-invalid={invalid || undefined}
        inputMode={inputMode}
        autoComplete="off"
        value={editing ? draft : display}
        placeholder={placeholder}
        onFocus={(e) => {
          setDraft(raw);
          setEditing(true);
          requestAnimationFrame(() => e.target.select());
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") {
            setDraft(raw);
            setEditing(false);
            requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
          }
          if (onStep && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
            e.preventDefault();
            onStep(e.key === "ArrowUp" ? 1 : -1);
            setEditing(false);
          }
        }}
        className={cn(
          "w-full min-w-0 bg-transparent text-center text-[16px] leading-6 font-semibold text-foreground outline-none tabular placeholder:font-medium placeholder:text-muted-foreground/60",
          muted && !editing && "text-muted-foreground",
        )}
      />
    </label>
  );
}
