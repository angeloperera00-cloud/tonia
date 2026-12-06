import "server-only";
import React from "react";
/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> has no alt attribute */
import { Document, Image, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { Exercise, Settings, WorkoutPlan } from "@/lib/domain/types";
import { dayName, daySubtitle, formatRest, sortDays, supersetInfo } from "@/lib/domain/workout";
import { C, base, DocFooter, DocHeader, NotesBlock, loadImage, registerFonts, type InfoItem, type PdfImage } from "./shared";

export interface WorkoutDoc {
  plan: WorkoutPlan;
  exercises: Exercise[];
  settings: Settings;
}

export function workoutInfo(plan: WorkoutPlan): InfoItem[] {
  return [
    plan.clientName && { label: "Cliente", value: plan.clientName },
    plan.goal && { label: "Obiettivo", value: plan.goal },
    plan.duration && { label: "Durata", value: plan.duration },
  ].filter(Boolean) as InfoItem[];
}

const COL = { thumb: 40, num: 46, rest: 54 };

export async function renderWorkoutPdf({ plan, exercises, settings }: WorkoutDoc): Promise<Buffer> {
  registerFonts();
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const days = sortDays(plan.days);
  const ids = [...new Set(days.flatMap((d) => d.exercises.map((e) => e.exerciseId)))];
  const images = new Map<string, PdfImage | null>(await Promise.all(ids.map(async (id) => [id, await loadImage(byId.get(id)?.imageUrls[0])] as const)));

  const doc = (
    <Document title={plan.name} author={settings.fullName} creator="Tonia">
      <Page size="A4" style={base.page}>
        <DocHeader kind="Scheda di allenamento" title={plan.name} info={workoutInfo(plan)} settings={settings} />
        <View style={base.body}>
          {plan.notes && <NotesBlock title="Note" text={plan.notes} />}
          {days.length === 0 && <Text style={{ color: C.muted }}>Questa scheda non contiene ancora giorni di allenamento.</Text>}
          {days.map((day, index) => {
            const ss = supersetInfo(day.exercises);
            const subtitle = daySubtitle(plan.dayMode, day);
            return (
              <View key={day.id} style={{ marginBottom: 16 }}>
                <View wrap={false} minPresenceAhead={60} style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", borderBottomWidth: 2, borderBottomColor: C.forest, paddingBottom: 5, marginBottom: 6 }}>
                  <Text style={{ fontSize: 14, fontWeight: 700, color: C.forest }}>
                    {dayName(plan.dayMode, day, index)}
                    {subtitle ? <Text style={{ fontWeight: 500, color: C.muted }}>{`  ·  ${subtitle}`}</Text> : null}
                  </Text>
                  <Text style={{ fontSize: 8.5, color: C.muted }}>{`${day.exercises.length} ${day.exercises.length === 1 ? "esercizio" : "esercizi"}`}</Text>
                </View>
                {day.notes && <Text style={{ ...base.notes, marginBottom: 6 }}>{day.notes}</Text>}
                {day.exercises.length > 0 && (
                  <View style={{ flexDirection: "row", paddingVertical: 3, paddingHorizontal: 4 }}>
                    <Text style={{ width: COL.thumb }} />
                    <Text style={{ flex: 1, fontSize: 7.5, color: C.muted, fontWeight: 600 }}>ESERCIZIO</Text>
                    <Text style={{ width: COL.num, fontSize: 7.5, color: C.muted, fontWeight: 600, textAlign: "center" }}>SERIE</Text>
                    <Text style={{ width: COL.num, fontSize: 7.5, color: C.muted, fontWeight: 600, textAlign: "center" }}>RIP.</Text>
                    <Text style={{ width: COL.num + 10, fontSize: 7.5, color: C.muted, fontWeight: 600, textAlign: "center" }}>PESO</Text>
                    <Text style={{ width: COL.rest, fontSize: 7.5, color: C.muted, fontWeight: 600, textAlign: "center" }}>RECUPERO</Text>
                  </View>
                )}
                {day.exercises.map((ex, i) => {
                  const def = byId.get(ex.exerciseId);
                  const img = images.get(ex.exerciseId);
                  const s = ss.get(ex.id);
                  return (
                    <View
                      key={ex.id}
                      wrap={false}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        paddingVertical: 5,
                        paddingHorizontal: 4,
                        borderBottomWidth: 0.6,
                        borderBottomColor: C.border,
                        borderLeftWidth: s ? 2.5 : 0,
                        borderLeftColor: C.primary,
                        backgroundColor: i % 2 ? "#FFFFFF" : "#FBFCFB",
                      }}
                    >
                      <View style={{ width: COL.thumb }}>
                        {img ? (
                          <Image src={{ data: img.data, format: img.format }} style={{ width: 32, height: 32, borderRadius: 6, objectFit: "cover" }} />
                        ) : (
                          <View style={{ width: 32, height: 32, borderRadius: 6, backgroundColor: C.pale, alignItems: "center", justifyContent: "center" }}>
                            <Text style={{ fontSize: 10, fontWeight: 700, color: C.forest }}>{i + 1}</Text>
                          </View>
                        )}
                      </View>
                      <View style={{ flex: 1, paddingRight: 6 }}>
                        <Text style={{ fontSize: 10, fontWeight: 600 }}>
                          {s ? <Text style={{ color: C.primary }}>{`${s.label}${s.index}  `}</Text> : null}
                          {def?.name ?? "Esercizio"}
                        </Text>
                        {ex.notes && <Text style={{ fontSize: 8.5, color: C.muted, marginTop: 1.5, lineHeight: 1.35 }}>{ex.notes}</Text>}
                      </View>
                      <Text style={{ width: COL.num, textAlign: "center", fontWeight: 700 }}>{ex.sets}</Text>
                      <Text style={{ width: COL.num, textAlign: "center", fontWeight: 700 }}>{ex.reps}</Text>
                      <Text style={{ width: COL.num + 10, textAlign: "center" }}>{ex.weight ?? "—"}</Text>
                      <Text style={{ width: COL.rest, textAlign: "center" }}>{formatRest(ex.restSeconds)}</Text>
                    </View>
                  );
                })}
              </View>
            );
          })}
          {days.some((d) => d.exercises.some((e) => e.supersetId)) && (
            <Text style={{ fontSize: 8, color: C.muted, marginTop: 2 }}>A1, A2…: superserie, esegui gli esercizi uno dopo l&apos;altro e recupera alla fine del giro.</Text>
          )}
        </View>
        <DocFooter settings={settings} />
      </Page>
    </Document>
  );
  return renderToBuffer(doc);
}
