import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import React from "react";
import { ImageResponse } from "next/og";
import { dayName, daySubtitle, formatRest, sortDays, supersetInfo } from "@/lib/domain/workout";
import { daySummary, formatAmount, hasNutrition, nutritionDayName, slotEntries } from "@/lib/domain/nutrition";
import { C, FONT_DIR, loadImage, signature, todayLabel, type InfoItem, type PdfImage } from "./shared";
import { workoutInfo, type WorkoutDoc } from "./workout-pdf";
import { filledDays, nutritionInfo, type NutritionDoc } from "./nutrition-pdf";
import type { Settings } from "@/lib/domain/types";

/* eslint-disable @next/next/no-img-element -- Satori renders plain <img> */
/* Share-friendly images (PNG/JPG, 1080 px wide: readable on a phone) rendered with next/og. */

export type ImageFormat = "png" | "jpg";
const WIDTH = 1080;

let fonts: Promise<{ name: string; data: ArrayBuffer; weight: 400 | 600 | 700; style: "normal" }[]> | null = null;
function loadFonts() {
  fonts ??= (async () => {
    const read = async (file: string) => {
      const b = await fs.readFile(path.join(FONT_DIR, file));
      return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
    };
    return [
      { name: "Inter", data: await read("Inter_400Regular.ttf"), weight: 400 as const, style: "normal" as const },
      { name: "Inter", data: await read("Inter_600SemiBold.ttf"), weight: 600 as const, style: "normal" as const },
      { name: "Inter", data: await read("Inter_700Bold.ttf"), weight: 700 as const, style: "normal" as const },
    ];
  })();
  return fonts;
}

const dataUri = (img: PdfImage | null | undefined) => (img ? `data:image/${img.format === "jpg" ? "jpeg" : "png"};base64,${img.data.toString("base64")}` : null);

/** Renders at a generous height, trims the empty bottom, then encodes PNG or JPG. */
async function encode(node: React.ReactElement, estimatedHeight: number, format: ImageFormat): Promise<Buffer> {
  const height = Math.min(16000, Math.max(900, Math.round(estimatedHeight * 1.3 + 320)));
  const res = new ImageResponse(node, { width: WIDTH, height, fonts: await loadFonts() });
  const png = Buffer.from(await res.arrayBuffer());
  const sharp = (await import("sharp")).default;
  const trimmed = await sharp(png).trim({ background: "#ffffff", threshold: 4 }).toBuffer();
  const out = sharp(trimmed).extend({ bottom: 44, background: "#ffffff" }).flatten({ background: "#ffffff" });
  return format === "jpg" ? out.jpeg({ quality: 90, mozjpeg: true }).toBuffer() : out.png({ compressionLevel: 9 }).toBuffer();
}

const row = { display: "flex" } as const;

function Header({ kind, title, info, settings }: { kind: string; title: string; info: InfoItem[]; settings: Settings }) {
  const sig = signature(settings);
  return (
    <div style={{ display: "flex", flexDirection: "column", backgroundColor: C.forest, padding: "44px 56px 40px", width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", width: 52, height: 52, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center", color: "#FFFFFF", fontSize: 30, fontWeight: 700 }}>T</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", color: "#FFFFFF", fontSize: 26, fontWeight: 700, letterSpacing: 4 }}>TONIA</div>
            <div style={{ display: "flex", color: "#B9D3C4", fontSize: 17 }}>Allenamento & Alimentazione</div>
          </div>
        </div>
        <div style={{ display: "flex", color: "#B9D3C4", fontSize: 17 }}>{todayLabel()}</div>
      </div>
      <div style={{ display: "flex", color: C.mint, fontSize: 18, fontWeight: 600, letterSpacing: 2.5, marginTop: 36 }}>{kind.toUpperCase()}</div>
      <div style={{ display: "flex", color: "#FFFFFF", fontSize: 50, fontWeight: 700, marginTop: 6, lineHeight: 1.1 }}>{title}</div>
      {info.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 28px", marginTop: 14 }}>
          {info.map((i) => (
            <div key={i.label} style={{ display: "flex", color: "#DDEBD9", fontSize: 21 }}>
              {i.label}:&nbsp;<span style={{ color: "#FFFFFF", fontWeight: 600 }}>{i.value}</span>
            </div>
          ))}
        </div>
      )}
      <div style={{ display: "flex", color: "#B9D3C4", fontSize: 18, marginTop: 18 }}>{sig.name}</div>
    </div>
  );
}

