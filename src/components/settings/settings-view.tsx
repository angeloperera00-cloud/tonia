"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, ChevronRight, Database, Download, Dumbbell, LogOut, UtensilsCrossed } from "lucide-react";
import type { DataMode, Settings } from "@/lib/domain/types";
import { saveSettingsAction } from "@/lib/actions/settings";
import { signOutAction } from "@/lib/actions/auth";
import { formatRest, parseRest } from "@/lib/domain/workout";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface Props {
  settings: Settings;
  counts: { exercises: number; foods: number };
  storage: { mode: DataMode; production: boolean };
}

export function SettingsView({ settings, counts, storage }: Props) {
  const [form, setForm] = React.useState({
    fullName: settings.fullName,
    title: settings.title ?? "",
    phone: settings.phone ?? "",
    email: settings.email ?? "",
    instagram: settings.instagram ?? "",
    pdfFooter: settings.pdfFooter ?? "",
    defaultSets: String(settings.defaultSets),
    defaultReps: settings.defaultReps,
    defaultRest: formatRest(settings.defaultRestSeconds),
  });
  const [pending, startTransition] = React.useTransition();
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const sets = Number(form.defaultSets);
    const rest = parseRest(form.defaultRest);
    if (!Number.isInteger(sets) || sets < 1 || sets > 20) return void toast.error("Serie: un numero da 1 a 20.");
    if (rest === null) return void toast.error("Recupero non valido: es. 90 oppure 1'30.");
    startTransition(async () => {
      const res = await saveSettingsAction({
        fullName: form.fullName,
        title: form.title,
        phone: form.phone,
        email: form.email,
        instagram: form.instagram.replace(/^@/, ""),
        pdfFooter: form.pdfFooter,
        defaultSets: sets,
        defaultReps: form.defaultReps,
        defaultRestSeconds: rest,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success("Impostazioni salvate");
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={save} className="flex flex-col gap-6">
        <section className="rounded-[24px] border bg-card p-4 shadow-card md:p-6">
          <h2 className="text-[17px] font-semibold">I tuoi dati</h2>
          <p className="mt-0.5 mb-4 text-[14px] text-muted-foreground">Compaiono sui PDF e sulle immagini che invii ai clienti.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome" htmlFor="s-name">
              <Input id="s-name" value={form.fullName} onChange={set("fullName")} maxLength={80} autoComplete="name" />
            </Field>
            <Field label="Qualifica" htmlFor="s-title" optional>
              <Input id="s-title" value={form.title} onChange={set("title")} placeholder="es. Personal trainer" maxLength={80} />
            </Field>
            <Field label="Telefono" htmlFor="s-phone" optional>
              <Input id="s-phone" value={form.phone} onChange={set("phone")} type="tel" maxLength={40} autoComplete="tel" />
            </Field>
            <Field label="Email" htmlFor="s-email" optional>
              <Input id="s-email" value={form.email} onChange={set("email")} type="email" maxLength={120} autoComplete="email" />
            </Field>
            <Field label="Instagram" htmlFor="s-ig" optional>
              <Input id="s-ig" value={form.instagram} onChange={set("instagram")} placeholder="@nomeutente" maxLength={60} autoCapitalize="none" />
            </Field>
            <Field label="Testo a piè di pagina" htmlFor="s-footer" optional hint="Se vuoto: nome e contatti.">
              <Input id="s-footer" value={form.pdfFooter} onChange={set("pdfFooter")} maxLength={300} />
            </Field>
          </div>
        </section>

        <section className="rounded-[24px] border bg-card p-4 shadow-card md:p-6">
          <h2 className="text-[17px] font-semibold">Nuovi esercizi</h2>
          <p className="mt-0.5 mb-4 text-[14px] text-muted-foreground">Valori proposti quando aggiungi un esercizio a una scheda.</p>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Serie" htmlFor="s-sets">
              <Input id="s-sets" value={form.defaultSets} onChange={set("defaultSets")} inputMode="numeric" />
            </Field>
            <Field label="Ripetizioni" htmlFor="s-reps">
              <Input id="s-reps" value={form.defaultReps} onChange={set("defaultReps")} maxLength={20} />
            </Field>
            <Field label="Recupero" htmlFor="s-rest">
              <Input id="s-rest" value={form.defaultRest} onChange={set("defaultRest")} placeholder={`90"`} />
            </Field>
          </div>
        </section>

        <div className="flex justify-end">
          <Button type="submit" size="lg" loading={pending} className="max-sm:w-full">
            Salva impostazioni
          </Button>
        </div>
      </form>

      <section className="overflow-hidden rounded-[24px] border bg-card shadow-card">
        <h2 className="px-4 pt-4 pb-2 text-[17px] font-semibold md:px-6">Le mie librerie</h2>
        <ul className="divide-y border-t">
          <LinkRow href="/impostazioni/esercizi" icon={<Dumbbell className="size-5" />} title="I miei esercizi" subtitle={counts.exercises ? `${counts.exercises} creati da te` : "Crea e gestisci i tuoi esercizi"} />
          <LinkRow href="/impostazioni/alimenti" icon={<UtensilsCrossed className="size-5" />} title="I miei alimenti" subtitle={counts.foods ? `${counts.foods} creati da te` : "Alimenti, piatti e ricette tuoi"} />
        </ul>
      </section>

      <section className="rounded-[24px] border bg-card p-4 shadow-card md:p-6">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold">
          <Database className="size-5 text-forest" /> I tuoi dati
        </h2>
        {storage.mode === "supabase" ? (
          <p className="mt-1 text-[14px] text-muted-foreground">Salvati in modo sicuro nel database privato (Supabase).</p>
        ) : (
          <p className={`mt-2 flex gap-2 rounded-xl px-3 py-2.5 text-[14px] ${storage.production ? "bg-warning-soft" : "bg-muted text-muted-foreground"}`}>
            {storage.production && <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
            {storage.production
              ? "Database non collegato: su questo server i dati potrebbero andare persi. Collega Supabase (vedi README)."
              : "Modalità locale: i dati sono salvati in un file su questo computer."}
          </p>
        )}
        <Button asChild variant="outline" className="mt-4">
          <a href="/api/backup" download>
            <Download /> Scarica backup
          </a>
        </Button>
      </section>

      <form action={signOutAction}>
        <Button type="submit" variant="outline" size="lg" className="w-full text-destructive">
          <LogOut /> Esci
        </Button>
      </form>
    </div>
  );
}

function LinkRow({ href, icon, title, subtitle }: { href: string; icon: React.ReactNode; title: string; subtitle: string }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 md:px-6">
        <span className="grid size-11 place-items-center rounded-xl bg-pale text-forest">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15.5px] font-semibold">{title}</span>
          <span className="block text-[13.5px] text-muted-foreground">{subtitle}</span>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" />
      </Link>
    </li>
  );
}
