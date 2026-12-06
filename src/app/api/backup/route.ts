import { NextResponse } from "next/server";
import { isSignedIn } from "@/lib/auth/session";
import { exportAll } from "@/lib/data/repo";

/** Full backup of Tonia's data (JSON). */
export async function GET() {
  if (!(await isSignedIn())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  const data = await exportAll();
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="tonia-backup-${date}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
