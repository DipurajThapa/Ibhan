// Creates a consistent hot backup of data/ibhan.db using SQLite VACUUM INTO
// and prunes backups older than 14 days.
// Usage: npm run backup:db
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const RETENTION_DAYS = 14;
if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
const dbPath = path.resolve(process.env.DATABASE_PATH?.trim() || "data/ibhan.db");
const backupDir = path.join(path.dirname(dbPath), "backups");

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

const uploadsDir = path.join(path.dirname(dbPath), "uploads");
let uploadsCopied = 0;
if (fs.existsSync(uploadsDir)) {
  const uploadFiles = fs.readdirSync(uploadsDir);
  if (uploadFiles.length > 0) {
    const uploadsBackupDir = path.join(backupDir, `uploads-${stamp}`);
    fs.cpSync(uploadsDir, uploadsBackupDir, { recursive: true });
    uploadsCopied = uploadFiles.length;
  }
}

const cutoffMs = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
let pruned = 0;
for (const file of fs.readdirSync(backupDir)) {
  const full = path.join(backupDir, file);
  const stat = fs.statSync(full);
  if (file.startsWith("ibhan-") && file.endsWith(".db") && stat.mtimeMs < cutoffMs) {
    fs.unlinkSync(full);
    pruned++;
  } else if (file.startsWith("uploads-") && stat.isDirectory() && stat.mtimeMs < cutoffMs) {
    fs.rmSync(full, { recursive: true, force: true });
    pruned++;
  }
}

const stat = fs.statSync(targetPath);
const manifest = {
  createdAt: new Date().toISOString(),
  dbBackupFile: path.basename(targetPath),
  sizeBytes: stat.size,
  uploadsCopied,
};
fs.writeFileSync(path.join(backupDir, "latest-backup.json"), JSON.stringify(manifest, null, 2));

const sizeKb = (stat.size / 1024).toFixed(1);
console.log(
  `Backup created: ${targetPath} (${sizeKb} KB, ${uploadsCopied} upload file(s)). Pruned ${pruned} old backup(s).`
);