function Notes({ text }: { text: string }) {
  return <div style={{ display: "flex", marginTop: 4, marginBottom: 10, backgroundColor: C.tile, borderRadius: 16, padding: "16px 20px", fontSize: 20, color: C.text, lineHeight: 1.45 }}>{text}</div>;
}

function Footer({ settings }: { settings: Settings }) {
  const sig = signature(settings);
  const text = settings.pdfFooter || [sig.name, sig.contacts].filter(Boolean).join("   ");
  return <div style={{ display: "flex", color: C.muted, fontSize: 17, padding: "30px 56px 0", width: "100%" }}>{text}</div>;
}

/* ------------------------------------ workout ------------------------------------ */
export async function renderWorkoutImage({ plan, exercises, settings }: WorkoutDoc, format: ImageFormat) {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const days = sortDays(plan.days);
  const ids = [...new Set(days.flatMap((d) => d.exercises.map((x) => x.exerciseId)))];
  const thumbs = new Map(await Promise.all(ids.map(async (id) => [id, dataUri(await loadImage(byId.get(id)?.imageUrls[0]))] as const)));
  let height = 420 + (plan.notes ? 140 : 0);

  const node = (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", backgroundColor: "#FFFFFF", fontFamily: "Inter" }}>
      <Header kind="Scheda di allenamento" title={plan.name} info={workoutInfo(plan)} settings={settings} />
      <div style={{ display: "flex", flexDirection: "column", padding: "30px 56px 0" }}>
        {plan.notes && <Notes text={plan.notes} />}
        {days.map((day, index) => {
          const ss = supersetInfo(day.exercises);
          const subtitle = daySubtitle(plan.dayMode, day);
          height += 110 + day.exercises.length * 122 + (day.notes ? 100 : 0);
          return (
            <div key={day.id} style={{ display: "flex", flexDirection: "column", marginTop: 26 }}>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", borderBottom: `3px solid ${C.forest}`, paddingBottom: 10 }}>
                <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: C.forest }}>
                  {dayName(plan.dayMode, day, index)}
                  {subtitle && <span style={{ color: C.muted, fontWeight: 600, marginLeft: 12 }}>· {subtitle}</span>}
                </div>
                <div style={{ display: "flex", fontSize: 18, color: C.muted }}>{`${day.exercises.length} ${day.exercises.length === 1 ? "esercizio" : "esercizi"}`}</div>
              </div>
              {day.notes && <div style={{ display: "flex", marginTop: 12 }}>{<Notes text={day.notes} />}</div>}
              {day.exercises.map((ex, i) => {
                const def = byId.get(ex.exerciseId);
                const thumb = thumbs.get(ex.exerciseId);
                const s = ss.get(ex.id);
                return (
                  <div key={ex.id} style={{ display: "flex", alignItems: "center", gap: 20, padding: "16px 0 16px 14px", borderBottom: `1.5px solid ${C.border}`, borderLeft: s ? `5px solid ${C.primary}` : "5px solid transparent" }}>
                    {thumb ? (
                      <img src={thumb} width={84} height={84} style={{ borderRadius: 16, objectFit: "cover" }} alt="" />
                    ) : (
                      <div style={{ display: "flex", width: 84, height: 84, borderRadius: 16, backgroundColor: C.pale, alignItems: "center", justifyContent: "center", fontSize: 30, fontWeight: 700, color: C.forest }}>{i + 1}</div>
                    )}
                    <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, flexBasis: 0 }}>
                      <div style={{ display: "flex", fontSize: 25, fontWeight: 600, color: C.text }}>
                        {s && <span style={{ color: C.primary, marginRight: 10 }}>{`${s.label}${s.index}`}</span>}
                        {def?.name ?? "Esercizio"}
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
                        <div style={{ ...row, backgroundColor: C.pale, color: C.forest, borderRadius: 999, padding: "5px 14px", fontSize: 19, fontWeight: 700 }}>{`${ex.sets} × ${ex.reps}`}</div>
                        {ex.weight && <div style={{ ...row, backgroundColor: C.tile, borderRadius: 999, padding: "5px 14px", fontSize: 19 }}>{ex.weight}</div>}
                        <div style={{ ...row, backgroundColor: C.tile, borderRadius: 999, padding: "5px 14px", fontSize: 19 }}>{`Recupero ${formatRest(ex.restSeconds)}`}</div>
                      </div>
                      {ex.notes && <div style={{ display: "flex", marginTop: 8, fontSize: 18, color: C.muted, lineHeight: 1.35 }}>{ex.notes}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <Footer settings={settings} />
    </div>
  );
  return encode(node, height, format);
}

/* ----------------------------------- nutrition ----------------------------------- */
export async function renderNutritionImage({ plan, settings }: NutritionDoc, format: ImageFormat) {
  const days = filledDays(plan);
  const showNutrition = plan.meals.some((m) => m.kcal !== null);
  const urls = [...new Set(plan.meals.map((m) => m.imageUrl).filter((u): u is string => Boolean(u)))];
  const icons = new Map(await Promise.all(urls.map(async (u) => [u, dataUri(await loadImage(u))] as const)));
  let height = 420 + (plan.notes ? 140 : 0);

  const node = (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", backgroundColor: "#FFFFFF", fontFamily: "Inter" }}>
      <Header kind="Piano alimentare" title={plan.name} info={nutritionInfo(plan)} settings={settings} />
      <div style={{ display: "flex", flexDirection: "column", padding: "30px 56px 0" }}>
        {plan.notes && <Notes text={plan.notes} />}
        {days.map((day) => {
          const sum = daySummary(plan.meals, day);
          height += 110;
          return (
            <div key={day} style={{ display: "flex", flexDirection: "column", marginTop: 26 }}>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", borderBottom: `3px solid ${C.forest}`, paddingBottom: 10, marginBottom: 14 }}>
                <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: C.forest }}>{nutritionDayName(plan.dayMode, day)}</div>
                {showNutrition && hasNutrition(sum) && <div style={{ display: "flex", fontSize: 19, color: C.muted }}>{`${Math.round(sum.kcal)} kcal`}</div>}
              </div>
              {plan.slots.map((slot) => {
                const entries = slotEntries(plan.meals, day, slot.id);
                if (!entries.length) return null;
                height += 80;
                return (
                  <div key={slot.id} style={{ display: "flex", flexDirection: "column", marginBottom: 14, border: `1.5px solid ${C.border}`, borderRadius: 20 }}>
                    <div style={{ display: "flex", backgroundColor: C.pale, padding: "12px 22px", fontSize: 22, fontWeight: 700, color: C.forest, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>{slot.label}</div>
                    {entries.map((m, i) => {
                      const icon = m.imageUrl ? icons.get(m.imageUrl) : null;
                      const amount = formatAmount(m.amount, m.unit);
                      height += 80 + (m.alternatives ? 34 : 0) + (m.notes ? 34 : 0) + (m.preparation ? 50 : 0);
                      return (
                        <div key={m.id} style={{ display: "flex", gap: 16, padding: "14px 22px", borderTop: i ? `1.5px solid ${C.border}` : "none" }}>
                          {icon ? <img src={icon} width={40} height={40} alt="" /> : <div style={{ display: "flex", width: 40 }} />}
                          <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, flexBasis: 0 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
                              <div style={{ display: "flex", fontSize: 23, fontWeight: 600, flexGrow: 1, flexBasis: 0 }}>{m.name}</div>
                              <div style={{ display: "flex", fontSize: 22, fontWeight: 600 }}>{amount ?? ""}</div>
                            </div>
                            {m.alternatives && <div style={{ display: "flex", fontSize: 19, color: C.primary, marginTop: 4 }}>{`Oppure: ${m.alternatives}`}</div>}
                            {m.notes && <div style={{ display: "flex", fontSize: 19, color: C.muted, marginTop: 4 }}>{m.notes}</div>}
                            {m.preparation && <div style={{ display: "flex", fontSize: 19, color: C.text, marginTop: 4, lineHeight: 1.35 }}>{`Preparazione: ${m.preparation}`}</div>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <Footer settings={settings} />
    </div>
  );
  return encode(node, height, format);
}
