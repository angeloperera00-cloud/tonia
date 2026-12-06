"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/common/confirm";

export type SaveStatus = "saved" | "pending" | "saving" | "error";

/**
 * Automatic draft saving for the editors.
 * - saves ~1 s after the last change (and again if more changes arrive while saving)
 * - in-app links wait for the save before leaving; if saving fails Tonia is asked first
 * - closing/reloading the tab with unsaved changes shows the browser warning
 *
 * `enabled`: false until the plan is worth saving (e.g. a brand-new empty plan).
 */
export function useAutosave({ snapshot, enabled, save, delay = 1000 }: { snapshot: string; enabled: boolean; save: () => Promise<boolean>; delay?: number }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [savedSnapshot, setSavedSnapshot] = React.useState(snapshot);
  const [status, setStatus] = React.useState<SaveStatus>("saved");
  const latest = React.useRef({ snapshot, save, enabled });
  const inflight = React.useRef<Promise<boolean> | null>(null);
  const timer = React.useRef<number | null>(null);
  const savedRef = React.useRef(savedSnapshot);

  React.useEffect(() => {
    latest.current = { snapshot, save, enabled };
  });

  const dirty = enabled && snapshot !== savedSnapshot;

  const run = React.useCallback(async (): Promise<boolean> => {
    if (inflight.current) await inflight.current;
    const { snapshot: current, save: doSave, enabled: on } = latest.current;
    if (!on || current === savedRef.current) return true;
    setStatus("saving");
    const p = doSave();
    inflight.current = p;
    const ok = await p.catch(() => false);
    inflight.current = null;
    if (ok) {
      savedRef.current = current;
      setSavedSnapshot(current);
      // more edits arrived while saving: they are saved by the next debounce
      setStatus(latest.current.snapshot === current ? "saved" : "pending");
    } else setStatus("error");
    return ok;
  }, []);

  const flush = React.useCallback(async () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    return run();
  }, [run]);

  // debounce
  React.useEffect(() => {
    if (!dirty) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void run();
    }, delay);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [snapshot, dirty, delay, run]);

  // leaving the page
  const dirtyRef = React.useRef(dirty);
  React.useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  React.useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current && !inflight.current) return;
      void run();
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      const href = url.pathname + url.search + url.hash;
      void (async () => {
        if (await flush()) return router.push(href);
        const leave = await confirm({
          title: "Modifiche non salvate",
          description: "Non è stato possibile salvare le ultime modifiche. Vuoi uscire comunque?",
          confirmLabel: "Esci senza salvare",
          cancelLabel: "Resta qui",
          destructive: true,
        });
        if (leave) {
          dirtyRef.current = false;
          router.push(href);
        }
      })();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [flush, run, router, confirm]);

  return { status: dirty && status === "saved" ? "pending" : status, dirty, flush };
}
