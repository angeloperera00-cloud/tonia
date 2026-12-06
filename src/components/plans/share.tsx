"use client";

import * as React from "react";
import { toast } from "sonner";
import { Download, FileText, Image as ImageIcon, MessageCircle, Share2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/overlays";
import { Segmented } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

export type PlanKind = "workout" | "nutrition";
export type ExportFormat = "pdf" | "png" | "jpg";

const exportUrl = (kind: PlanKind, id: string, format: ExportFormat) => `/api/export/${kind}/${id}?format=${format}`;

/** Fetches an export. `body` = the plan as shown in the editor (otherwise the saved plan). */
async function fetchExport(kind: PlanKind, id: string, format: ExportFormat, body?: unknown): Promise<File> {
  const res = await fetch(
    exportUrl(kind, id, format),
    body === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
  );
  if (!res.ok) {
    const message = (await res.json().catch(() => null))?.error;
    throw new Error(message || "Impossibile creare il file. Riprova.");
  }
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/)?.[1];
  const name = encoded ? decodeURIComponent(encoded) : `Tonia.${format}`;
  const blob = await res.blob();
  return new File([blob], name, { type: blob.type });
}

function saveFile(file: File) {
  const href = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = href;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 15_000);
}

const canShareFiles = (file: File) => typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

/**
 * Downloads and WhatsApp sharing for one plan.
 * `getBody`: from the editor, returns the current plan so the file matches the screen.
 */
export function usePlanExport(kind: PlanKind, id: string, title: string, getBody?: () => unknown) {
  const [busy, setBusy] = React.useState<ExportFormat | null>(null);
  const [shareOpen, setShareOpen] = React.useState(false);

  const download = async (format: ExportFormat) => {
    setBusy(format);
    try {
      saveFile(await fetchExport(kind, id, format, getBody?.()));
      toast.success(format === "pdf" ? "PDF scaricato" : "Immagine scaricata");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const dialog = shareOpen ? <ShareDialog kind={kind} id={id} title={title} getBody={getBody} onClose={() => setShareOpen(false)} /> : null;
  return { busy, download, share: () => setShareOpen(true), dialog };
}

/**
 * Step 1 prepares the file; step 2 is a fresh tap that opens the phone's share sheet (browsers only
 * allow sharing right after a tap). Without file sharing (most computers): download + WhatsApp.
 */
function ShareDialog({ kind, id, title, getBody, onClose }: { kind: PlanKind; id: string; title: string; getBody?: () => unknown; onClose: () => void }) {
  const [format, setFormat] = React.useState<"jpg" | "pdf">("jpg");
  // results are keyed by format, so switching format never shows the other file
  const [result, setResult] = React.useState<{ format: "jpg" | "pdf"; file: File | null; failed: string | null } | null>(null);
  const file = result?.format === format ? result.file : null;
  const failed = result?.format === format ? result.failed : null;
  const body = React.useMemo(() => getBody?.(), [getBody]);
  const label = kind === "workout" ? "la scheda" : "il piano alimentare";
  const message = `Ciao! Ti invio ${label} "${title}".`;

  React.useEffect(() => {
    let cancelled = false;
    fetchExport(kind, id, format, body)
      .then((f) => !cancelled && setResult({ format, file: f, failed: null }))
      .catch((e: Error) => !cancelled && setResult({ format, file: null, failed: e.message }));
    return () => {
      cancelled = true;
    };
  }, [kind, id, format, body]);

  const shareNow = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title, text: message });
      onClose();
    } catch (error) {
      if ((error as DOMException).name !== "AbortError") toast.error("Condivisione non riuscita: scarica il file e invialo da WhatsApp.");
    }
  };

  const fallback = () => {
    if (!file) return;
    saveFile(file);
    window.open(`https://wa.me/?text=${encodeURIComponent(`${message} Te lo allego qui.`)}`, "_blank", "noopener");
  };

  const native = file ? canShareFiles(file) : false;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <div className="flex flex-col gap-1.5 pr-8">
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="size-5 text-primary" /> Condividi su WhatsApp
          </DialogTitle>
          <DialogDescription>
            {native ? "Scegli il formato, poi tocca «Invia» e scegli WhatsApp." : "Il file verrà scaricato e si aprirà WhatsApp: allegalo alla chat."}
          </DialogDescription>
        </div>
        <Segmented
          value={format}
          onValueChange={(v) => setFormat(v)}
          options={[
            {
              value: "jpg",
              label: (
                <>
                  <ImageIcon className="size-4" /> Immagine
                </>
              ),
            },
            {
              value: "pdf",
              label: (
                <>
                  <FileText className="size-4" /> PDF
                </>
              ),
            },
          ]}
          fill
          aria-label="Formato"
        />
        <p className="text-[13px] text-muted-foreground">{format === "jpg" ? "L'immagine si legge subito in chat, senza aprire allegati." : "Il PDF è più adatto da stampare o per schede lunghe."}</p>
        {failed ? (
          <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2.5 text-[14px] text-destructive">
            {failed}
          </p>
        ) : native ? (
          <Button size="lg" loading={!file} onClick={shareNow} className="w-full">
            {file && <Share2 />} {file ? "Invia" : "Preparo il file…"}
          </Button>
        ) : (
          <Button size="lg" loading={!file} onClick={fallback} className="w-full">
            {file && <Download />} {file ? "Scarica e apri WhatsApp" : "Preparo il file…"}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
