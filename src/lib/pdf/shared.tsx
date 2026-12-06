import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import React from "react";
import { Font, StyleSheet, Text, View, Svg, Rect, Path } from "@react-pdf/renderer";
import type { Settings } from "@/lib/domain/types";

/* --------------------------------- fonts --------------------------------- */
export const FONT_DIR = path.join(process.cwd(), "src", "lib", "pdf", "fonts");

let fontsReady = false;
export function registerFonts() {
  if (fontsReady) return;
  Font.register({
    family: "Inter",
    fonts: [
      { src: path.join(FONT_DIR, "Inter_400Regular.ttf"), fontWeight: 400 },
      { src: path.join(FONT_DIR, "Inter_500Medium.ttf"), fontWeight: 500 },
      { src: path.join(FONT_DIR, "Inter_600SemiBold.ttf"), fontWeight: 600 },
      { src: path.join(FONT_DIR, "Inter_700Bold.ttf"), fontWeight: 700 },
    ],
  });
  // Italian names wrap on whole words.
  Font.registerHyphenationCallback((word) => [word]);
  fontsReady = true;
}

/* -------------------------------- palette -------------------------------- */
export const C = {
  forest: "#123E30",
  forest2: "#1B5541",
  primary: "#16834B",
  mint: "#8FD19E",
  sage: "#DDEBD9",
  pale: "#F0F6EB",
  tile: "#F3F6F3",
  text: "#17221D",
  muted: "#66756D",
  border: "#E3EAE5",
};

export const base = StyleSheet.create({
  page: { fontFamily: "Inter", fontSize: 10, color: C.text, paddingBottom: 56, backgroundColor: "#FFFFFF" },
  body: { paddingHorizontal: 36 },
  notes: { padding: 10, borderRadius: 8, backgroundColor: C.tile, fontSize: 9.5, lineHeight: 1.5 },
});

/** Today in Italian: "6 dicembre 2026". */
export const todayLabel = () => new Date().toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });

/** "Tonia · Personal trainer" and the contact line shown on documents. */
export function signature(s: Settings) {
  const name = [s.fullName, s.title].filter(Boolean).join(" · ");
  const contacts = [s.phone, s.email, s.instagram && (s.instagram.startsWith("@") ? s.instagram : `@${s.instagram}`)].filter(Boolean).join("   ");
  return { name, contacts };
}

/* -------------------------------- header --------------------------------- */
function Mark({ size = 26 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Rect width="32" height="32" rx="9" fill="#FFFFFF" fillOpacity={0.14} />
      <Path d="M9 9.5h14M16 9.5v14" stroke="#FFFFFF" strokeWidth={3.4} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

export interface InfoItem {
  label: string;
  value: string;
}

export function DocHeader({ kind, title, info, settings }: { kind: string; title: string; info: InfoItem[]; settings: Settings }) {
  const sig = signature(settings);
  return (
    <View style={{ backgroundColor: C.forest, paddingHorizontal: 36, paddingTop: 26, paddingBottom: 22, marginBottom: 18 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
          <Mark />
          <View>
            <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: 700, letterSpacing: 1.6 }}>TONIA</Text>
            <Text style={{ color: "#B9D3C4", fontSize: 7.5 }}>Allenamento & Alimentazione</Text>
          </View>
        </View>
        <Text style={{ color: "#B9D3C4", fontSize: 8 }}>{todayLabel()}</Text>
      </View>
      <Text style={{ color: C.mint, fontSize: 8.5, fontWeight: 600, letterSpacing: 1.2, marginTop: 20, textTransform: "uppercase" }}>{kind}</Text>
      <Text style={{ color: "#FFFFFF", fontSize: 22, fontWeight: 700, marginTop: 3 }}>{title}</Text>
      {info.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 18, rowGap: 4, marginTop: 8 }}>
          {info.map((i) => (
            <Text key={i.label} style={{ color: "#DDEBD9", fontSize: 9.5 }}>
              {i.label}: <Text style={{ color: "#FFFFFF", fontWeight: 600 }}>{i.value}</Text>
            </Text>
          ))}
        </View>
      )}
      <Text style={{ color: "#B9D3C4", fontSize: 8.5, marginTop: 12 }}>{sig.name}</Text>
    </View>
  );
}

export function DocFooter({ settings }: { settings: Settings }) {
  const sig = signature(settings);
  const left = settings.pdfFooter || [sig.name, sig.contacts].filter(Boolean).join("   ");
  return (
    <View fixed style={{ position: "absolute", bottom: 20, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderTopWidth: 0.6, borderTopColor: C.border, paddingTop: 6 }}>
      <Text style={{ fontSize: 7.5, color: C.muted, maxWidth: 440 }}>{left}</Text>
      <Text style={{ fontSize: 7.5, color: C.muted }} render={({ pageNumber, totalPages }) => `Pagina ${pageNumber} di ${totalPages}`} />
    </View>
  );
}

export function NotesBlock({ title, text }: { title: string; text: string }) {
  return (
    <View wrap={false} style={{ marginBottom: 14 }}>
      <Text style={{ fontSize: 9, fontWeight: 600, color: C.forest, marginBottom: 4 }}>{title}</Text>
      <Text style={base.notes}>{text}</Text>
    </View>
  );
}

/* --------------------------------- images -------------------------------- */
export type PdfImage = { data: Buffer; format: "png" | "jpg" };
const cache = new Map<string, Promise<PdfImage | null>>();

/** Loads bundled JPEG/PNG images from /public (exercise photos, food icons). Anything else is skipped. */
export function loadImage(url: string | null | undefined): Promise<PdfImage | null> {
  if (!url || !url.startsWith("/") || !/^\/(exercises|foods)\/[a-z0-9-]+\.(jpg|png)$/.test(url)) return Promise.resolve(null);
  if (!cache.has(url)) {
    cache.set(
      url,
      (async () => {
        try {
          const bytes = await fs.readFile(path.join(process.cwd(), "public", url.slice(1)));
          if (bytes[0] === 0xff && bytes[1] === 0xd8) return { data: bytes, format: "jpg" as const };
          if (bytes[0] === 0x89 && bytes[1] === 0x50) return { data: bytes, format: "png" as const };
          return null;
        } catch {
          return null;
        }
      })(),
    );
  }
  return cache.get(url)!;
}

/* -------------------------------- responses ------------------------------ */
export type ExportFormat = "pdf" | "png" | "jpg";

export function exportFilename(format: ExportFormat, ...parts: (string | null | undefined)[]) {
  const name =
    parts
      .filter(Boolean)
      .join(" - ")
      .replace(/[\\/:*?"<>|]+/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 110) || "Tonia";
  return `${name}.${format}`;
}

export function fileResponse(bytes: Buffer | Uint8Array, format: ExportFormat, filename: string, inline = false) {
  const ascii = filename.normalize("NFKD").replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "") || `tonia.${format}`;
  const type = format === "pdf" ? "application/pdf" : format === "jpg" ? "image/jpeg" : "image/png";
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
