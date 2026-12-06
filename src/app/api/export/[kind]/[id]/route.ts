import { NextResponse } from "next/server";
import { isSignedIn } from "@/lib/auth/session";
import { getNutrition, getSettings, getWorkout, listExercises } from "@/lib/data/repo";
import { idSchema, nutritionPlanSchema, workoutPlanSchema } from "@/lib/domain/schemas";
import type { NutritionPlan, WorkoutPlan } from "@/lib/domain/types";
import { renderWorkoutPdf } from "@/lib/pdf/workout-pdf";
import { renderNutritionPdf } from "@/lib/pdf/nutrition-pdf";
import { renderNutritionImage, renderWorkoutImage } from "@/lib/pdf/image";
import { exportFilename, fileResponse, type ExportFormat } from "@/lib/pdf/shared";

export const maxDuration = 60;

const error = (message: string, status: number) => NextResponse.json({ error: message }, { status });
const formatOf = (url: URL): ExportFormat => {
  const f = url.searchParams.get("format");
  return f === "png" || f === "jpg" ? f : "pdf";
};

/**
 * GET  /api/export/{workout|nutrition}/{id}?format=pdf|png|jpg  → the saved plan
 * POST same URL, body = the plan as currently shown in the editor (exports match the screen
 *      even before autosave has finished).
 * &inline=1 opens a PDF in the browser instead of downloading it.
 */
async function handle(request: Request, ctx: RouteContext<"/api/export/[kind]/[id]">, body: unknown) {
  if (!(await isSignedIn())) return error("Sessione scaduta: accedi di nuovo.", 401);
  const { kind, id } = await ctx.params;
  if ((kind !== "workout" && kind !== "nutrition") || !idSchema.safeParse(id).success) return error("Non trovato", 404);
  const url = new URL(request.url);
  const format = formatOf(url);
  const inline = url.searchParams.get("inline") === "1" && format === "pdf";
  const settings = await getSettings();

  try {
    if (kind === "workout") {
      let plan: WorkoutPlan | null;
      if (body !== undefined) {
        const parsed = workoutPlanSchema.safeParse(body);
        if (!parsed.success || parsed.data.id !== id) return error("Dati della scheda non validi.", 400);
        plan = { ...parsed.data, createdAt: "", updatedAt: "" };
      } else plan = await getWorkout(id);
      if (!plan) return error("Scheda non trovata.", 404);
      const doc = { plan, exercises: await listExercises(), settings };
      const filename = exportFilename(format, "Scheda", plan.clientName, plan.name || "Scheda");
      const bytes = format === "pdf" ? await renderWorkoutPdf(doc) : await renderWorkoutImage(doc, format);
      return fileResponse(bytes, format, filename, inline);
    }
    let plan: NutritionPlan | null;
    if (body !== undefined) {
      const parsed = nutritionPlanSchema.safeParse(body);
      if (!parsed.success || parsed.data.id !== id) return error("Dati del piano non validi.", 400);
      plan = { ...parsed.data, createdAt: "", updatedAt: "" };
    } else plan = await getNutrition(id);
    if (!plan) return error("Piano non trovato.", 404);
    const doc = { plan, settings };
    const filename = exportFilename(format, "Piano alimentare", plan.clientName, plan.name || "Piano");
    const bytes = format === "pdf" ? await renderNutritionPdf(doc) : await renderNutritionImage(doc, format);
    return fileResponse(bytes, format, filename, inline);
  } catch (e) {
    console.error("[export]", e);
    return error("Impossibile creare il file. Riprova.", 500);
  }
}

export async function GET(request: Request, ctx: RouteContext<"/api/export/[kind]/[id]">) {
  return handle(request, ctx, undefined);
}

export async function POST(request: Request, ctx: RouteContext<"/api/export/[kind]/[id]">) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error("Dati non validi.", 400);
  }
  return handle(request, ctx, body);
}
