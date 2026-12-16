export type ServiceScope =
  | "property-management"
  | "rental-management"
  | "maintenance";

export interface OwnerEnquiryPayload {
  propertyStatus: string;
  propertyType: string;
  serviceScope: ServiceScope;
  locality: string;
  configuration: string;
  ownerLocation: string;
  notes: string;
  fullName: string;
  phone: string;
  email: string;
  preferredContactTime: string;
  whatsappConsent?: boolean;
  sourcePage?: string;
  metadata?: Record<string, unknown>;
}

export type IssueCategory =
  | "plumbing"
  | "electrical"
  | "appliance"
  | "carpentry-locks"
  | "seepage-painting"
  | "society-common"
  | "other";

export type RequestUrgency = "routine" | "urgent";

export interface TenantAttachment {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  base64Content: string;
}

export interface TenantRequestPayload {
  userId?: number;
  propertyId?: number | null;
  tenancyId?: number | null;
  tenantName: string;
  phone: string;
  propertyReference: string;
  issueCategory: IssueCategory;
  urgency: RequestUrgency;
  preferredWindow: string;
  description: string;
  attachment?: TenantAttachment;
}

export interface TenantRequestRecord {
  referenceId: string;
  propertyReference: string;
  issueCategory: IssueCategory;
  urgency: RequestUrgency;
  preferredWindow: string;
  description: string;
  status: string;
  assignedTo: string;
  staffNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubmissionResult {
  ok: true;
  referenceId: string;
  receivedAt: string;
  nextStep?: string;
}
