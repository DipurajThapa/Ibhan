import { SqliteSubmissionRepository } from "./sqliteSubmissionRepository";
import type { SubmissionRepository } from "./types";

/**
 * Active submission repository.
 * Uses SQLite (`data/ibhan.db`) as the system of record and mirrors to
 * Google Sheets / Drive when GOOGLE_APPS_SCRIPT_WEBHOOK_URL is configured.
 * Swap this instance for Postgres/Supabase without changing UI or API contracts.
 */
export const submissionRepository: SubmissionRepository =
  new SqliteSubmissionRepository();

export type {
  IssueCategory,
  OwnerEnquiryPayload,
  OwnerLocation,
  PropertyStatus,
  PropertyType,
  RequestUrgency,
  ServiceScope,
  SubmissionRepository,
  SubmissionResult,
  TenantAttachment,
  TenantRequestPayload,
} from "./types";
