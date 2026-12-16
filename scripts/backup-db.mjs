// Creates a consistent hot backup of data/ibhan.db using SQLite VACUUM INTO
// and prunes backups older than 14 days.
// Usage: npm run backup:db
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const RETENTION_DAYS = 14;
const dbPath = path.resolve(process.cwd(), "data", "ibhan.db");
const backupDir = path.resolve(process.cwd(), "data", "backups");

if (!fs.existsSync(dbPath)) {
  console.error(`Database not found at ${dbPath}`);
  process.exit(1);
}

fs.mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const targetPath = path.join(backupDir, `ibhan-${stamp}.db`);

const db = new DatabaseSync(dbPath, { readOnly: true });
try {
  const escaped = targetPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escaped}'`);
} finally {
  db.close();
}

const cutoffMs = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
let pruned = 0;
for (const file of fs.readdirSync(backupDir)) {
  if (!file.startsWith("ibhan-") || !file.endsWith(".db")) continue;
  const full = path.join(backupDir, file);
  const stat = fs.statSync(full);
  if (stat.mtimeMs < cutoffMs) {
    fs.unlinkSync(full);
    pruned++;
  }
}

const sizeKb = (fs.statSync(targetPath).size / 1024).toFixed(1);
console.log(`Backup created: ${targetPath} (${sizeKb} KB). Pruned ${pruned} old backup(s).`);
