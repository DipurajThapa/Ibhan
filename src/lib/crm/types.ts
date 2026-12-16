import { SITE_CONFIG } from "@/config/site";

export const LEAD_TYPES = [
  "vacant_care_assessment",
  "maintenance_estimate",
  "rental_assessment",
  "rental_enquiry",
  "property_visit",
  "owner_consultation",
  "nri_consultation",
  "blog_checklist_lead",
  "owner_enquiry",
  "quick_callback",
] as const;

export type LeadType = (typeof LEAD_TYPES)[number];

export const LEAD_TYPE_LABELS: Record<LeadType, string> = {
  vacant_care_assessment: "Property Care Assessment",
  maintenance_estimate: "Maintenance Estimate",
  rental_assessment: "Rental Readiness Assessment",
  rental_enquiry: "Tenant Rental Enquiry",
  property_visit: "Property Visit Booking",
  owner_consultation: "Owner Consultation",
  nri_consultation: "15-minute Call Request",
  blog_checklist_lead: "Checklist Request",
  owner_enquiry: "Contact Form Enquiry",
  quick_callback: "Homepage Callback",
};

export const LEAD_STAGES = [
  "new",
  "contacted",
  "qualified",
  "inspection_scheduled",
  "proposal_sent",
  "won",
  "lost",
] as const;

export type LeadStage = (typeof LEAD_STAGES)[number];

export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  new: "New Lead",
  contacted: "Contacted",
  qualified: "Qualified",
  inspection_scheduled: "Inspection Scheduled",
  proposal_sent: "Proposal Sent",
  won: "Onboarded",
  lost: "Closed / Lost",
};

export const LEAD_PRIORITIES = ["high", "medium", "standard"] as const;
export type LeadPriority = (typeof LEAD_PRIORITIES)[number];

export const LEAD_PERSONAS = [
  "nri_owner",
  "vacant_investor",
  "joint_owner",
  "portfolio_investor",
  "landlord",
  "maintenance_owner",
  "resident_family",
  "prospective_tenant",
] as const;

export type LeadPersona = (typeof LEAD_PERSONAS)[number];

export const LEAD_PERSONA_LABELS: Record<LeadPersona, string> = {
  nri_owner: "NRI / Outstation Owner",
  vacant_investor: "Individual / Vacant Owner",
  joint_owner: "Joint / Co-Owners",
  portfolio_investor: "Portfolio Investor",
  landlord: "Rental / Landlord",
  maintenance_owner: "Repair & Upkeep",
  resident_family: "Occupied Family Home",
  prospective_tenant: "Prospective Tenant",
};

export const TASK_STATUSES = ["pending", "completed", "skipped"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const ENQUIRY_LOCALITIES: readonly string[] = [
  ...SITE_CONFIG.serviceCorridors.slice(0, 4),
  "Another society or area",
];

export interface LeadCreateInput {
  leadType: LeadType;
  persona?: LeadPersona;
  sourcePage: string;
  fullName: string;
  phone: string;
  email?: string;
  locality: string;
  propertyType?: string;
  configuration?: string;
  ownerLocation?: string;
  urgency?: "routine" | "urgent";
  whatsappConsent?: boolean;
  notes?: string;
  metadata?: Record<string, unknown>;
}

export interface CrmLeadRecord {
  id: number;
  referenceId: string;
  leadType: LeadType;
  persona: LeadPersona;
  sourcePage: string;
  fullName: string;
  phone: string;
  email: string;
  locality: string;
  propertyType: string;
  configuration: string;
  ownerLocation: string;
  urgency: string;
  metadata: Record<string, unknown>;
  notes: string;
  whatsappConsent: boolean;
  leadScore: number;
  priority: LeadPriority;
  stage: LeadStage;
  assignedCoordinator: string;
  nextAction: string;
  nextFollowUpAt: string;
  staffNotes: string;
  webhookSynced: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CrmLeadActivity {
  id: number;
  leadId: number;
  actor: string;
  activityType: string;
  summary: string;
  details: Record<string, string>;
  createdAt: string;
}

export interface CrmFollowUpTask {
  id: number;
  leadId: number;
  leadReferenceId?: string;
  leadFullName?: string;
  leadLocality?: string;
  title: string;
  taskType: string;
  assignedTo: string;
  dueAt: string;
  status: TaskStatus;
  completedAt: string;
  createdAt: string;
}

export interface CrmLeadDetail extends CrmLeadRecord {
  activities: CrmLeadActivity[];
  tasks: CrmFollowUpTask[];
}

/** What the visitor's browser receives; scores and priority stay with staff. */
export interface LeadWorkflowResult {
  ok: true;
  referenceId: string;
  assignedCoordinator: string;
  slaSummary: string;
  whatsappUrl: string;
}

export interface CrmPipelineSummary {
  totalLeads: number;
  highPriorityLeads: number;
  pendingTasks: number;
  byStage: Record<LeadStage, number>;
}
