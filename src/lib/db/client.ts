import { mkdirSync } from "node:fs";
import path from "node:path";
import { applySchema } from "./schema";
import { seedGuides } from "./seedGuides";
import { seedUsers } from "./seedUsers";

export interface SqlStatement {
  run: (...params: unknown[]) => { changes: number | bigint; lastInsertRowid: number | bigint };
  get: (...params: unknown[]) => Record<string, unknown> | undefined;
  all: (...params: unknown[]) => Array<Record<string, unknown>>;
}

export interface SqliteDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqlStatement;
  close: () => void;
}

interface BuiltinSqliteModule {
  DatabaseSync: new (filename: string) => SqliteDatabase;
}

declare global {
  var __ibhanDb: SqliteDatabase | undefined;
}

function loadSqliteModule(): BuiltinSqliteModule {
  const getBuiltin = (
    process as unknown as {
      getBuiltinModule?: (name: string) => BuiltinSqliteModule | undefined;
    }
  ).getBuiltinModule;

  const builtin = getBuiltin?.("node:sqlite");
  if (builtin) {
    return builtin;
  }

  // Fallback for Node contexts without getBuiltinModule
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("node:sqlite") as BuiltinSqliteModule;
}

export function getDb(): SqliteDatabase {
  if (globalThis.__ibhanDb) {
    return globalThis.__ibhanDb;
  }

  const dbPath =
    process.env.DATABASE_PATH?.trim() ||
    path.join(process.cwd(), "data", "ibhan.db");

  if (dbPath !== ":memory:") {
    mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const { DatabaseSync } = loadSqliteModule();
  const db = new DatabaseSync(dbPath);

  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");

  applySchema(db);
  seedGuides(db);
  seedUsers(db);

  globalThis.__ibhanDb = db;
  return db;
}
