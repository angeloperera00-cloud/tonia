"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, ArrowLeft, BookmarkPlus, Check, Copy, Eye, FileDown, ImageDown, Loader2, MessageCircle, MoreHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { useConfirm } from "@/components/common/confirm";
import { usePlanExport, type PlanKind } from "@/components/plans/share";
import { deleteWorkoutAction, duplicateWorkoutAction } from "@/lib/actions/workouts";
import { deleteNutritionAction, duplicateNutritionAction } from "@/lib/actions/nutrition";
import type { SaveStatus } from "./autosave";
import { cn } from "@/lib/utils";

interface Props {
  kind: PlanKind;
  id: string;
  name: string;
  isTemplate: boolean;
  status: SaveStatus;
  /** true until the first save */
  isNew: boolean;
  flush: () => Promise<boolean>;
  /** current plan, sent with exports */
  getBody: () => unknown;
  /** called before leaving after a delete, so autosave doesn't recreate the plan */
  onDeleted: () => void;
  /** why the plan can't be saved yet (empty new plan), or null */
  blocked: string | null;
}

const base = (kind: PlanKind) => (kind === "workout" ? "/allenamenti" : "/alimentazione");

export function SaveIndicator({ status, isNew, onRetry }: { status: SaveStatus; isNew: boolean; onRetry: () => void }) {
  if (status === "error")
    return (
      <button type="button" onClick={onRetry} className="flex items-center gap-1 text-[12.5px] font-semibold text-destructive">
        <AlertCircle className="size-3.5" /> Non salvato · Riprova
      </button>
    );
  if (status === "saving" || status === "pending")
    return (
      <span className="flex items-center gap-1 text-[12.5px] text-muted-foreground" aria-live="polite">
        <Loader2 className="size-3.5 animate-spin" /> Salvataggio…
      </span>
    );
  return (
    <span className="flex items-center gap-1 text-[12.5px] text-muted-foreground" aria-live="polite">
      {isNew ? (
        "Si salva da sola mentre scrivi"
      ) : (
        <>
          <Check className="size-3.5 text-primary" /> Salvato
        </>
      )}
    </span>
  );
}

export function EditorToolbar({ kind, id, name, isTemplate, status, isNew, flush, getBody, onDeleted, blocked }: Props) {
  const router = useRouter();
  const confirm = useConfirm();
  const [busy, setBusy] = React.useState(false);
  const label = name.trim() || (kind === "workout" ? "Scheda" : "Piano alimentare");
  const exporter = usePlanExport(kind, id, label, getBody);
  const word = kind === "workout" ? { a: "la scheda", it: "Scheda" } : { a: "il piano", it: "Piano" };

  const ensureSaved = async () => {
    if (blocked) {
      toast.info(blocked);
      return false;
    }
    if (await flush()) return true;
    toast.error("Salvataggio non riuscito. Controlla la connessione e riprova.");
    return false;
  };

  const save = async () => {
    if (await ensureSaved()) toast.success(isTemplate ? "Modello salvato" : `${word.it} salvat${kind === "workout" ? "a" : "o"}`);
  };

  const preview = async () => {
    if (await ensureSaved()) router.push(`${base(kind)}/${id}/anteprima`);
  };

  const duplicate = async (mode: "copy" | "template" | "fromTemplate") => {
    if (!(await ensureSaved())) return;
    setBusy(true);
    const res = await (kind === "workout" ? duplicateWorkoutAction(id, mode) : duplicateNutritionAction(id, mode));
    setBusy(false);
    if (!res.ok) return void toast.error(res.error);
    if (mode === "template") return void toast.success("Salvato tra i modelli");
    toast.success(mode === "copy" ? "Copia creata: stai modificando la copia" : "Creata dal modello");
    router.push(`${base(kind)}/${res.data.id}`);
  };

  const remove = async () => {
    const ok = await confirm({ title: `Eliminare «${label}»?`, description: "L'eliminazione è definitiva.", confirmLabel: "Elimina", destructive: true });
    if (!ok) return;
    onDeleted();
    if (!isNew) {
      const res = await (kind === "workout" ? deleteWorkoutAction(id) : deleteNutritionAction(id));
      if (!res.ok) return void toast.error(res.error);
    }
    toast.success(kind === "workout" ? "Scheda eliminata" : "Piano eliminato");
    router.push(base(kind));
  };

  return (
    <div className="sticky top-0 z-20 -mx-4 mb-4 border-b bg-background/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md -mt-5 sm:-mx-6 sm:px-6 md:top-[68px] md:-mt-8 md:mb-6">
      <div className="flex h-[64px] items-center gap-2">
        <Button asChild variant="ghost" size="icon" className="-ml-2 shrink-0">
          <Link href={base(kind)} aria-label={kind === "workout" ? "Torna agli allenamenti" : "Torna all'alimentazione"}>
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] leading-tight font-semibold">{name.trim() || (kind === "workout" ? "Nuova scheda" : "Nuovo piano alimentare")}</p>
          <SaveIndicator status={status} isNew={isNew} onRetry={() => void flush()} />
        </div>
        <Button variant="outline" size="icon" className="shrink-0 sm:w-auto sm:px-3.5 md:w-auto" onClick={exporter.share} aria-label="Condividi su WhatsApp">
          <MessageCircle /> <span className="max-sm:sr-only">Condividi</span>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className="shrink-0" aria-label="Altre azioni" loading={busy || exporter.busy !== null}>
              {!busy && exporter.busy === null && <MoreHorizontal />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuItem onSelect={preview}>
              <Eye /> Anteprima
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => exporter.download("pdf")}>
              <FileDown /> Scarica PDF
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => exporter.download("jpg")}>
              <ImageDown /> Scarica immagine
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={exporter.share}>
              <MessageCircle /> Condividi su WhatsApp
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => duplicate("copy")}>
              <Copy /> Duplica
            </DropdownMenuItem>
            {isTemplate ? (
              <DropdownMenuItem onSelect={() => duplicate("fromTemplate")}>
                <BookmarkPlus /> Usa questo modello
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => duplicate("template")}>
                <BookmarkPlus /> Salva come modello
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={remove}>
              <Trash2 /> Elimina {word.a}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button className={cn("shrink-0", status === "saved" && !isNew && "max-sm:hidden")} onClick={save} loading={status === "saving"}>
          Salva
        </Button>
      </div>
      {exporter.dialog}
    </div>
  );
}
