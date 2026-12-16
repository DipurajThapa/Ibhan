import { mkdirSync } from "node:fs";
import path from "node:path";
import { applySchema } from "./schema";
import { seedArticles } from "./seedArticles";
import { seedRentalListings } from "./seedRentalListings";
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

function databasePath(): string {
  return (
    process.env.DATABASE_PATH?.trim() ||
    path.join(process.cwd(), "data", "ibhan.db")
  );
}

let txDepth = 0;

/** Saves everything or nothing; re-entrant via SQLite SAVEPOINT when already in a transaction. */
export function inTransaction<T>(work: () => T): T {
  const db = getDb();
  if (txDepth > 0) {
    const sp = `sp_${txDepth}`;
    txDepth++;
    db.exec(`SAVEPOINT ${sp}`);
    try {
      const result = work();
      db.exec(`RELEASE SAVEPOINT ${sp}`);
      return result;
    } catch (error) {
      db.exec(`ROLLBACK TO SAVEPOINT ${sp}`);
      db.exec(`RELEASE SAVEPOINT ${sp}`);
      throw error;
    } finally {
      txDepth--;
    }
  }

  txDepth++;
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  } finally {
    txDepth--;
  }
}

/** Resident photos sit beside the database, so one persistent disk keeps both. */
export function uploadsDirectory(): string {
  return path.join(path.dirname(databasePath()), "uploads");
}

export function getDb(): SqliteDatabase {
  if (globalThis.__ibhanDb) {
    return globalThis.__ibhanDb;
  }

  const dbPath = databasePath();

  if (dbPath !== ":memory:") {
    mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const { DatabaseSync } = loadSqliteModule();
  const db = new DatabaseSync(dbPath);

  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");

  applySchema(db);
  seedArticles(db);
  seedUsers(db);
  seedRentalListings(db);

  globalThis.__ibhanDb = db;
  return db;
}
