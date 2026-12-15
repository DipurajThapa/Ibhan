"use client";

import { LeadPipelineTab } from "@/components/admin/LeadPipelineTab";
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

const EMPTY_SECTION: EditorSection = {
  heading: "",
  bodyText: "",
};

function formatDate(iso: string): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function AdminConsoleClient({ admin }: AdminConsoleClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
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

  // CRM drafts keyed by id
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
  const [postAuthor, setPostAuthor] = useState("Ibhan Joka Operations Team");
  const [postCover, setPostCover] = useState<string>(BLOG_COVER_LIBRARY[0].src);
  const [postCoverAlt, setPostCoverAlt] = useState<string>(
    BLOG_COVER_LIBRARY[0].label
  );
  const [postStatus, setPostStatus] = useState<BlogPostStatus>("published");
  const [postFeatured, setPostFeatured] = useState(false);
  const [postSections, setPostSections] = useState<EditorSection[]>([
    { heading: "Key checklist for Joka homeowners", bodyText: "" },
  ]);
  const [savingPost, setSavingPost] = useState(false);

  const applyLoadedPayload = useCallback(
    (payload: {
      ov: { stats: AdminOverviewStats };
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
      setLeads(payload.ld.leads);
      setPipelineSummary(payload.ld.summary);
      setCrmTasks(payload.tk.tasks);
      setEnquiries(payload.enq.enquiries);
      setCallbacks(payload.cb.callbacks);
      setTenantRequests(payload.rep.requests);
      setSubscribers(payload.sub.subscribers);
      setResidents(payload.res.residents);
      setPosts(payload.ps.posts);

      setEnquiryDrafts(
        Object.fromEntries(
          payload.enq.enquiries.map((item) => [
            item.id,
            { status: item.status, staffNotes: item.staffNotes },
          ])
        )
      );
      setCallbackDrafts(
        Object.fromEntries(
          payload.cb.callbacks.map((item) => [
            item.id,
            { status: item.status, staffNotes: item.staffNotes },
          ])
        )
      );
      setRepairDrafts(
        Object.fromEntries(
          payload.rep.requests.map((item) => [
            item.id,
            {
              status: item.status,
              assignedTo: item.assignedTo,
              staffNotes: item.staffNotes,
            },
          ])
        )
      );
    },
    []
  );

  const fetchAllWorkspaceData = useCallback(async () => {
    const [ovRes, ldRes, tkRes, enqRes, cbRes, repRes, subRes, resRes, postRes] =
      await Promise.all([
        fetch("/api/admin/overview"),
        fetch("/api/admin/crm/leads"),
        fetch("/api/admin/crm/tasks"),
        fetch("/api/admin/crm/enquiries"),
        fetch("/api/admin/crm/callbacks"),
        fetch("/api/admin/crm/tenant-requests"),
        fetch("/api/admin/crm/subscribers"),
        fetch("/api/admin/crm/residents"),
        fetch("/api/admin/posts"),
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
      { stats: AdminOverviewStats },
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
    return () => {
      active = false;
    };
  }, [applyLoadedPayload, fetchAllWorkspaceData]);

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  }

  function startNewPost() {
    setEditingPostId(null);
    setPostTitle("");
    setPostSlug("");
    setPostCategory(BLOG_CATEGORIES[0]);
    setPostSummary("");
    setPostAuthor("Ibhan Joka Operations Team");
    setPostCover(BLOG_COVER_LIBRARY[0].src);
    setPostCoverAlt(BLOG_COVER_LIBRARY[0].label);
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

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: postTitle,
          slug: postSlug || undefined,
          summary: postSummary,
          category: postCategory,
          authorName: postAuthor,
          coverImage: postCover,
          coverAlt: postCoverAlt || postTitle,
          status: postStatus,
          featured: postFeatured,
          bodySections,
        }),
      });

      const payload = (await response.json()) as {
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

  async function handleTogglePublish(post: BlogPostDetail) {
    setError(null);
    setNotice(null);
    const nextStatus: BlogPostStatus =
      post.status === "published" ? "draft" : "published";
    const res = await fetch(`/api/admin/posts/${post.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setNotice(`"${post.title}" moved to ${nextStatus}.`);
      await loadWorkspaceData();
    }
  }

  async function handleDeletePost(post: BlogPostDetail) {
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/admin/posts/${post.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setNotice(`Removed article "${post.title}".`);
      if (editingPostId === post.id) {
        setEditorOpen(false);
      }
      await loadWorkspaceData();
    }
  }

  async function saveEnquiryRow(id: number) {
    const draft = enquiryDrafts[id];
    if (!draft) return;
    setSavingRowKey(`enq-${id}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/crm/enquiries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error("Failed to update owner enquiry.");
      setNotice("Owner enquiry CRM status saved.");
      await loadWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSavingRowKey(null);
    }
  }

  async function saveCallbackRow(id: number) {
    const draft = callbackDrafts[id];
    if (!draft) return;
    setSavingRowKey(`cb-${id}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/crm/callbacks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error("Failed to update callback request.");
      setNotice("Callback request updated.");
      await loadWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSavingRowKey(null);
    }
  }

  async function saveRepairRow(id: number) {
    const draft = repairDrafts[id];
    if (!draft) return;
    setSavingRowKey(`rep-${id}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/crm/tenant-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error("Failed to update repair request.");
      setNotice("Resident repair status synced with Resident Portal.");
      await loadWorkspaceData();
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
      const res = await fetch("/api/admin/crm/residents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newResident),
      });
      const data = (await res.json()) as { error?: string };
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
            { id: "pipeline", label: `Lead Pipeline (${leads.length})` },
            { id: "crm", label: `Owner Forms (${enquiries.length})` },
            { id: "repairs", label: `Resident Repairs (${tenantRequests.length})` },
            { id: "subscribers", label: `Subscribers (${subscribers.length})` },
            { id: "blog", label: `Blog CMS (${posts.length})` },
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
          role="alert"
          className="rounded-[10px] border border-[#B54B3C]/40 bg-[#FDF3F2] px-4 py-3 text-sm font-medium text-[#8F2D22]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-8 text-base text-[#52564F]">
          Loading Joka operational records...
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
                                {item.referenceId} · {formatDate(item.createdAt)}
                              </span>
                              <h2 className="mt-1 text-lg font-semibold text-[#262924]">
                                {item.fullName} — {item.locality}
                              </h2>
                              <p className="text-sm text-[#52564F]">
                                {item.propertyType} ({item.propertyStatus}) ·{" "}
                                {item.serviceScope} · {item.configuration || "Config N/A"} · Owner location:{" "}
                                {item.ownerLocation}
                              </p>
                              <p className="mt-1 text-sm text-[#1E211D]">
                                Phone: {item.phone} · Email: {item.email} · Prefers:{" "}
                                {item.preferredContactTime}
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
                            {cb.referenceId} · {formatDate(cb.createdAt)}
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
                            {req.referenceId} · {formatDate(req.createdAt)}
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
                    Active Joka Resident Logins ({residents.length})
                  </h3>
                  <ul className="mt-3 divide-y divide-[#EAE6DD] text-sm">
                    {residents.map((res) => (
                      <li key={res.id} className="py-2.5">
                        <p className="font-semibold text-[#262924]">{res.fullName}</p>
                        <p className="text-xs text-[#52564F]">
                          {res.propertyReference}
                        </p>
                        <p className="text-xs text-[#5B7186]">{res.email}</p>
                      </li>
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
                          {formatDate(sub.subscribedAt)}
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
                      <label className="block text-sm font-semibold text-[#262924]">
                        Headline
                      </label>
                      <input
                        type="text"
                        required
                        name="postTitle"
                        value={postTitle}
                        onChange={(e) => setPostTitle(e.target.value)}
                        placeholder="e.g. Pre-handover balcony checks for Godrej Se7en flats"
                        className="mt-1 min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-[#262924]">
                        URL Slug (optional — auto-generated if blank)
                      </label>
                      <input
                        type="text"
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
                      <label className="block text-sm font-semibold text-[#262924]">
                        Category
                      </label>
                      <select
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
                      <label className="block text-sm font-semibold text-[#262924]">
                        Publication Status
                      </label>
                      <select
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
                      <label className="block text-sm font-semibold text-[#262924]">
                        Author attribution
                      </label>
                      <input
                        type="text"
                        name="postAuthor"
                        value={postAuthor}
                        onChange={(e) => setPostAuthor(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-[#262924]">
                      Editorial Summary
                    </label>
                    <textarea
                      required
                      rows={2}
                      name="postSummary"
                      value={postSummary}
                      onChange={(e) => setPostSummary(e.target.value)}
                      placeholder="Concise two-sentence summary for the blog index and metadata."
                      className="mt-1 w-full rounded-[8px] border border-[#D8D3C7] p-3 text-sm"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-sm font-semibold text-[#262924]">
                        Cover Photograph
                      </label>
                      <select
                        name="postCover"
                        value={postCover}
                        onChange={(e) => {
                          const found = BLOG_COVER_LIBRARY.find(
                            (img) => img.src === e.target.value
                          );
                          setPostCover(e.target.value);
                          if (found) setPostCoverAlt(found.label);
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
                        placeholder="Cover image alt text"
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
                        Article Sections (separate paragraphs with a blank line)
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
                            required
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
                            placeholder={`Section ${idx + 1} heading`}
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
                              className="text-xs text-[#8F2D22] hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <textarea
                          required
                          rows={4}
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
                          /{post.slug} · Updated {formatDate(post.updatedAt)}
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
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#B54B3C]/40 px-3 text-xs font-medium text-[#8F2D22] hover:bg-[#FDF3F2]"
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
        </>
      )}
    </div>
  );
}
