import { demoWorkspace } from "./demo-data";
import type { WorkspaceData } from "./types";

type WorkspaceRow = {
  payload: string;
  version: number;
  updated_at: string;
};

const createWorkspaceTable = `CREATE TABLE IF NOT EXISTS workspace_state (
  owner_key TEXT PRIMARY KEY NOT NULL,
  payload TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`;

async function getBinding() {
  try {
    const { env } = await import("cloudflare:workers");
    return (env as unknown as { DB?: D1Database }).DB || null;
  } catch {
    return null;
  }
}

export function getOwnerKey(request: Request) {
  return request.headers.get("oai-authenticated-user-email")?.trim().toLowerCase() || "pink-paws-owner";
}

async function ensureWorkspaceTable(db: D1Database) {
  await db.prepare(createWorkspaceTable).run();
}

async function getPortableFile(ownerKey: string) {
  const [{ mkdir }, path] = await Promise.all([import("node:fs/promises"), import("node:path")]);
  const dataDirectory = process.env.DATA_DIR || path.join(process.cwd(), ".data");
  await mkdir(dataDirectory, { recursive: true });
  const safeOwner = ownerKey.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 80) || "owner";
  return path.join(dataDirectory, `${safeOwner}-workspace.json`);
}

async function readPortableWorkspace(ownerKey: string) {
  const { readFile, writeFile } = await import("node:fs/promises");
  const file = await getPortableFile(ownerKey);
  try {
    return JSON.parse(await readFile(file, "utf8")) as {
      data: WorkspaceData;
      version: number;
      updatedAt: string;
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    const initial = { data: demoWorkspace, version: 1, updatedAt: new Date().toISOString() };
    await writeFile(file, JSON.stringify(initial), "utf8");
    return initial;
  }
}

async function savePortableWorkspace(ownerKey: string, data: WorkspaceData) {
  const { rename, writeFile } = await import("node:fs/promises");
  const current = await readPortableWorkspace(ownerKey);
  const next = { data, version: current.version + 1, updatedAt: new Date().toISOString() };
  const file = await getPortableFile(ownerKey);
  const temporaryFile = `${file}.${crypto.randomUUID()}.tmp`;
  await writeFile(temporaryFile, JSON.stringify(next), "utf8");
  await rename(temporaryFile, file);
  return next;
}

export async function readWorkspace(ownerKey: string) {
  const db = await getBinding();
  if (!db) return readPortableWorkspace(ownerKey);
  await ensureWorkspaceTable(db);

  let row = await db
    .prepare("SELECT payload, version, updated_at FROM workspace_state WHERE owner_key = ?")
    .bind(ownerKey)
    .first<WorkspaceRow>();

  if (!row) {
    const payload = JSON.stringify(demoWorkspace);
    await db
      .prepare("INSERT OR IGNORE INTO workspace_state (owner_key, payload, version) VALUES (?, ?, 1)")
      .bind(ownerKey, payload)
      .run();
    row = await db
      .prepare("SELECT payload, version, updated_at FROM workspace_state WHERE owner_key = ?")
      .bind(ownerKey)
      .first<WorkspaceRow>();
  }

  if (!row) throw new Error("The workspace could not be initialized.");

  return {
    data: JSON.parse(row.payload) as WorkspaceData,
    version: row.version,
    updatedAt: row.updated_at,
  };
}

export async function saveWorkspace(ownerKey: string, data: WorkspaceData) {
  const db = await getBinding();
  if (!db) return savePortableWorkspace(ownerKey, data);
  await ensureWorkspaceTable(db);
  const payload = JSON.stringify(data);

  await db
    .prepare(`INSERT INTO workspace_state (owner_key, payload, version, updated_at)
      VALUES (?, ?, 1, CURRENT_TIMESTAMP)
      ON CONFLICT(owner_key) DO UPDATE SET
        payload = excluded.payload,
        version = workspace_state.version + 1,
        updated_at = CURRENT_TIMESTAMP`)
    .bind(ownerKey, payload)
    .run();

  return readWorkspace(ownerKey);
}

export function isWorkspaceData(value: unknown): value is WorkspaceData {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<WorkspaceData>;
  return (
    Array.isArray(data.items) &&
    Array.isArray(data.transactions) &&
    Array.isArray(data.buyers) &&
    Array.isArray(data.sources) &&
    !!data.settings &&
    typeof data.settings.businessName === "string"
  );
}
