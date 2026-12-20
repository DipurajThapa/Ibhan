"use client";

import { focusOnMount } from "@/components/forms/focusOnMount";
import { fetchOrExplain } from "@/lib/api/postJson";
import { NOT_ASKED } from "@/lib/api/validation";
import { formatIndiaDate } from "@/lib/formatDate";
import { LeadPipelineTab } from "@/components/admin/LeadPipelineTab";
import { OmnichannelIntegrationsPanel } from "@/components/admin/OmnichannelIntegrationsPanel";
import { OwnerOutreachTab } from "@/components/admin/OwnerOutreachTab";
import { RentalsAndBookingsTab } from "@/components/admin/RentalsAndBookingsTab";
import { ResidentAccountRow } from "@/components/admin/ResidentAccountRow";
import type { FunnelAnalyticsSummary } from "@/lib/analytics/funnelAnalytics";
import type { SecurityAuditEntry } from "@/lib/security/auditLog";
import type { WebhookDeliveryRecord } from "@/lib/submissions/webhook";
import { SUMMARY_MAX, SUMMARY_MIN, TITLE_MAX } from "@/lib/blog/publishRules";
import { BLOG_COVER_LIBRARY } from "@/config/media";
import type { AuthUser } from "@/lib/auth/session";
import {
  BLOG_CATEGORIES,
  CALLBACK_STATUSES,
  OWNER_ENQUIRY_STATUSES,
  TENANT_REQUEST_STATUSES,
  type BlogPostDetail,
  type BlogPostStatus,
} from "@/lib/blog/types";
import type {
  CrmFollowUpTask,
  CrmLeadDetail,
  CrmPipelineSummary,
} from "@/lib/crm/types";
import type {
  AdminCallbackRequest,
  AdminOverviewStats,
  AdminOwnerEnquiry,
  AdminResidentAccount,
  AdminSubscriber,
  AdminTenantRequest,
} from "@/lib/repositories/crmRepository";
import {
  Check,
  Download,
  ExternalLink,
  FileText,
  LogOut,
  Plus,
  Trash2,
  UserPlus,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type AdminTab =
  | "overview"
  | "pipeline"
  | "outreach"
  | "operations"
  | "crm"
  | "repairs"
  | "subscribers"
  | "blog";

interface EditorSection {
  heading: string;
  bodyText: string;
}

interface AdminConsoleClientProps {
  admin: AuthUser;
}

const PREVIEWABLE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

const EMPTY_SECTION: EditorSection = {
  heading: "",
  bodyText: "",
};

const REFRESH_INTERVAL_MS = 60_000;

function withoutKey<T>(drafts: Record<number, T>, id: number): Record<number, T> {
  const next = { ...drafts };
  delete next[id];
  return next;
}

export function AdminConsoleClient({ admin }: AdminConsoleClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [analytics, setAnalytics] = useState<FunnelAnalyticsSummary | null>(null);
  const [securityEvents, setSecurityEvents] = useState<SecurityAuditEntry[]>([]);
  const [webhookDeliveries, setWebhookDeliveries] = useState<WebhookDeliveryRecord[]>([]);
  const [leads, setLeads] = useState<CrmLeadDetail[]>([]);
  const [pipelineSummary, setPipelineSummary] =
    useState<CrmPipelineSummary | null>(null);
  const [crmTasks, setCrmTasks] = useState<CrmFollowUpTask[]>([]);
  const [enquiries, setEnquiries] = useState<AdminOwnerEnquiry[]>([]);
  const [callbacks, setCallbacks] = useState<AdminCallbackRequest[]>([]);
  const [tenantRequests, setTenantRequests] = useState<AdminTenantRequest[]>([]);
  const [subscribers, setSubscribers] = useState<AdminSubscriber[]>([]);
  const [residents, setResidents] = useState<AdminResidentAccount[]>([]);
  const [posts, setPosts] = useState<BlogPostDetail[]>([]);

  // Unsaved staff edits keyed by id; rows without one show the saved values
  const [crmView, setCrmView] = useState<"enquiries" | "callbacks">("enquiries");
  const [enquiryFilter, setEnquiryFilter] = useState("all");
  const [enquiryDrafts, setEnquiryDrafts] = useState<
    Record<number, { status: string; staffNotes: string }>
  >({});
  const [callbackDrafts, setCallbackDrafts] = useState<
    Record<number, { status: string; staffNotes: string }>
  >({});
  const [repairDrafts, setRepairDrafts] = useState<
    Record<number, { status: string; assignedTo: string; staffNotes: string }>
  >({});
  const [savingRowKey, setSavingRowKey] = useState<string | null>(null);

  // Resident onboarding state
  const [newResident, setNewResident] = useState({
    fullName: "",
    email: "",
    phone: "",
    propertyReference: "",
    password: "",
  });
  const [creatingResident, setCreatingResident] = useState(false);

  // Blog CMS editor state
  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [postTitle, setPostTitle] = useState("");
  const [postSlug, setPostSlug] = useState("");
  const [postCategory, setPostCategory] = useState<string>(BLOG_CATEGORIES[0]);
  const [postSummary, setPostSummary] = useState("");
  const [postAuthor, setPostAuthor] = useState("Ibhan Property Management");
  const [postCover, setPostCover] = useState<string>(BLOG_COVER_LIBRARY[0].src);
  const [postCoverAlt, setPostCoverAlt] = useState<string>(
    BLOG_COVER_LIBRARY[0].alt
  );
  const [postStatus, setPostStatus] = useState<BlogPostStatus>("published");
  const [postFeatured, setPostFeatured] = useState(false);
  const [postSections, setPostSections] = useState<EditorSection[]>([
    { heading: "Key checklist for Joka homeowners", bodyText: "" },
  ]);
  const [savingPost, setSavingPost] = useState(false);

  const applyLoadedPayload = useCallback(
    (payload: {
      ov: {
        stats: AdminOverviewStats;
        analytics?: FunnelAnalyticsSummary;
        securityEvents?: SecurityAuditEntry[];
        webhookDeliveries?: WebhookDeliveryRecord[];
      };
      ld: { leads: CrmLeadDetail[]; summary: CrmPipelineSummary };
      tk: { tasks: CrmFollowUpTask[] };
      enq: { enquiries: AdminOwnerEnquiry[] };
      cb: { callbacks: AdminCallbackRequest[] };
      rep: { requests: AdminTenantRequest[] };
      sub: { subscribers: AdminSubscriber[] };
      res: { residents: AdminResidentAccount[] };
      ps: { posts: BlogPostDetail[] };
    }) => {
      setStats(payload.ov.stats);
      setAnalytics(payload.ov.analytics ?? null);
      setSecurityEvents(payload.ov.securityEvents ?? []);
      setWebhookDeliveries(payload.ov.webhookDeliveries ?? []);
      setLeads(payload.ld.leads);
      setPipelineSummary(payload.ld.summary);
      setCrmTasks(payload.tk.tasks);
      setEnquiries(payload.enq.enquiries);
      setCallbacks(payload.cb.callbacks);
      setTenantRequests(payload.rep.requests);
      setSubscribers(payload.sub.subscribers);
      setResidents(payload.res.residents);
      setPosts(payload.ps.posts);

    },
    []
  );

  const fetchAllWorkspaceData = useCallback(async () => {
    const [ovRes, ldRes, tkRes, enqRes, cbRes, repRes, subRes, resRes, postRes] =
      await Promise.all([
        fetchOrExplain("/api/admin/overview"),
        fetchOrExplain("/api/admin/crm/leads"),
        fetchOrExplain("/api/admin/crm/tasks"),
        fetchOrExplain("/api/admin/crm/enquiries"),
        fetchOrExplain("/api/admin/crm/callbacks"),
        fetchOrExplain("/api/admin/crm/tenant-requests"),
        fetchOrExplain("/api/admin/crm/subscribers"),
        fetchOrExplain("/api/admin/crm/residents"),
        fetchOrExplain("/api/admin/posts"),
      ]);

    if (
      !ovRes.ok ||
      !ldRes.ok ||
      !tkRes.ok ||
      !enqRes.ok ||
      !cbRes.ok ||
      !repRes.ok ||
      !subRes.ok ||
      !resRes.ok ||
      !postRes.ok
    ) {
      throw new Error("Could not load staff workspace data.");
    }

    const [ov, ld, tk, enq, cb, rep, sub, res, ps] = (await Promise.all([
      ovRes.json(),
      ldRes.json(),
      tkRes.json(),
      enqRes.json(),
      cbRes.json(),
      repRes.json(),
      subRes.json(),
      resRes.json(),
      postRes.json(),
    ])) as [
      {
        stats: AdminOverviewStats;
        analytics?: FunnelAnalyticsSummary;
        securityEvents?: SecurityAuditEntry[];
        webhookDeliveries?: WebhookDeliveryRecord[];
      },
      { leads: CrmLeadDetail[]; summary: CrmPipelineSummary },
      { tasks: CrmFollowUpTask[] },
      { enquiries: AdminOwnerEnquiry[] },
      { callbacks: AdminCallbackRequest[] },
      { requests: AdminTenantRequest[] },
      { subscribers: AdminSubscriber[] },
      { residents: AdminResidentAccount[] },
      { posts: BlogPostDetail[] },
    ];

    return { ov, ld, tk, enq, cb, rep, sub, res, ps };
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    try {
      const payload = await fetchAllWorkspaceData();
      applyLoadedPayload(payload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load admin console."
      );
    } finally {
      setLoading(false);
    }
  }, [applyLoadedPayload, fetchAllWorkspaceData]);

  useEffect(() => {
    let active = true;
    fetchAllWorkspaceData()
      .then((payload) => {
        if (!active) return;
        applyLoadedPayload(payload);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load admin console."
        );
        setLoading(false);
      });
    // New enquiries appear on their own; a failed refresh just waits for the next.
    const refresh = window.setInterval(() => {
      fetchAllWorkspaceData()
        .then((payload) => {
          if (active) applyLoadedPayload(payload);
        })
        .catch(() => undefined);
    }, REFRESH_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(refresh);
    };
  }, [applyLoadedPayload, fetchAllWorkspaceData]);

  /** No number until the records have loaded, so a failure never reads as zero. */
  const count = (items: unknown[]) => (stats ? ` (${items.length})` : "");

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST", keepalive: true });
    router.refresh();
  }

  function startNewPost() {
    setEditingPostId(null);
    setPostTitle("");
    setPostSlug("");
    setPostCategory(BLOG_CATEGORIES[0]);
    setPostSummary("");
    setPostAuthor("Ibhan Property Management");
    setPostCover(BLOG_COVER_LIBRARY[0].src);
    setPostCoverAlt(BLOG_COVER_LIBRARY[0].alt);
    setPostStatus("published");
    setPostFeatured(false);
    setPostSections([{ heading: "Key points for homeowners", bodyText: "" }]);
    setEditorOpen(true);
    setActiveTab("blog");
    setNotice(null);
    setError(null);
  }

  function startEditPost(post: BlogPostDetail) {
    setEditingPostId(post.id);
    setPostTitle(post.title);
    setPostSlug(post.slug);
    setPostCategory(post.category);
    setPostSummary(post.summary);
    setPostAuthor(post.authorName);
    setPostCover(post.coverImage);
    setPostCoverAlt(post.coverAlt);
    setPostStatus(post.status);
    setPostFeatured(post.featured);
    setPostSections(
      post.bodySections.length > 0
        ? post.bodySections.map((sec) => ({
            heading: sec.heading,
            bodyText: sec.paragraphs.join("\n\n"),
          }))
        : [{ ...EMPTY_SECTION }]
    );
    setEditorOpen(true);
    setActiveTab("blog");
    setNotice(null);
    setError(null);
  }

  async function handleSavePost(e: FormEvent) {
    e.preventDefault();
    setSavingPost(true);
    setNotice(null);
    setError(null);

    try {
      const bodySections = postSections
        .map((sec) => ({
          heading: sec.heading.trim(),
          paragraphs: sec.bodyText
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .filter(Boolean),
        }))
        .filter((sec) => sec.heading || sec.paragraphs.length > 0);

      const endpoint = editingPostId
        ? `/api/admin/posts/${editingPostId}`
        : "/api/admin/posts";
      const method = editingPostId ? "PATCH" : "POST";

      const response = await fetchOrExplain(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: postTitle,
          slug: postSlug || undefined,
          summary: postSummary,
          category: postCategory,
          authorName: postAuthor,
          coverImage: postCover,
          coverAlt: postCoverAlt,
          status: postStatus,
          featured: postFeatured,
          bodySections,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        post?: BlogPostDetail;
      };
      if (!response.ok || !payload.post) {
        throw new Error(payload.error || "Unable to save article.");
      }

      setEditorOpen(false);
      setNotice(
        editingPostId
          ? `Updated "${payload.post.title}" (${payload.post.status}).`
          : `Saved "${payload.post.title}" (${payload.post.status}).`
      );
      await loadWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save article.");
    } finally {
      setSavingPost(false);
    }
  }

  async function changePost(
    post: BlogPostDetail,
    init: RequestInit,
    success: string
  ): Promise<boolean> {
    setError(null);
    setNotice(null);
    try {
      const res = await fetchOrExplain(`/api/admin/posts/${post.id}`, init);
      if (res.status === 401) {
        throw new Error(
          "Your sign-in has expired, so nothing was changed. Reload the page and sign in again."
        );
      }
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error || "The article could not be changed.");
      }
      setNotice(success);
      await loadWorkspaceData();
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "The article could not be changed."
      );
      return false;
    }
  }

  async function handleTogglePublish(post: BlogPostDetail) {
    const nextStatus: BlogPostStatus =
      post.status === "published" ? "draft" : "published";
    await changePost(
      post,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      },
      `"${post.title}" moved to ${nextStatus}.`
    );
  }

  async function handleDeletePost(post: BlogPostDetail) {
    if (
      !window.confirm(
        `Delete "${post.title}" for good? This cannot be undone. To hide it instead, choose Unpublish.`
      )
    ) {
      return;
    }
    const removed = await changePost(
      post,
      { method: "DELETE" },
      `Removed article "${post.title}".`
    );
    if (removed && editingPostId === post.id) {
      setEditorOpen(false);
    }
  }

  async function saveEnquiryRow(id: number) {
    const draft = enquiryDrafts[id];
    if (!draft) {
      setError(null);
      setNotice("No changes to save.");
      return;
    }
    setSavingRowKey(`enq-${id}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetchOrExplain(`/api/admin/crm/enquiries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error("Failed to update owner enquiry.");
      setNotice("Owner enquiry CRM status saved.");
      await loadWorkspaceData();
      setEnquiryDrafts((prev) => withoutKey(prev, id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSavingRowKey(null);
    }
  }

  async function saveCallbackRow(id: number) {
    const draft = callbackDrafts[id];
    if (!draft) {
      setError(null);
      setNotice("No changes to save.");
      return;
    }
    setSavingRowKey(`cb-${id}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetchOrExplain(`/api/admin/crm/callbacks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error("Failed to update callback request.");
      setNotice("Callback request updated.");
      await loadWorkspaceData();
      setCallbackDrafts((prev) => withoutKey(prev, id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSavingRowKey(null);
    }
  }

  async function saveRepairRow(id: number) {
    const draft = repairDrafts[id];
    if (!draft) {
      setError(null);
      setNotice("No changes to save.");
      return;
    }
    setSavingRowKey(`rep-${id}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetchOrExplain(`/api/admin/crm/tenant-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error("Failed to update repair request.");
      setNotice("Resident repair status synced with Resident Portal.");
      await loadWorkspaceData();
      setRepairDrafts((prev) => withoutKey(prev, id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSavingRowKey(null);
    }
  }

  async function handleCreateResident(e: FormEvent) {
    e.preventDefault();
    setCreatingResident(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetchOrExplain("/api/admin/crm/residents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newResident),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Unable to create resident.");
      setNotice(`Registered resident portal account for ${newResident.email}.`);
      setNewResident({
        fullName: "",
        email: "",
        phone: "",
        propertyReference: "",
        password: "",
      });
      await loadWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Creation failed.");
    } finally {
      setCreatingResident(false);
    }
  }

  const filteredEnquiries =
    enquiryFilter === "all"
      ? enquiries
      : enquiries.filter((item) => item.status === enquiryFilter);

  return (
    <div data-testid="admin-console" className="space-y-8">
      {/* Staff Workspace Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#D8D3C7] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="type-eyebrow text-[#5B7186]">
            Ibhan Joka Staff Operations
          </p>
          <h1 className="mt-1 text-3xl font-semibold text-[#262924]">
            Blog CMS &amp; Homeowner CRM
          </h1>
          <p className="mt-1 text-sm text-[#52564F]">
            Signed in as {admin.fullName} ({admin.email})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/blog"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#D8D3C7] bg-[#FFFFFF] px-4 text-sm font-medium text-[#262924] hover:bg-[#EAE6DD]"
          >
            <span>View public blog</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#767D73] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#262924] hover:bg-[#EAE6DD]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <nav
        aria-label="Staff workspace sections"
        className="flex flex-wrap gap-2 border-b border-[#D8D3C7] pb-4"
      >
        {(
          [
            { id: "overview", label: "Overview" },
            { id: "pipeline", label: `Lead Pipeline${count(leads)}` },
            { id: "outreach", label: "Owner Outreach" },
            { id: "operations", label: "Rentals & Bookings" },
            { id: "crm", label: `Owner Forms${count(enquiries)}` },
            { id: "repairs", label: `Resident Repairs${count(tenantRequests)}` },
            { id: "subscribers", label: `Subscribers${count(subscribers)}` },
            { id: "blog", label: `Blog CMS${count(posts)}` },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`admin-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] rounded-full px-5 text-sm font-semibold transition-colors duration-150 ${
                active
                  ? "bg-[#262924] text-[#FFFFFF]"
                  : "border border-[#D8D3C7] bg-[#FFFFFF] text-[#262924] hover:bg-[#EAE6DD]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[10px] border border-[#2F6248]/30 bg-[#ECF2EE] px-4 py-3 text-sm font-medium text-[#234A36]"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div
          ref={focusOnMount}
          tabIndex={-1}
          role="alert"
          className="rounded-[10px] border border-[#B54B3C]/40 bg-[#FDF3F2] px-4 py-3 text-sm font-medium text-[#92352C]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-8 text-base text-[#52564F]">
          Loading Joka operational records...
        </div>
      ) : !stats ? (
        <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-8">
          <p className="text-base text-[#52564F]">
            The records did not load, so nothing is shown here yet.
          </p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setLoading(true);
              void loadWorkspaceData();
            }}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#262924] px-5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#3D5266]"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          {/* OVERVIEW */}
          {activeTab === "overview" && stats && (
            <div className="space-y-8">
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    label: "Total CRM leads",
                    value: stats.totalCrmLeads,
                    sub: `${stats.highPriorityLeads} high-priority leads open`,
                  },
                  {
                    label: "Pending automated tasks",
                    value: stats.pendingFollowUpTasks,
                    sub: "Auto-created follow-ups due",
                  },
                  {
                    label: "Open owner enquiries",
                    value: stats.openOwnerEnquiries,
                    sub: `${stats.totalOwnerEnquiries} total enquiries recorded`,
                  },
                  {
                    label: "Pending callbacks",
                    value: stats.pendingCallbacks,
                    sub: "From homepage quick callback bar",
                  },
                  {
                    label: "Active resident repairs",
                    value: stats.activeTenantRequests,
                    sub: "Synced with Resident Portal",
                  },
                  {
                    label: "Published blog articles",
                    value: stats.publishedPosts,
                    sub: `${stats.draftPosts} drafts saved`,
                  },
                ].map((tile) => (
                  <div
                    key={tile.label}
                    className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-6"
                  >
                    <p className="type-eyebrow text-[#5B7186]">{tile.label}</p>
                    <p className="type-figure mt-2 text-3xl font-semibold text-[#262924]">
                      {tile.value}
                    </p>
                    <p className="mt-1 text-sm text-[#52564F]">{tile.sub}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3 rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-6">
                <button
                  type="button"
                  onClick={startNewPost}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D4943A] px-5 text-sm font-semibold text-[#1E211D] hover:bg-[#BC812D]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Write new blog article</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("pipeline")}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D8D3C7] bg-[#F5F3EE] px-5 text-sm font-semibold text-[#262924] hover:bg-[#EAE6DD]"
                >
                  <span>Open automated lead pipeline</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("repairs")}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D8D3C7] bg-[#F5F3EE] px-5 text-sm font-semibold text-[#262924] hover:bg-[#EAE6DD]"
                >
                  <Wrench className="h-4 w-4" aria-hidden="true" />
                  <span>Assign repair technician</span>
                </button>
              </div>
            </div>
          )}

          {/* LEAD PIPELINE */}
          {activeTab === "pipeline" && (
            <LeadPipelineTab
              leads={leads}
              tasks={crmTasks}
              summary={pipelineSummary}
              onRefresh={loadWorkspaceData}
              onNotice={setNotice}
              onError={setError}
            />
          )}

          {/* OWNER CRM */}
          {activeTab === "crm" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCrmView("enquiries")}
                    className={`min-h-[38px] rounded-full px-4 text-sm font-semibold ${
                      crmView === "enquiries"
                        ? "bg-[#3D5266] text-[#FFFFFF]"
                        : "border border-[#D8D3C7] bg-[#FFFFFF] text-[#262924]"
                    }`}
                  >
                    Property Enquiries ({enquiries.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCrmView("callbacks")}
                    className={`min-h-[38px] rounded-full px-4 text-sm font-semibold ${
                      crmView === "callbacks"
                        ? "bg-[#3D5266] text-[#FFFFFF]"
                        : "border border-[#D8D3C7] bg-[#FFFFFF] text-[#262924]"
                    }`}
                  >
                    Callback Requests ({callbacks.length})
                  </button>
                </div>

                {crmView === "enquiries" && (
                  <select
                    aria-label="Filter enquiries by status"
                    value={enquiryFilter}
                    onChange={(e) => setEnquiryFilter(e.target.value)}
                    className="min-h-[38px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
                  >
                    <option value="all">All statuses</option>
                    <option value="received">received</option>
                    {OWNER_ENQUIRY_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st.replace(/_/g, " ")}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {crmView === "enquiries" ? (
                <div data-testid="crm-enquiries-list" className="space-y-4">
                  {filteredEnquiries.length === 0 ? (
                    <div className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-8 text-sm text-[#52564F]">
                      No owner enquiries match the selected filter.
                    </div>
                  ) : (
                    filteredEnquiries.map((item) => {
                      const draft = enquiryDrafts[item.id] || {
                        status: item.status,
                        staffNotes: item.staffNotes,
                      };
                      return (
                        <article
                          key={item.id}
                          data-testid={`crm-enquiry-${item.referenceId}`}
                          className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-6"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE6DD] pb-4">
                            <div>
                              <span className="type-figure text-xs font-semibold text-[#5B7186]">
                                {item.referenceId} · {formatIndiaDate(item.createdAt)}
                              </span>
                              <h2 className="mt-1 text-lg font-semibold text-[#262924]">
                                {item.fullName} — {item.locality}
                              </h2>
                              <p className="text-sm text-[#52564F]">
                                {[
                                  item.serviceScope,
                                  item.propertyType,
                                  item.propertyStatus,
                                  item.configuration,
                                  item.ownerLocation,
                                ]
                                  .filter((detail) => detail && detail !== NOT_ASKED)
                                  .join(" · ")}
                              </p>
                              <p className="mt-1 text-sm text-[#1E211D]">
                                Phone: {item.phone}
                                {item.email && ` · Email: ${item.email}`}
                                {item.preferredContactTime !== NOT_ASKED &&
                                  ` · Prefers: ${item.preferredContactTime}`}
                              </p>
                              {item.notes && (
                                <p className="mt-2 rounded-[6px] bg-[#F5F3EE] px-3 py-2 text-sm text-[#52564F]">
                                  Owner note: {item.notes}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-col gap-2 sm:min-w-[280px]">
                              <select
                                aria-label={`Status for ${item.referenceId}`}
                                value={draft.status}
                                onChange={(e) =>
                                  setEnquiryDrafts((prev) => ({
                                    ...prev,
                                    [item.id]: { ...draft, status: e.target.value },
                                  }))
                                }
                                className="min-h-[40px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
                              >
                                <option value="received">received</option>
                                {OWNER_ENQUIRY_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st.replace(/_/g, " ")}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                placeholder="Staff coordination note..."
                                value={draft.staffNotes}
                                onChange={(e) =>
                                  setEnquiryDrafts((prev) => ({
                                    ...prev,
                                    [item.id]: {
                                      ...draft,
                                      staffNotes: e.target.value,
                                    },
                                  }))
                                }
                                className="min-h-[40px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
                              />
                              <button
                                type="button"
                                disabled={savingRowKey === `enq-${item.id}`}
                                onClick={() => void saveEnquiryRow(item.id)}
                                className="min-h-[40px] rounded-full bg-[#262924] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3D5266] disabled:opacity-60"
                              >
                                {savingRowKey === `enq-${item.id}`
                                  ? "Saving..."
                                  : "Save CRM update"}
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {callbacks.map((cb) => {
                    const draft = callbackDrafts[cb.id] || {
                      status: cb.status,
                      staffNotes: cb.staffNotes,
                    };
                    return (
                      <article
                        key={cb.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-6"
                      >
                        <div>
                          <span className="type-figure text-xs font-semibold text-[#5B7186]">
                            {cb.referenceId} · {formatIndiaDate(cb.createdAt)}
                          </span>
                          <p className="mt-1 text-base font-semibold text-[#262924]">
                            {cb.fullName} · {cb.phone}
                          </p>
                          <p className="text-sm text-[#52564F]">
                            Locality: {cb.locality} · WhatsApp consent:{" "}
                            {cb.whatsappConsent ? "Yes" : "No"}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Callback status for ${cb.referenceId}`}
                            value={draft.status}
                            onChange={(e) =>
                              setCallbackDrafts((prev) => ({
                                ...prev,
                                [cb.id]: { ...draft, status: e.target.value },
                              }))
                            }
                            className="min-h-[40px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm"
                          >
                            <option value="received">received</option>
                            {CALLBACK_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            placeholder="Call note..."
                            value={draft.staffNotes}
                            onChange={(e) =>
                              setCallbackDrafts((prev) => ({
                                ...prev,
                                [cb.id]: { ...draft, staffNotes: e.target.value },
                              }))
                            }
                            className="min-h-[40px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm"
                          />
                          <button
                            type="button"
                            disabled={savingRowKey === `cb-${cb.id}`}
                            onClick={() => void saveCallbackRow(cb.id)}
                            className="min-h-[40px] rounded-full bg-[#262924] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3D5266]"
                          >
                            Save
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* RESIDENT REPAIRS & ACCOUNTS */}
          {activeTab === "repairs" && (
            <div className="grid gap-8 lg:grid-cols-12">
              <div data-testid="crm-repairs-list" className="space-y-4 lg:col-span-8">
                <h2 className="text-xl font-semibold text-[#262924]">
                  Resident Repair Requests
                </h2>
                {tenantRequests.length === 0 ? (
                  <div className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-6 text-sm text-[#52564F]">
                    No resident repair requests recorded yet.
                  </div>
                ) : (
                  tenantRequests.map((req) => {
                    const draft = repairDrafts[req.id] || {
                      status: req.status,
                      assignedTo: req.assignedTo,
                      staffNotes: req.staffNotes,
                    };
                    return (
                      <article
                        key={req.id}
                        data-testid={`crm-repair-${req.referenceId}`}
                        className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-6"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="type-figure text-xs font-semibold text-[#3D5266]">
                            {req.referenceId} · {formatIndiaDate(req.createdAt)}
                          </span>
                          <span className="rounded-full bg-[#EEF1F4] px-3 py-0.5 text-xs font-semibold text-[#3D5266]">
                            {req.urgency} · {req.issueCategory}
                          </span>
                        </div>
                        <p className="mt-2 text-base font-semibold text-[#262924]">
                          {req.tenantName} — {req.propertyReference}
                        </p>
                        <p className="mt-1 text-sm text-[#52564F]">
                          {req.description}
                        </p>
                        <p className="mt-1 text-xs text-[#52564F]">
                          Phone: {req.phone} · Preferred window: {req.preferredWindow}
                        </p>
                        {req.attachmentName && (
                          <a
                            href={`/api/admin/crm/tenant-requests/${req.id}/photo`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex items-center gap-3 rounded-[8px] border border-[#D8D3C7] p-2 pr-4 text-sm font-medium text-[#262924] hover:bg-[#EAE6DD]"
                          >
                            {PREVIEWABLE_MIMES.has(req.attachmentMime) && (
                              // Staff-only file behind sign-in, so the image optimizer cannot fetch it.
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={`/api/admin/crm/tenant-requests/${req.id}/photo`}
                                alt={`Repair photo for ${req.referenceId}`}
                                loading="lazy"
                                className="h-20 w-20 rounded-[6px] object-cover"
                              />
                            )}
                            <span className="break-all">Open {req.attachmentName}</span>
                          </a>
                        )}

                        <div className="mt-4 grid gap-3 border-t border-[#EAE6DD] pt-4 sm:grid-cols-4">
                          <select
                            aria-label={`Repair status for ${req.referenceId}`}
                            value={draft.status}
                            onChange={(e) =>
                              setRepairDrafts((prev) => ({
                                ...prev,
                                [req.id]: { ...draft, status: e.target.value },
                              }))
                            }
                            className="min-h-[40px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm"
                          >
                            {TENANT_REQUEST_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st.replace(/_/g, " ")}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            aria-label={`Assigned technician for ${req.referenceId}`}
                            placeholder="Technician name..."
                            value={draft.assignedTo}
                            onChange={(e) =>
                              setRepairDrafts((prev) => ({
                                ...prev,
                                [req.id]: { ...draft, assignedTo: e.target.value },
                              }))
                            }
                            className="min-h-[40px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm"
                          />
                          <input
                            type="text"
                            aria-label={`Staff note for ${req.referenceId}`}
                            placeholder="Resident-visible update..."
                            value={draft.staffNotes}
                            onChange={(e) =>
                              setRepairDrafts((prev) => ({
                                ...prev,
                                [req.id]: { ...draft, staffNotes: e.target.value },
                              }))
                            }
                            className="min-h-[40px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm"
                          />
                          <button
                            type="button"
                            disabled={savingRowKey === `rep-${req.id}`}
                            onClick={() => void saveRepairRow(req.id)}
                            className="min-h-[40px] rounded-full bg-[#262924] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3D5266]"
                          >
                            {savingRowKey === `rep-${req.id}`
                              ? "Syncing..."
                              : "Sync update"}
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>

              <aside className="space-y-6 lg:col-span-4">
                <form
                  onSubmit={handleCreateResident}
                  className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-6"
                >
                  <div className="flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-[#3D5266]" aria-hidden="true" />
                    <h2 className="text-lg font-semibold text-[#262924]">
                      Register Resident Portal Account
                    </h2>
                  </div>
                  <div className="mt-4 space-y-3">
                    <input
                      type="text"
                      required
                      placeholder="Full name"
                      value={newResident.fullName}
                      onChange={(e) =>
                        setNewResident((p) => ({ ...p, fullName: e.target.value }))
                      }
                      className="min-h-[40px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Resident email"
                      value={newResident.email}
                      onChange={(e) =>
                        setNewResident((p) => ({ ...p, email: e.target.value }))
                      }
                      className="min-h-[40px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                    />
                    <input
                      type="tel"
                      required
                      placeholder="+91 phone number"
                      value={newResident.phone}
                      onChange={(e) =>
                        setNewResident((p) => ({ ...p, phone: e.target.value }))
                      }
                      className="min-h-[40px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Flat & Society (e.g. Tower B 4C, PS The 102)"
                      value={newResident.propertyReference}
                      onChange={(e) =>
                        setNewResident((p) => ({
                          ...p,
                          propertyReference: e.target.value,
                        }))
                      }
                      className="min-h-[40px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      placeholder="Initial password (8+ chars)"
                      value={newResident.password}
                      onChange={(e) =>
                        setNewResident((p) => ({ ...p, password: e.target.value }))
                      }
                      className="min-h-[40px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={creatingResident}
                      className="min-h-[42px] w-full rounded-full bg-[#3D5266] px-4 text-sm font-semibold text-[#FFFFFF] hover:bg-[#262924]"
                    >
                      {creatingResident ? "Creating..." : "Create resident account"}
                    </button>
                  </div>
                </form>

                <div className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-6">
                  <h3 className="text-base font-semibold text-[#262924]">
                    Joka Resident Logins ({residents.length})
                  </h3>
                  <ul className="mt-3 divide-y divide-[#EAE6DD] text-sm">
                    {residents.map((res) => (
                      <ResidentAccountRow
                        key={res.id}
                        resident={res}
                        onChanged={loadWorkspaceData}
                        onNotice={setNotice}
                        onError={setError}
                      />
                    ))}
                  </ul>
                </div>
              </aside>
            </div>
          )}

          {/* SUBSCRIBERS */}
          {activeTab === "subscribers" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-xl font-semibold text-[#262924]">
                  Newsletter Subscribers ({subscribers.length})
                </h2>
                <a
                  href="/api/admin/crm/subscribers?format=csv"
                  download
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#D8D3C7] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#262924] hover:bg-[#EAE6DD]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Export CSV</span>
                </a>
              </div>

              <div className="overflow-x-auto rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#EAE6DD] bg-[#F5F3EE] text-xs uppercase tracking-wider text-[#5B7186]">
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Topic</th>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Subscribed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE6DD]">
                    {subscribers.map((sub) => (
                      <tr key={sub.id}>
                        <td className="px-4 py-3 font-medium text-[#262924]">
                          {sub.email}
                        </td>
                        <td className="px-4 py-3 text-[#52564F]">
                          {sub.topicInterest}
                        </td>
                        <td className="px-4 py-3 text-[#52564F]">{sub.sourcePage}</td>
                        <td className="px-4 py-3 text-[#2F6248]">{sub.status}</td>
                        <td className="px-4 py-3 text-[#52564F]">
                          {formatIndiaDate(sub.subscribedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* BLOG CMS */}
          {activeTab === "blog" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-xl font-semibold text-[#262924]">
                  Editorial Blog Articles ({posts.length})
                </h2>
                <button
                  type="button"
                  data-testid="admin-new-post-btn"
                  onClick={startNewPost}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#D4943A] px-5 text-sm font-semibold text-[#1E211D] hover:bg-[#BC812D]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>New article</span>
                </button>
              </div>

              {editorOpen && (
                <form
                  data-testid="blog-cms-editor"
                  onSubmit={handleSavePost}
                  className="space-y-5 rounded-[12px] border border-[#5B7186] bg-[#FFFFFF] p-6 sm:p-8"
                >
                  <div className="flex items-center justify-between border-b border-[#EAE6DD] pb-4">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-[#3D5266]" aria-hidden="true" />
                      <h3 className="text-lg font-semibold text-[#262924]">
                        {editingPostId ? "Edit article" : "Create new blog article"}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditorOpen(false)}
                      className="text-sm font-medium text-[#52564F] hover:text-[#262924]"
                    >
                      Close editor
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="postTitle" className="block text-sm font-semibold text-[#262924]">
                        Headline ({postTitle.length} of {TITLE_MAX} characters)
                      </label>
                      <input
                        type="text"
                        required
                        id="postTitle"
                        name="postTitle"
                        value={postTitle}
                        onChange={(e) => setPostTitle(e.target.value)}
                        placeholder="e.g. Pre-handover balcony checks for Godrej Se7en flats"
                        className="mt-1 min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="postSlug" className="block text-sm font-semibold text-[#262924]">
                        Web address ending (optional, made from the headline if blank)
                      </label>
                      <input
                        type="text"
                        id="postSlug"
                        name="postSlug"
                        value={postSlug}
                        onChange={(e) => setPostSlug(e.target.value)}
                        placeholder="pre-handover-balcony-checks-godrej-se7en"
                        className="mt-1 min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="postCategory" className="block text-sm font-semibold text-[#262924]">
                        Category
                      </label>
                      <select
                        id="postCategory"
                        name="postCategory"
                        value={postCategory}
                        onChange={(e) => setPostCategory(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                      >
                        {BLOG_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="postStatus" className="block text-sm font-semibold text-[#262924]">
                        Publication Status
                      </label>
                      <select
                        id="postStatus"
                        name="postStatus"
                        value={postStatus}
                        onChange={(e) =>
                          setPostStatus(e.target.value as BlogPostStatus)
                        }
                        className="mt-1 min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                      >
                        <option value="published">Published</option>
                        <option value="draft">Draft (hidden from public)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="postAuthor" className="block text-sm font-semibold text-[#262924]">
                        Author attribution
                      </label>
                      <input
                        type="text"
                        id="postAuthor"
                        name="postAuthor"
                        value={postAuthor}
                        onChange={(e) => setPostAuthor(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="postSummary" className="block text-sm font-semibold text-[#262924]">
                      Summary shown in search results ({postSummary.length} characters, aim for {SUMMARY_MIN} to {SUMMARY_MAX})
                    </label>
                    <textarea
                      required
                      rows={2}
                      id="postSummary"
                        name="postSummary"
                      value={postSummary}
                      onChange={(e) => setPostSummary(e.target.value)}
                      placeholder="Concise two-sentence summary for the blog index and metadata."
                      className="mt-1 w-full rounded-[8px] border border-[#D8D3C7] p-3 text-sm"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="postCover" className="block text-sm font-semibold text-[#262924]">
                        Cover Photograph
                      </label>
                      <select
                        id="postCover"
                        name="postCover"
                        value={postCover}
                        onChange={(e) => {
                          const found = BLOG_COVER_LIBRARY.find(
                            (img) => img.src === e.target.value
                          );
                          setPostCover(e.target.value);
                          if (found) setPostCoverAlt(found.alt);
                        }}
                        className="mt-1 min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                      >
                        {BLOG_COVER_LIBRARY.map((img) => (
                          <option key={img.src} value={img.src}>
                            {img.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        name="postCoverAlt"
                        value={postCoverAlt}
                        onChange={(e) => setPostCoverAlt(e.target.value)}
                        aria-label="Describe the cover photo"
                        placeholder="Describe the photo for people who cannot see it"
                        className="mt-2 min-h-[40px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={postCover}
                        alt={postCoverAlt || "Selected cover"}
                        className="h-24 w-36 rounded-[8px] border border-[#D8D3C7] object-cover"
                      />
                      <label className="flex items-center gap-2 text-sm text-[#262924]">
                        <input
                          type="checkbox"
                          checked={postFeatured}
                          onChange={(e) => setPostFeatured(e.target.checked)}
                        />
                        <span>Feature on homepage magazine preview</span>
                      </label>
                    </div>
                  </div>

                  <div className="space-y-4 border-t border-[#EAE6DD] pt-4">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-[#262924]">
                        Article sections. Leave a blank line between paragraphs, start list items with • and write links as [words](/contact).
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setPostSections((prev) => [...prev, { ...EMPTY_SECTION }])
                        }
                        className="text-xs font-semibold text-[#3D5266] hover:underline"
                      >
                        + Add section
                      </button>
                    </div>

                    {postSections.map((sec, idx) => (
                      <div
                        key={idx}
                        className="space-y-2 rounded-[8px] border border-[#EAE6DD] bg-[#F5F3EE]/60 p-4"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            required={idx > 0}
                            aria-label={`Section ${idx + 1} heading`}
                            name={`sectionHeading-${idx}`}
                            value={sec.heading}
                            onChange={(e) =>
                              setPostSections((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, heading: e.target.value }
                                    : item
                                )
                              )
                            }
                            placeholder={idx > 0 ? `Section ${idx + 1} heading` : "Opening section heading (optional)"}
                            className="min-h-[38px] flex-1 rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm font-medium"
                          />
                          {postSections.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPostSections((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              className="text-xs text-[#92352C] hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <textarea
                          required
                          rows={4}
                          aria-label={`Section ${idx + 1} text`}
                          name={`sectionBody-${idx}`}
                          value={sec.bodyText}
                          onChange={(e) =>
                            setPostSections((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, bodyText: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="Write practical guidance in clear Indian English..."
                          className="w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] p-3 text-sm"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="submit"
                      data-testid="blog-editor-submit"
                      disabled={savingPost}
                      className="min-h-[44px] rounded-full bg-[#262924] px-6 text-sm font-semibold text-[#FFFFFF] hover:bg-[#3D5266] disabled:opacity-60"
                    >
                      {savingPost
                        ? "Saving article..."
                        : editingPostId
                          ? "Save changes"
                          : "Save & publish article"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorOpen(false)}
                      className="min-h-[44px] rounded-full border border-[#D8D3C7] px-5 text-sm font-medium text-[#262924]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div data-testid="cms-posts-list" className="grid gap-4">
                {posts.map((post) => (
                  <article
                    key={post.id}
                    data-testid={`cms-post-${post.slug}`}
                    className="flex flex-col justify-between gap-4 rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-5 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-start gap-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={post.coverImage}
                        alt={post.coverAlt}
                        className="h-16 w-24 shrink-0 rounded-[8px] object-cover"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              post.status === "published"
                                ? "bg-[#ECF2EE] text-[#2F6248]"
                                : "bg-[#F5F3EE] text-[#52564F]"
                            }`}
                          >
                            {post.status}
                          </span>
                          <span className="text-xs font-medium text-[#5B7186]">
                            {post.category} · {post.readTime}
                          </span>
                        </div>
                        <h3 className="mt-1 text-base font-semibold text-[#262924]">
                          {post.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#52564F]">
                          /{post.slug} · Updated {formatIndiaDate(post.updatedAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {post.status === "published" && (
                        <Link
                          href={`/blog/${post.slug}`}
                          className="min-h-[36px] rounded-full border border-[#D8D3C7] px-3.5 py-1.5 text-xs font-medium text-[#262924] hover:bg-[#EAE6DD]"
                        >
                          View live
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleTogglePublish(post)}
                        className="min-h-[36px] rounded-full border border-[#D8D3C7] px-3.5 text-xs font-medium text-[#262924] hover:bg-[#EAE6DD]"
                      >
                        {post.status === "published" ? "Unpublish" : "Publish"}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditPost(post)}
                        className="min-h-[36px] rounded-full bg-[#3D5266] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#262924]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        data-testid={`cms-delete-${post.slug}`}
                        aria-label={`Delete ${post.title}`}
                        onClick={() => void handleDeletePost(post)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#B54B3C]/40 px-3 text-xs font-medium text-[#92352C] hover:bg-[#FDF3F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
          {activeTab === "outreach" && <OwnerOutreachTab onNotice={setNotice} />}
          {activeTab === "operations" && (
            <>
              <RentalsAndBookingsTab
                analytics={analytics}
                securityEvents={securityEvents}
                webhookDeliveries={webhookDeliveries}
              />
              <OmnichannelIntegrationsPanel />
            </>
          )}
        </>
      )}
    </div>
  );
}
