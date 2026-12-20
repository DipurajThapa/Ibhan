/**
 * Centralized, version-controlled Business Rules Registry for Ibhan PM.
 * All deterministic L1/L2 thresholds, SLAs, corridor weights, and automation
 * switches live here so rules are auditable and overridable via env without code edits.
 */
export const BUSINESS_RULES_VERSION = "2026.12.1";

function numEnv(key: string, fallback: number): number {
  const raw = process.env[key]?.trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function boolEnv(key: string, fallback: boolean): boolean {
  const raw = process.env[key]?.trim().toLowerCase();
  if (!raw) return fallback;
  if (raw === "true" || raw === "1") return true;
  if (raw === "false" || raw === "0") return false;
  return fallback;
}

export const BUSINESS_RULES = {
  version: BUSINESS_RULES_VERSION,

  workingHours: {
    timezone: "Asia/Kolkata",
    startHour: 9,
    startMinute: 30,
    endHour: 18,
    endMinute: 30,
    /** 1 = Mon .. 6 = Sat; 0 = Sun closed */
    workingDays: [1, 2, 3, 4, 5, 6] as readonly number[],
  },

  sla: {
    firstResponseWorkingHours: numEnv("RULE_SLA_FIRST_RESPONSE_HOURS", 2),
    unattendedLeadReminderHours: numEnv("FOLLOWUP_UNATTENDED_HOURS", 2),
    unattendedLeadEscalationHours: numEnv("FOLLOWUP_ESCALATION_HOURS", 24),
    pendingApprovalReminderHours: numEnv("FOLLOWUP_APPROVAL_HOURS", 24),
    pendingAgreementReminderHours: numEnv("FOLLOWUP_AGREEMENT_HOURS", 48),
    maxUnansweredFollowUps: numEnv("FOLLOWUP_MAX_UNANSWERED", 2),
  },

  scoring: {
    baseScore: 15,
    minScore: 20,
    maxScore: 100,
    highPriorityThreshold: numEnv("RULE_HIGH_PRIORITY_SCORE", 75),
    mediumPriorityThreshold: numEnv("RULE_MEDIUM_PRIORITY_SCORE", 50),
    dedupWindowMinutes: numEnv("RULE_DEDUP_WINDOW_MINUTES", 5),
    priorityCorridors: ["godrej", "dtc", "102"],
    secondaryCorridors: ["joka", "diamond park"],
  },

  onboarding: {
    /** One-time owner onboarding fee per flat, in rupees per sq ft of carpet area (decided 19 Dec 2026). */
    feePerCarpetSqftInr: numEnv("RULE_ONBOARDING_FEE_PER_SQFT", 3),
  },

  repairs: {
    /**
     * Largest per-job repair limit an owner can agree to in the mandate (decided 20 Dec 2026).
     * A quote at or under the owner's agreed limit goes ahead and the owner is told afterwards.
     */
    maxOwnerApprovalLimitInr: numEnv("RULE_REPAIR_APPROVAL_LIMIT_INR", 2000),
  },

  outreach: {
    /** Owner prospects get at most this many logged touches inside the window, then they pause. */
    maxTouchesInWindow: numEnv("RULE_OUTREACH_MAX_TOUCHES", 4),
    touchWindowDays: numEnv("RULE_OUTREACH_WINDOW_DAYS", 21),
  },

  automation: {
    /** L1: Automatically convert an owner lead once PM agreement is signed AND onboarding fee is verified. */
    autoConvertOwnerOnPaymentVerify: boolEnv("RULE_AUTO_CONVERT_ON_PAYMENT", true),
    /** L1: Advance lead stage to inspection_scheduled when an owner_consultation is booked. */
    advanceStageOnOwnerConsultation: boolEnv("RULE_ADVANCE_ON_CONSULTATION", true),
    /** L1: Recompute lead next_action & next_follow_up_at when a follow-up task completes. */
    recomputeNextActionOnTaskComplete: boolEnv("RULE_RECOMPUTE_NEXT_ACTION", true),
    /** L1: Enqueue self-service account activation link on owner/tenant creation. */
    sendAccountActivationEmail: boolEnv("RULE_SEND_ACTIVATION_EMAIL", true),
  },
} as const;
