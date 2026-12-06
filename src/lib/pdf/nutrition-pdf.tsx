import "server-only";
import React from "react";
/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> has no alt attribute */
import { Document, Image, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { NutritionPlan, Settings } from "@/lib/domain/types";
import { daySummary, formatAmount, hasNutrition, nutritionDayName, planDays, slotEntries } from "@/lib/domain/nutrition";
import { C, base, DocFooter, DocHeader, NotesBlock, loadImage, registerFonts, type InfoItem, type PdfImage } from "./shared";

export interface NutritionDoc {
  plan: NutritionPlan;
  settings: Settings;
}

const n0 = (v: number) => Math.round(v).toLocaleString("it-IT");

export function nutritionInfo(plan: NutritionPlan): InfoItem[] {
  const t = plan.targets;
  const target = [t.kcal !== null && `${n0(t.kcal)} kcal`, t.protein !== null && `P ${n0(t.protein)} g`, t.carbs !== null && `C ${n0(t.carbs)} g`, t.fat !== null && `G ${n0(t.fat)} g`].filter(Boolean).join(" · ");
  return [
    plan.clientName && { label: "Cliente", value: plan.clientName },
    plan.goal && { label: "Obiettivo", value: plan.goal },
    target && { label: "Obiettivo giornaliero", value: target },
  ].filter(Boolean) as InfoItem[];
}

/** Days with at least one food, in order. */
export function filledDays(plan: NutritionPlan) {
  return planDays(plan.dayMode).filter((d) => plan.meals.some((m) => m.day === d));
}

export async function renderNutritionPdf({ plan, settings }: NutritionDoc): Promise<Buffer> {
  registerFonts();
  const days = filledDays(plan);
  const showNutrition = plan.meals.some((m) => m.kcal !== null);
  const urls = [...new Set(plan.meals.map((m) => m.imageUrl).filter((u): u is string => Boolean(u)))];
  const images = new Map<string, PdfImage | null>(await Promise.all(urls.map(async (u) => [u, await loadImage(u)] as const)));

  const doc = (
    <Document title={plan.name} author={settings.fullName} creator="Tonia">
      <Page size="A4" style={base.page}>
        <DocHeader kind="Piano alimentare" title={plan.name} info={nutritionInfo(plan)} settings={settings} />
        <View style={base.body}>
          {plan.notes && <NotesBlock title="Note" text={plan.notes} />}
          {days.length === 0 && <Text style={{ color: C.muted }}>Questo piano non contiene ancora alimenti.</Text>}
          {days.map((day) => {
            const sum = daySummary(plan.meals, day);
            return (
              <View key={day} style={{ marginBottom: 16 }}>
                <View wrap={false} minPresenceAhead={60} style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", borderBottomWidth: 2, borderBottomColor: C.forest, paddingBottom: 5, marginBottom: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: 700, color: C.forest }}>{nutritionDayName(plan.dayMode, day)}</Text>
                  {showNutrition && hasNutrition(sum) && (
                    <Text style={{ fontSize: 8.5, color: C.muted }}>{`${n0(sum.kcal)} kcal · P ${n0(sum.protein)} g · C ${n0(sum.carbs)} g · G ${n0(sum.fat)} g`}</Text>
                  )}
                </View>
                {plan.slots.map((slot) => {
                  const entries = slotEntries(plan.meals, day, slot.id);
                  if (!entries.length) return null;
                  return (
                    <View key={slot.id} wrap={false} style={{ marginBottom: 8, borderRadius: 8, borderWidth: 0.6, borderColor: C.border }}>
                      <View style={{ backgroundColor: C.pale, paddingVertical: 5, paddingHorizontal: 10, borderTopLeftRadius: 8, borderTopRightRadius: 8 }}>
                        <Text style={{ fontSize: 10, fontWeight: 700, color: C.forest }}>{slot.label}</Text>
                      </View>
                      {entries.map((m, i) => {
                        const img = m.imageUrl ? images.get(m.imageUrl) : null;
                        const amount = formatAmount(m.amount, m.unit);
                        return (
                          <View key={m.id} style={{ flexDirection: "row", gap: 8, paddingVertical: 6, paddingHorizontal: 10, borderTopWidth: i ? 0.6 : 0, borderTopColor: C.border }}>
                            {img ? <Image src={{ data: img.data, format: img.format }} style={{ width: 20, height: 20 }} /> : <View style={{ width: 20 }} />}
                            <View style={{ flex: 1 }}>
                              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                                <Text style={{ fontSize: 10, fontWeight: 600, flex: 1 }}>{m.name}</Text>
                                <Text style={{ fontSize: 10, fontWeight: 600 }}>
                                  {amount ?? ""}
                                  {showNutrition && m.kcal !== null ? <Text style={{ fontWeight: 400, color: C.muted }}>{`   ${n0(m.kcal)} kcal`}</Text> : null}
                                </Text>
                              </View>
                              {m.alternatives && <Text style={{ fontSize: 8.5, color: C.primary, marginTop: 2 }}>{`Oppure: ${m.alternatives}`}</Text>}
                              {m.notes && <Text style={{ fontSize: 8.5, color: C.muted, marginTop: 2, lineHeight: 1.35 }}>{m.notes}</Text>}
                              {m.preparation && <Text style={{ fontSize: 8.5, color: C.text, marginTop: 2, lineHeight: 1.35 }}>{`Preparazione: ${m.preparation}`}</Text>}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  );
                })}
              </View>
            );
          })}
          {showNutrition && <Text style={{ fontSize: 7.5, color: C.muted }}>Valori nutrizionali indicativi.</Text>}
        </View>
        <DocFooter settings={settings} />
      </Page>
    </Document>
  );
  return renderToBuffer(doc);
}
