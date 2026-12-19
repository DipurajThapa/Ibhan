// Builds against a throwaway SQLite file so a verification build never touches data/ibhan.db.
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "ibhan-build-"));
const env = { ...process.env, DATABASE_PATH: path.join(dir, "build.db") };
const result = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { stdio: "inherit", env });
process.exit(result.status ?? 1);
