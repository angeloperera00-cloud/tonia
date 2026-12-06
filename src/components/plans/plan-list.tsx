"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BookmarkPlus, Copy, Eye, FileDown, ImageDown, LayoutTemplate, MessageCircle, MoreHorizontal, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import type { NutritionSummary, WorkoutSummary } from "@/lib/domain/types";
import { deleteWorkoutAction, duplicateWorkoutAction } from "@/lib/actions/workouts";
import { deleteNutritionAction, duplicateNutritionAction } from "@/lib/actions/nutrition";
import { useConfirm } from "@/components/common/confirm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/misc";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { cn, matches } from "@/lib/utils";
import { planMeta, updatedLabel } from "./plan-text";
import { usePlanExport, type PlanKind } from "./share";

type Summary = WorkoutSummary | NutritionSummary;

export const planPaths = (kind: PlanKind) =>
  kind === "workout" ? { base: "/allenamenti", create: "/allenamenti/nuova" } : { base: "/alimentazione", create: "/alimentazione/nuovo" };

const words = (kind: PlanKind) =>
  kind === "workout"
    ? { plans: "Schede", one: "scheda", empty: "Non hai ancora creato nessuna scheda.", create: "Crea la prima scheda", search: "Cerca per nome o cliente" }
    : { plans: "Piani", one: "piano", empty: "Non hai ancora creato nessun piano alimentare.", create: "Crea il primo piano", search: "Cerca per nome o cliente" };

export function PlanList({ kind, items }: { kind: PlanKind; items: Summary[] }) {
  const w = words(kind);
  const paths = planPaths(kind);
  const templates = items.filter((i) => i.isTemplate);
  const plans = items.filter((i) => !i.isTemplate);
  const [tab, setTab] = React.useState<"plans" | "templates">("plans");
  const [query, setQuery] = React.useState("");
  const list = (tab === "templates" ? templates : plans).filter((i) => !query || matches(`${i.name} ${i.clientName ?? ""} ${i.goal ?? ""}`, query));

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-[26px] border border-dashed border-border-strong bg-card/60 px-6 py-12 text-center">
        <p className="text-[17px] font-semibold">{w.empty}</p>
        <p className="mt-1 max-w-sm text-[14.5px] text-muted-foreground">Ci vogliono pochi minuti: poi la scarichi in PDF o la invii su WhatsApp.</p>
        <Button asChild size="lg" className="mt-5">
          <Link href={paths.create}>
            <Plus /> {w.create}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {templates.length > 0 && (
          <Segmented
            value={tab}
            onValueChange={setTab}
            options={[
              { value: "plans", label: `${w.plans} (${plans.length})` },
              { value: "templates", label: `Modelli (${templates.length})` },
            ]}
            aria-label="Mostra"
            className="sm:w-auto"
          />
        )}
        {items.length > 4 && (
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={w.search} className="rounded-2xl pr-10 pl-10" aria-label={w.search} type="search" enterKeyHint="search" />
            {query && (
              <button type="button" onClick={() => setQuery("")} className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-muted-foreground hover:bg-muted" aria-label="Cancella ricerca">
                <X className="size-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {tab === "templates" && <p className="text-[14px] text-muted-foreground">I modelli sono punti di partenza: usane uno per creare subito {kind === "workout" ? "una nuova scheda già compilata" : "un nuovo piano già compilato"}.</p>}

      {list.length === 0 ? (
        <p className="rounded-2xl bg-muted/60 px-4 py-6 text-center text-[15px] text-muted-foreground">{query ? "Nessun risultato." : tab === "plans" ? w.empty : "Nessun modello."}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {list.map((item) => (
            <PlanRow key={item.id} kind={kind} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

function PlanRow({ kind, item }: { kind: PlanKind; item: Summary }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const paths = planPaths(kind);
  const name = item.name || "Senza nome";
  const exporter = usePlanExport(kind, item.id, name);
  const href = `${paths.base}/${item.id}`;

  const duplicate = (mode: "copy" | "template" | "fromTemplate") =>
    startTransition(async () => {
      const res = await (kind === "workout" ? duplicateWorkoutAction(item.id, mode) : duplicateNutritionAction(item.id, mode));
      if (!res.ok) return void toast.error(res.error);
      if (mode === "template") {
        toast.success("Salvato tra i modelli");
        router.refresh();
      } else {
        toast.success(mode === "copy" ? "Copia creata" : "Creata dal modello");
        router.push(`${paths.base}/${res.data.id}`);
      }
    });

  const remove = async () => {
    const ok = await confirm({
      title: `Eliminare «${name}»?`,
      description: "L'eliminazione è definitiva. I file già inviati ai clienti restano validi.",
      confirmLabel: "Elimina",
      destructive: true,
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await (kind === "workout" ? deleteWorkoutAction(item.id) : deleteNutritionAction(item.id));
      if (!res.ok) return void toast.error(res.error);
      toast.success(kind === "workout" ? "Scheda eliminata" : "Piano eliminato");
      router.refresh();
    });
  };

  return (
    <li className={cn("flex items-center gap-1 rounded-2xl border bg-card pr-1.5 shadow-card transition-opacity", pending && "opacity-60")}>
      <Link href={href} className="flex min-w-0 flex-1 items-center gap-3 rounded-l-2xl py-3.5 pl-4 outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", item.isTemplate ? "bg-muted text-muted-foreground" : "bg-pale text-forest")}>
          {item.isTemplate ? <LayoutTemplate className="size-5" /> : <span className="text-[17px] font-bold">{name.charAt(0).toUpperCase()}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold">{name}</span>
          <span className="block truncate text-[13.5px] text-muted-foreground">{[planMeta(kind, item), item.goal, updatedLabel(item.updatedAt)].filter(Boolean).join(" · ")}</span>
        </span>
      </Link>
      {item.isTemplate && (
        <Button variant="outline" size="sm" className="shrink-0 max-sm:hidden" onClick={() => duplicate("fromTemplate")} disabled={pending}>
          Usa modello
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Azioni per ${name}`} disabled={pending} loading={exporter.busy !== null}>
            {exporter.busy === null && <MoreHorizontal />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          {item.isTemplate && (
            <DropdownMenuItem onSelect={() => duplicate("fromTemplate")}>
              <Plus /> Usa questo modello
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <Link href={href}>
              <Pencil /> Modifica
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={`${href}/anteprima`}>
              <Eye /> Anteprima
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => duplicate("copy")}>
            <Copy /> Duplica
          </DropdownMenuItem>
          {!item.isTemplate && (
            <DropdownMenuItem onSelect={() => duplicate("template")}>
              <BookmarkPlus /> Salva come modello
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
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
          <DropdownMenuItem destructive onSelect={remove}>
            <Trash2 /> Elimina
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {exporter.dialog}
    </li>
  );
}
