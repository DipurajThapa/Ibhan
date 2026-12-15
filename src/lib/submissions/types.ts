export type PropertyStatus = "vacant" | "occupied" | "needs-tenant";
export type PropertyType = "apartment" | "independent-house" | "gated-villa";
export type ServiceScope =
  | "property-management"
  | "rental-management"
  | "maintenance";
export type OwnerLocation = "kolkata" | "other-india" | "nri";

export interface OwnerEnquiryPayload {
  propertyStatus: PropertyStatus;
  propertyType: PropertyType;
  serviceScope: ServiceScope;
  locality: string;
  configuration: string;
  ownerLocation: OwnerLocation;
  notes: string;
  fullName: string;
  phone: string;
  email: string;
  preferredContactTime: string;
  whatsappConsent?: boolean;
  sourcePage?: string;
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
  mode: "sqlite" | "sqlite+webhook" | "webhook" | "local-dev";
  receivedAt: string;
  nextStep?: string;
}

export interface SubmissionRepository {
  saveOwnerEnquiry(payload: OwnerEnquiryPayload): Promise<SubmissionResult>;
  saveTenantRequest(payload: TenantRequestPayload): Promise<SubmissionResult>;
}
