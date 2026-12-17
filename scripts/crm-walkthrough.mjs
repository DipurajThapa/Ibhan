/**
 * Modular CRM workflow walkthrough (synthetic data, isolated temp DB, mock Frappe).
 *   node scripts/crm-walkthrough.mjs serve      # start isolated server (keep running)
 *   node scripts/crm-walkthrough.mjs step <1-8> # run ONE step + dashboard screenshots
 * State lives in %TEMP%/ibhan-walkthrough/state.json so each step is a small, separate run.
 */
import { spawn } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";

const PORT = 3240;
const FRAPPE_PORT = 3241;
const BASE = `http://127.0.0.1:${PORT}`;
const WORK = path.join(tmpdir(), "ibhan-walkthrough");
const STATE = path.join(WORK, "state.json");
const SHOTS =
  process.env.SHOT_DIR ||
  "C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\fb172169-b976-4f57-8d84-1d3f0c92393a\\walkthrough";
const S = {
  ADMIN_PASSWORD: "Synthetic-admin-only",
  RESIDENT_PASSWORD: "Synthetic-resident-only",
  CRON_SECRET: "wt-cron-secret",
  FRAPPE_API_KEY: "wt_key",
  FRAPPE_API_SECRET: "wt_secret",
  FRAPPE_WEBHOOK_SECRET: "wt_hook",
  WHATSAPP_VERIFY_TOKEN: "wt_verify",
  WHATSAPP_APP_SECRET: "wt_wa_secret",
};

const load = () => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : {});
const save = (s) => fs.writeFileSync(STATE, JSON.stringify(s, null, 2));

// ---------- serve ----------
async function serve() {
  fs.mkdirSync(WORK, { recursive: true });
  fs.mkdirSync(SHOTS, { recursive: true });
  const frappe = { leads: new Map(), calls: [], notes: [] };
  http
    .createServer(async (req, res) => {
      const url = new URL(req.url, "http://x");
      if (url.pathname === "/__state") {
        res.end(JSON.stringify({ leads: [...frappe.leads.values()], calls: frappe.calls, notes: frappe.notes }));
        return;
      }
      if (req.headers.authorization !== `token ${S.FRAPPE_API_KEY}:${S.FRAPPE_API_SECRET}`) {
        res.writeHead(401).end("{}");
        return;
      }
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
      const send = (d) => res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ data: d }));
      if (url.pathname === "/api/resource/CRM%20Lead" && req.method === "GET") {
        const ref = JSON.parse(url.searchParams.get("filters") || "[]")?.[0]?.[2];
        const hit = frappe.leads.get(ref);
        return send(hit ? [{ name: hit.name }] : []);
      }
      if (url.pathname === "/api/resource/CRM%20Lead" && req.method === "POST") {
        const doc = { name: `CRM-LEAD-${String(frappe.leads.size + 1).padStart(4, "0")}`, ...body };
        frappe.leads.set(body.custom_ibhan_ref_id, doc);
        return send(doc);
      }
      if (url.pathname.startsWith("/api/resource/CRM%20Lead/") && req.method === "PUT") {
        const prev = frappe.leads.get(body.custom_ibhan_ref_id) || {};
        const doc = { ...prev, ...body, name: decodeURIComponent(url.pathname.split("/").pop()) };
        frappe.leads.set(body.custom_ibhan_ref_id, doc);
        return send(doc);
      }
      if (url.pathname === "/api/resource/CRM%20Call%20Log") return send((frappe.calls.push(body), body));
      if (url.pathname === "/api/resource/CRM%20Note") return send((frappe.notes.push(body), body));
      res.writeHead(404).end("{}");
    })
    .listen(FRAPPE_PORT, "127.0.0.1");

  const dbPath = path.join(WORK, `db-${randomUUID()}`, "wt.db");
  const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    env: {
      ...process.env,
      ...S,
      DATABASE_PATH: dbPath,
      IBHAN_DEMO_SEED: "true",
      RESEND_API_KEY: "",
      GEMINI_API_KEY: "",
      FRAPPE_CRM_ENABLED: "true",
      FRAPPE_BASE_URL: `http://127.0.0.1:${FRAPPE_PORT}`,
      IBHAN_UPI_VPA: "synthetic@invalid",
    },
    stdio: "ignore",
  });
  for (let i = 0; i < 90; i++) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  save({ dbPath, started: new Date().toISOString() });
  console.log("READY", BASE, "db:", dbPath);
  process.on("SIGINT", () => (next.kill(), process.exit(0)));
  await new Promise(() => {});
}

