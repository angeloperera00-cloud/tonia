import "server-only";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { DataMode } from "@/lib/domain/types";

/*
 * Minimal document store: every record (a plan, a custom exercise or food, the settings) is one
 * JSON document in a collection.
 *  - Supabase (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY): table public.tonia_documents, reached
 *    only from the server with the service role (RLS on, no public policies).
 *  - Otherwise a local JSON file (.data/tonia.json): for development on a computer. It is NOT
 *    persistent on serverless hosting such as Vercel.
 */
export type Collection = "settings" | "exercise" | "food" | "workout" | "nutrition";

export interface DocStore {
  mode: DataMode;
  all<T>(collection: Collection): Promise<T[]>;
  get<T>(collection: Collection, id: string): Promise<T | null>;
  put<T extends object>(collection: Collection, id: string, data: T): Promise<void>;
  remove(collection: Collection, id: string): Promise<void>;
}

export class StoreError extends Error {}

/* ------------------------------------ Supabase ----------------------------------- */
const TABLE = "tonia_documents";

function supabaseStore(sb: SupabaseClient): DocStore {
  const fail = (context: string, error: { message: string; code?: string } | null): never => {
    console.error(`[store] ${context}`, error);
    throw new StoreError(
      error?.code === "42P01" || error?.code === "PGRST205"
        ? "Database non inizializzato: esegui la migrazione di Supabase (vedi README)."
        : "Impossibile salvare o leggere i dati. Controlla la connessione e riprova.",
    );
  };
  return {
    mode: "supabase",
    async all<T>(collection: Collection) {
      const { data, error } = await sb.from(TABLE).select("data").eq("collection", collection);
      if (error) fail(`all ${collection}`, error);
      return (data ?? []).map((r) => r.data as T);
    },
    async get<T>(collection: Collection, id: string) {
      const { data, error } = await sb.from(TABLE).select("data").eq("collection", collection).eq("id", id).maybeSingle();
      if (error) fail(`get ${collection}`, error);
      return (data?.data as T) ?? null;
    },
    async put(collection, id, data) {
      const { error } = await sb.from(TABLE).upsert({ collection, id, data, updated_at: new Date().toISOString() }, { onConflict: "collection,id" });
      if (error) fail(`put ${collection}`, error);
    },
    async remove(collection, id) {
      const { error } = await sb.from(TABLE).delete().eq("collection", collection).eq("id", id);
      if (error) fail(`remove ${collection}`, error);
    },
  };
}

/* ----------------------------------- local file ---------------------------------- */
type FileDb = Record<Collection, Record<string, unknown>>;
const emptyDb = (): FileDb => ({ settings: {}, exercise: {}, food: {}, workout: {}, nutrition: {} });

type FileState = { dir: Promise<string> | null; db: FileDb | null; mtimeMs: number; queue: Promise<unknown> };
const g = globalThis as unknown as { __toniaFile?: FileState };
const fileState: FileState = (g.__toniaFile ??= { dir: null, db: null, mtimeMs: 0, queue: Promise.resolve() });
const unique = () => `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}`;

/** Writable folder for local data (TONIA_DATA_DIR, ./.data, or the system temp folder). */
export function localDataDir(): Promise<string> {
  if (!fileState.dir) {
    fileState.dir = (async () => {
      const candidates = [process.env.TONIA_DATA_DIR, path.join(process.cwd(), ".data"), path.join(os.tmpdir(), "tonia-data")].filter((d): d is string => Boolean(d));
      for (const dir of candidates) {
        try {
          await fs.mkdir(dir, { recursive: true });
          const probe = path.join(dir, `.probe-${unique()}`);
          await fs.writeFile(probe, "ok");
          await fs.unlink(probe);
          return dir;
        } catch {
          // read-only (serverless bundle): try the next one
        }
      }
      throw new StoreError("Nessuna cartella scrivibile per salvare i dati.");
    })();
    fileState.dir.catch(() => (fileState.dir = null));
  }
  return fileState.dir;
}

async function dbFile() {
  return path.join(await localDataDir(), "tonia.json");
}

async function load(): Promise<FileDb> {
  const file = await dbFile();
  try {
    const stat = await fs.stat(file);
    if (fileState.db && stat.mtimeMs === fileState.mtimeMs) return fileState.db;
    const parsed = JSON.parse(await fs.readFile(file, "utf8")) as Partial<FileDb>;
    fileState.db = { ...emptyDb(), ...parsed };
    fileState.mtimeMs = stat.mtimeMs;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    fileState.db = emptyDb();
  }
  return fileState.db;
}

/** Serialized, atomic write (temp file + rename). */
function write(mutate: (db: FileDb) => void): Promise<void> {
  const run = fileState.queue.then(async () => {
    const db = structuredClone(await load());
    mutate(db);
    const file = await dbFile();
    const tmp = `${file}.${unique()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(db));
    await fs.rename(tmp, file);
    fileState.db = db;
    fileState.mtimeMs = (await fs.stat(file)).mtimeMs;
  });
  fileState.queue = run.catch(() => undefined);
  return run;
}

const fileStore: DocStore = {
  mode: "local",
  async all<T>(collection: Collection) {
    return Object.values((await load())[collection]) as T[];
  },
  async get<T>(collection: Collection, id: string) {
    return ((await load())[collection][id] as T) ?? null;
  },
  put: (collection, id, data) => write((db) => void (db[collection][id] = data)),
  remove: (collection, id) => write((db) => void delete db[collection][id]),
};

/* ------------------------------------- choice ------------------------------------ */
export function supabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

const gs = globalThis as unknown as { __toniaStore?: DocStore };

export function getStore(): DocStore {
  if (!gs.__toniaStore) {
    const cfg = supabaseConfig();
    gs.__toniaStore = cfg
      ? supabaseStore(createClient(cfg.url, cfg.key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (u, i) => fetch(u, { ...i, cache: "no-store" }) } }))
      : fileStore;
  }
  return gs.__toniaStore;
}