// ---------- helpers ----------
async function adminSession() {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@ibhan.in", password: S.ADMIN_PASSWORD }),
  });
  if (r.status !== 200) throw new Error(`admin login ${r.status}`);
  return r.headers.get("set-cookie").split(";")[0].split("=")[1];
}
const api = (cookie) => async (method, p, body) => {
  const r = await fetch(`${BASE}${p}`, {
    method,
    headers: { "Content-Type": "application/json", Cookie: `ibhan_session=${cookie}`, Origin: BASE },
    body: body ? JSON.stringify(body) : undefined,
  });
  let j = null;
  try {
    j = await r.json();
  } catch {}
  return { status: r.status, json: j };
};
const pub = async (method, p, body, headers = {}) => {
  const r = await fetch(`${BASE}${p}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  let j = null;
  try {
    j = await r.json();
  } catch {}
  return { status: r.status, json: j };
};

async function shoot(step, label, tabs, extra) {
  const cookie = await adminSession();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addCookies([{ name: "ibhan_session", value: cookie, url: BASE }]);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  const saved = [];
  for (const tab of tabs) {
    await page.getByTestId(`admin-tab-${tab}`).click().catch(() => {});
    await page.waitForTimeout(1200);
    const f = path.join(SHOTS, `step${step}-${label}-${tab}.png`);
    await page.screenshot({ path: f, fullPage: false });
    saved.push(f);
  }
  if (extra) saved.push(...(await extra(ctx)));
  await browser.close();
  return saved;
}

const slotDate = () => {
  const d = new Date(Date.now() + 86400000);
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const frappeState = async () => (await fetch(`http://127.0.0.1:${FRAPPE_PORT}/__state`)).json();
const findLead = async (A, email) => (await A("GET", "/api/admin/crm/leads")).json.leads.find((l) => l.email === email);

// ---------- steps ----------
async function step(n) {
  const st = load();
  const cookie = await adminSession();
  const A = api(cookie);
  const out = { step: n };
  let tabs = ["overview", "pipeline"];
  let label = "";
  let extra;

  if (n === 1) {
    label = "lead-intake";
    st.email = `owner.${Date.now()}@example.com`;
    const lead = await pub("POST", "/api/leads", {
      leadType: "vacant_care_assessment", sourcePage: "/property-management", fullName: "Debashish Bose",
      phone: "+91 98300 66554", email: st.email, locality: "Godrej Se7en, Joka", ownerLocation: "nri", whatsappConsent: true,
    });
    const cb = await pub("POST", "/api/callbacks", { fullName: "Riya Sen", phone: "+91 98300 77665", locality: "DTC Southern Heights, Joka", whatsappConsent: false });
    st.leadRef = lead.json.referenceId;
    const l = await findLead(A, st.email);
    st.leadId = l.id;
    out.result = { leadStatus: lead.status, leadRef: st.leadRef, callbackRef: cb.json.referenceId, score: l.leadScore, priority: l.priority, coordinator: l.assignedCoordinator, stage: l.stage, tasks: l.tasks.length };
  } else if (n === 2) {
    label = "dedup-qualification";
    const again = await pub("POST", "/api/leads", { leadType: "vacant_care_assessment", sourcePage: "/property-management", fullName: "Debashish Bose", phone: "098300-66554", email: st.email, locality: "Godrej Se7en, Joka" });
    const a = await A("PATCH", `/api/admin/crm/leads/${st.leadId}`, { stage: "contacted", staffNotes: "Spoke on call; NRI in Dubai." });
    const b = await A("PATCH", `/api/admin/crm/leads/${st.leadId}`, { stage: "qualified" });
    out.result = { duplicateMergedIntoSameRef: again.json.referenceId === st.leadRef, patchContacted: a.status, patchQualified: b.status, stage: b.json.lead.stage, tasks: b.json.lead.tasks.length };
  } else if (n === 3) {
    label = "visit-booking";
    const apt = await pub("POST", "/api/appointments", { appointmentType: "owner_consultation", fullName: "Debashish Bose", phone: "+91 98300 66554", email: st.email, locality: "Godrej Se7en, Joka", scheduledDate: slotDate(), timeSlot: "10:00–11:00 IST", leadReferenceId: st.leadRef });
    const l = await findLead(A, st.email);
    out.result = { status: apt.status, appointmentRef: apt.json?.appointment?.referenceId ?? apt.json?.referenceId, date: slotDate(), leadStageNow: l.stage };
    tabs = ["overview", "pipeline", "operations"];
  } else if (n === 4) {
    label = "agreement-and-payment";
    const agr = await A("POST", "/api/admin/agreements", { leadId: st.leadId, templateType: "property_management", customerName: "Debashish Bose", customerEmail: st.email, customerPhone: "+91 98300 66554", propertySummary: "Flat 7C, Godrej Se7en, Joka", monthlyFee: 2500 });
    st.signToken = agr.json.agreement.signToken;
    const browser = await chromium.launch();
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    await page.goto(`${BASE}/agreements/sign/${st.signToken}`, { waitUntil: "networkidle" });
    await page.locator("#signer-consent").check();
    await page.getByRole("button", { name: "Accept and sign agreement" }).click();
    await page.getByTestId("agreement-signed-banner").waitFor();
    await page.screenshot({ path: path.join(SHOTS, "step4-client-agreement-signed.png") });
    await page.getByRole("link", { name: "Proceed to UPI payment" }).click();
    await page.waitForURL(/\/payments\//);
    await page.locator("#payment-utr").fill("435198204112");
    await page.getByRole("button", { name: "Submit UPI reference for verification" }).click();
    await page.getByText("435198204112").waitFor();
    await page.screenshot({ path: path.join(SHOTS, "step4-client-utr-submitted.png") });
    await browser.close();
    const blocked = await A("POST", "/api/admin/onboarding/convert", { leadId: st.leadId });
    out.result = { agreementStatus: agr.status, conversionGateBeforeVerification: blocked.status, note: "400 = onboarding locked until payment verified" };
    tabs = ["overview", "operations"];
  } else if (n === 5) {
    label = "payment-verification";
    const pays = (await A("GET", "/api/admin/payments")).json.payments;
    const pay = pays.find((p) => p.leadId === st.leadId);
    const v = await A("PATCH", `/api/admin/payments/${pay.id}`, { action: "verify", notes: "Matched on bank statement (synthetic)" });
    out.result = { before: pay.status, verifyHttp: v.status, after: v.json.payment.status, receipt: v.json.payment.receiptNumber };
    tabs = ["overview", "operations"];
  } else if (n === 6) {
    label = "owner-onboarding";
    const conv = await A("POST", "/api/admin/onboarding/convert", { leadId: st.leadId, unitNumber: "7C", servicePackage: "vacant_care" });
    st.propertyId = conv.json.propertyId;
    st.ownerPassword = conv.json.initialPassword;
    let activated = false;
    for (const t of conv.json.tasks) {
      const d = await A("PATCH", `/api/admin/onboarding/tasks/${t.id}`);
      activated = activated || d.json.propertyActivated;
    }
    const l = await findLead(A, st.email);
    out.result = { convertHttp: conv.status, propertyId: st.propertyId, checklistTasks: conv.json.tasks.length, propertyActivated: activated, leadStageNow: l.stage };
    tabs = ["overview", "pipeline", "operations"];
    extra = async () => {
      const lr = await pub("POST", "/api/auth/login", { email: st.email, password: st.ownerPassword });
      const oc = lr.json && (await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: st.email, password: st.ownerPassword }) })).headers.get("set-cookie").split(";")[0].split("=")[1];
      const c2 = await (await chromium.launch()).newContext({ viewport: { width: 1280, height: 900 } });
      await c2.addCookies([{ name: "ibhan_session", value: oc, url: BASE }]);
      const p = await c2.newPage();
      await p.goto(`${BASE}/owner`, { waitUntil: "networkidle" });
      await p.waitForTimeout(1000);
      const f = path.join(SHOTS, "step6-owner-portal.png");
      await p.screenshot({ path: f });
      await c2.browser().close();
      return [f];
    };
  } else if (n === 7) {
    label = "frappe-sync";
    const run = await pub("POST", "/api/internal/run-jobs", null, { Authorization: `Bearer ${S.CRON_SECRET}` });
    const fs1 = await frappeState();
    const lead = fs1.leads.find((x) => x.custom_ibhan_ref_id === st.leadRef);
    out.result = { runJobsHttp: run.status, crmOutbox: run.json?.crmOutbox, frappeLeadCount: fs1.leads.length, thisLeadInFrappe: lead && { name: lead.name, status: lead.status, score: lead.custom_lead_score, priority: lead.custom_priority, consent: lead.custom_whatsapp_consent } };
    tabs = ["overview", "operations"];
  } else if (n === 8) {
    label = "ai-chat-whatsapp-optout";
    const chat = await pub("POST", "/api/chat", { message: "I am an NRI owner in DTC Southern Heights, call me at +91 98300 12121" });
    const wa = async (id, text) => {
      const raw = JSON.stringify({ entry: [{ changes: [{ value: { contacts: [{ profile: { name: "Test" } }], messages: [{ id, from: "919830012121", type: "text", text: { body: text } }] } }] }] });
      const sig = `sha256=${createHmac("sha256", S.WHATSAPP_APP_SECRET).update(raw).digest("hex")}`;
      const r = await fetch(`${BASE}/api/integrations/whatsapp/webhook`, { method: "POST", headers: { "Content-Type": "application/json", "X-Hub-Signature-256": sig }, body: raw });
      return (await r.json()).results?.[0]?.status;
    };
    const stop = await wa("wamid.s1", "STOP.");
    const after = await wa("wamid.s2", "hello again");
    const handoff = await pub("POST", "/api/chat", { message: "Please connect me to a human coordinator" });
    out.result = { aiLeadRef: chat.json.leadRef, mode: chat.mode ?? chat.json.mode, whatsappStop: stop, messageAfterStop: after, handoffRequested: handoff.json.handoffRequested };
  } else {
    throw new Error("steps are 1-8");
  }

  const overview = (await A("GET", "/api/admin/overview")).json;
  out.dashboardStats = overview.stats;
  out.crmOutbox = { pending: overview.crmOutbox?.pending, delivered: overview.crmOutbox?.delivered, deadLetter: overview.crmOutbox?.deadLetter };
  save(st);
  out.screenshots = await shoot(n, label, tabs, extra);
  console.log(JSON.stringify(out, null, 1));
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === "final") {
  const cookie = await adminSession();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addCookies([{ name: "ibhan_session", value: cookie, url: BASE }]);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  for (const tab of ["overview", "pipeline", "operations"]) {
    await page.getByTestId(`admin-tab-${tab}`).click().catch(() => {});
    await page.waitForTimeout(1500);
    const f = path.join(SHOTS, `final-${tab}-fullpage.png`);
    await page.screenshot({ path: f, fullPage: true });
    console.log(f);
  }
  await browser.close();
} else if (cmd === "serve") await serve();
else if (cmd === "step") await step(Number(arg));
else console.log("usage: serve | step <1-8>");
