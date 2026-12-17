/**
 * End-to-end verification using 100% free local mock servers (no paid Frappe Cloud,
 * Meta WhatsApp, Exotel, or Gemini API keys required).
 *
 * Tests live wire protocols:
 * 1. Frappe CRM REST API outage -> durable outbox retry -> idempotent recovery
 * 2. Frappe HMAC-SHA256 inbound webhook -> stage sync, loop prevention, forged-won block
 * 3. Meta WhatsApp GET challenge + X-Hub-Signature-256 AI reply + instant STOP DPDP opt-out
 * 4. Exotel Voice webhook -> PAN/Aadhaar redaction + Frappe CRM Call Log sync
 * 5. Private Document Vault (PDF magic-byte check, Aadhaar masking, signed URL, RBAC)
 * 6. Vendor Directory + DPDP Right-to-Erasure across all tables + Frappe consent sync
 */

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";

const SECRETS = {
  ADMIN_PASSWORD: "Synthetic-admin-only",
  RESIDENT_PASSWORD: "Synthetic-resident-only",
  CRON_SECRET: "local-test-cron-secret-123",
  FRAPPE_API_KEY: "test_frappe_key",
  FRAPPE_API_SECRET: "test_frappe_secret",
  FRAPPE_WEBHOOK_SECRET: "test_frappe_webhook_secret",
  WHATSAPP_VERIFY_TOKEN: "test_wa_verify_token",
  WHATSAPP_APP_SECRET: "test_wa_app_secret",
  EXOTEL_WEBHOOK_SECRET: "test_exotel_secret",
};

function startMockFrappeServer() {
  const state = {
    outage: false,
    leads: new Map(), // refId -> doc
    callLogs: [],
    notes: [],
  };

  const server = http.createServer(async (req, res) => {
    const auth = req.headers.authorization || "";
    const expectedAuth = `token ${SECRETS.FRAPPE_API_KEY}:${SECRETS.FRAPPE_API_SECRET}`;
    if (auth !== expectedAuth) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ message: "Unauthorized token" }));
      return;
    }

    if (state.outage) {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ message: "Simulated Frappe outage" }));
      return;
    }

    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString("utf8");
    const body = raw ? JSON.parse(raw) : {};
    const url = new URL(req.url || "/", "http://127.0.0.1");

    if (url.pathname === "/api/resource/CRM%20Lead" && req.method === "GET") {
      const filtersRaw = url.searchParams.get("filters") || "[]";
      const filters = JSON.parse(filtersRaw);
      const refId = filters?.[0]?.[2];
      const existing = refId ? state.leads.get(refId) : undefined;
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: existing ? [{ name: existing.name }] : [] }));
      return;
    }

    if (url.pathname === "/api/resource/CRM%20Lead" && req.method === "POST") {
      const refId = body.custom_ibhan_ref_id;
      const name = `CRM-LEAD-2026-${String(state.leads.size + 1).padStart(5, "0")}`;
      const doc = { name, ...body };
      state.leads.set(refId, doc);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: doc }));
      return;
    }

    if (url.pathname.startsWith("/api/resource/CRM%20Lead/") && req.method === "PUT") {
      const name = decodeURIComponent(url.pathname.split("/").pop() || "");
      const refId = body.custom_ibhan_ref_id;
      const prev = state.leads.get(refId) || {};
      const doc = { ...prev, ...body, name };
      state.leads.set(refId, doc);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: doc }));
      return;
    }

    if (url.pathname === "/api/resource/CRM%20Call%20Log" && req.method === "POST") {
      const doc = { name: `CALL-${state.callLogs.length + 1}`, ...body };
      state.callLogs.push(doc);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: doc }));
      return;
    }

    if (url.pathname === "/api/resource/CRM%20Note" && req.method === "POST") {
      const doc = { name: `NOTE-${state.notes.length + 1}`, ...body };
      state.notes.push(doc);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: doc }));
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: `Unhandled mock path: ${url.pathname}` }));
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port, state });
    });
  });
}

async function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${url}/api/health`);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Server at ${url} did not become ready in time`);
}

async function main() {
  const mockFrappe = await startMockFrappeServer();
  const appPort = 3199;
  const appUrl = `http://127.0.0.1:${appPort}`;
  const tempDb = path.join(tmpdir(), `ibhan-free-int-${randomUUID()}`, "test.db");

  const nextProc = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(appPort), "-H", "127.0.0.1"],
    {
      env: {
        ...process.env,
        DATABASE_PATH: tempDb,
        IBHAN_DEMO_SEED: "true",
        RESEND_API_KEY: "",
        GEMINI_API_KEY: "",
        FRAPPE_CRM_ENABLED: "true",
        FRAPPE_BASE_URL: `http://127.0.0.1:${mockFrappe.port}`,
        ...SECRETS,
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  try {
    await waitForServer(appUrl);
    console.log("1. Started isolated Ibhan PM + Mock Frappe CRM server");

    // Sign in as admin
    const loginRes = await fetch(`${appUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@ibhan.in", password: SECRETS.ADMIN_PASSWORD }),
    });
    assert.equal(loginRes.status, 200);
    const adminCookie = (loginRes.headers.get("set-cookie") || "").split(";")[0];

    // --- TEST 1: Frappe Outage -> Website Never Fails -> Outbox Recovers Cleanly ---
    mockFrappe.state.outage = true;
    const leadRes = await fetch(`${appUrl}/api/leads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadType: "nri_consultation",
        sourcePage: "/property-management",
        fullName: "Arjun Sen NRI",
        phone: "+91 9830099887",
        email: "arjun.sen@example.com",
        locality: "Godrej Se7en, Joka",
        ownerLocation: "nri",
        whatsappConsent: true,
      }),
    });
    assert.ok(leadRes.status === 200 || leadRes.status === 201, `Expected 200/201, got ${leadRes.status}`);
    const leadJson = await leadRes.json();
    assert.match(leadJson.referenceId, /^IBH-LD-/);

    // Run job during outage -> retries, does not drop
    const runOutage = await fetch(`${appUrl}/api/internal/run-jobs`, {
      method: "POST",
      headers: { Authorization: `Bearer ${SECRETS.CRON_SECRET}` },
    });
    const runOutageJson = await runOutage.json();
    assert.equal(runOutageJson.crmOutbox.retrying >= 1, true);
    assert.equal(mockFrappe.state.leads.size, 0);

    // Restore Frappe -> force immediate retry via admin outbox API -> delivered with 0 duplicates
    mockFrappe.state.outage = false;
    const outboxList = await (
      await fetch(`${appUrl}/api/admin/integrations/outbox`, { headers: { Cookie: adminCookie } })
    ).json();
    const targetItem = outboxList.outbox.recent.find((r) => r.entityRef === leadJson.referenceId);
    assert.ok(targetItem, "Lead must be in crm_sync_outbox");

    const retryRes = await fetch(`${appUrl}/api/admin/integrations/outbox`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie, Origin: appUrl },
      body: JSON.stringify({ action: "retry", id: targetItem.id }),
    });
    assert.equal(retryRes.status, 200);
    assert.equal(mockFrappe.state.leads.size, 1);
    const syncedLead = mockFrappe.state.leads.get(leadJson.referenceId);
    assert.equal(syncedLead.custom_ibhan_ref_id, leadJson.referenceId);
    console.log("2. PASSED: Frappe outage resilience + idempotent outbox recovery");

    // --- TEST 2: Frappe Signed Inbound Webhook (Stage Sync, Loop Guard, Won Block) ---
    async function sendFrappeWebhook(payloadObj) {
      const raw = JSON.stringify(payloadObj);
      const sig = createHmac("sha256", SECRETS.FRAPPE_WEBHOOK_SECRET).update(raw, "utf8").digest("base64");
      return fetch(`${appUrl}/api/integrations/frappe/webhook`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Frappe-Webhook-Signature": sig,
        },
        body: raw,
      });
    }

    const validStage = await sendFrappeWebhook({
      doctype: "CRM Lead",
      name: syncedLead.name,
      modified: "2026-12-17 01:00:00",
      modified_by: "coordinator@ibhan.in",
      custom_ibhan_ref_id: leadJson.referenceId,
      status: "Qualified",
    });
    const validStageJson = await validStage.json();
    assert.equal(validStageJson.updated, true);
    assert.equal(validStageJson.nextStage, "qualified");

    // Loop prevention check
    const loopRes = await sendFrappeWebhook({
      doctype: "CRM Lead",
      name: syncedLead.name,
      modified: "2026-12-17 01:01:00",
      modified_by: "ibhan-sync@ibhan.in",
      custom_ibhan_ref_id: leadJson.referenceId,
      status: "Contacted",
    });
    assert.equal((await loopRes.json()).reason, "sync_loop_prevented");

    // Forged "Won" status must NOT advance lead to 'won'
    const forgedWon = await sendFrappeWebhook({
      doctype: "CRM Lead",
      name: syncedLead.name,
      modified: "2026-12-17 01:02:00",
      modified_by: "coordinator@ibhan.in",
      custom_ibhan_ref_id: leadJson.referenceId,
      status: "Won",
    });
    assert.equal((await forgedWon.json()).nextStage, "qualified");
    console.log("3. PASSED: Frappe HMAC webhook stage sync, loop guard, and forged-won block");

    // --- TEST 3: Meta WhatsApp Cloud API Handshake + Signed AI Reply + Instant STOP Opt-Out ---
    const waChallenge = await fetch(
      `${appUrl}/api/integrations/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=${SECRETS.WHATSAPP_VERIFY_TOKEN}&hub.challenge=challenge_ok_99`
    );
    assert.equal(waChallenge.status, 200);
    assert.equal(await waChallenge.text(), "challenge_ok_99");

    async function sendWaMessage(msgId, from, text) {
      const raw = JSON.stringify({
        entry: [
          {
            changes: [
              {
                value: {
                  contacts: [{ profile: { name: "Arjun Sen NRI" }, wa_id: from }],
                  messages: [{ id: msgId, from, type: "text", text: { body: text } }],
                },
              },
            ],
          },
        ],
      });
      const sig = `sha256=${createHmac("sha256", SECRETS.WHATSAPP_APP_SECRET).update(raw, "utf8").digest("hex")}`;
      return fetch(`${appUrl}/api/integrations/whatsapp/webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Hub-Signature-256": sig },
        body: raw,
      });
    }

    const waChatRes = await sendWaMessage("wamid.001", "919830099887", "Show 2 BHK flats in Godrej Se7en");
    const waChatJson = await waChatRes.json();
    assert.equal(waChatJson.results[0].status, "replied:grounded_fallback");

    const waStopRes = await sendWaMessage("wamid.002", "919830099887", "STOP");
    const waStopJson = await waStopRes.json();
    assert.equal(waStopJson.results[0].status, "opted_out");
    console.log("4. PASSED: WhatsApp Cloud API verification, grounded AI reply, and instant STOP opt-out");

    // --- TEST 4: Exotel Voice Webhook + PII Redaction + Frappe CRM Call Log Sync ---
    const exotelRes = await fetch(`${appUrl}/api/integrations/voice/exotel`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Exotel-Secret": SECRETS.EXOTEL_WEBHOOK_SECRET,
      },
      body: JSON.stringify({
        CallSid: "EX-TEST-1001",
        From: "+91 9830077665",
        To: "+91 9611987667",
        Direction: "Incoming",
        Status: "Completed",
        Duration: 92,
        CallerName: "Riya Bose",
        Locality: "DTC Southern Heights, Joka",
        Intent: "rental",
        TranscriptSummary: "Caller shared Aadhaar 1234 5678 9012 and PAN ABCDE1234F for flat 402 visit.",
      }),
    });
    assert.equal(exotelRes.status, 200);
    const exotelJson = await exotelRes.json();
    assert.equal(exotelJson.summaryRedacted.includes("1234 5678 9012"), false);
    assert.equal(exotelJson.summaryRedacted.includes("ABCDE1234F"), false);
    assert.equal(exotelJson.summaryRedacted.includes("[REDACTED-ID]"), true);
    assert.equal(exotelJson.summaryRedacted.includes("[REDACTED-PAN]"), true);

    await fetch(`${appUrl}/api/internal/run-jobs`, {
      method: "POST",
      headers: { Authorization: `Bearer ${SECRETS.CRON_SECRET}` },
    });
    assert.equal(mockFrappe.state.callLogs.length, 1);
    assert.equal(mockFrappe.state.callLogs[0].id, "EX-TEST-1001");
    console.log("5. PASSED: Exotel Voice webhook PII redaction + Frappe CRM Call Log sync");

    // --- TEST 5: Vendor Directory + Private Document Vault (Aadhaar Masking & Signed URL) + DPDP Erasure ---
    const vendorRes = await fetch(`${appUrl}/api/admin/vendors`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie, Origin: appUrl },
      body: JSON.stringify({ name: "Suman Plumbing Joka", trade: "Plumbing", phone: "+91 9830055443" }),
    });
    assert.equal(vendorRes.status, 201);

    // Seed a synthetic property directly into the isolated temp SQLite DB to test Document Vault RBAC & masking
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(tempDb);
    const propInfo = db
      .prepare(
        `INSERT INTO properties (code, society, locality, unit_number, configuration, status, created_at, updated_at)
         VALUES ('IBH-PROP-TEST-1', 'Godrej Se7en', 'Joka', 'T1-402', '2 BHK', 'active', ?, ?)`
      )
      .run(new Date().toISOString(), new Date().toISOString());
    const testPropId = Number(propInfo.lastInsertRowid);
    db.close();

    const fakePdfBase64 = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF").toString("base64");
    const uploadRes = await fetch(`${appUrl}/api/documents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie, Origin: appUrl },
      body: JSON.stringify({
        propertyId: testPropId,
        category: "tenant_kyc",
        displayName: "Tenant Aadhaar Copy.pdf",
        rawIdRef: "1234 5678 9012",
        mimeType: "application/pdf",
        contentBase64: fakePdfBase64,
      }),
    });
    assert.equal(uploadRes.status, 201);
    const uploadJson = await uploadRes.json();
    assert.equal(uploadJson.document.maskedIdRef, "XXXXXXXX9012");

    // Download with valid 5-minute signed URL succeeds; tampered token fails 403
    const dlOk = await fetch(`${appUrl}${uploadJson.downloadUrl}`);
    assert.equal(dlOk.status, 200);
    assert.equal(dlOk.headers.get("content-type"), "application/pdf");

    const dlBad = await fetch(`${appUrl}/api/documents/${uploadJson.document.id}/download?token=bad:token:1:2`);
    assert.equal(dlBad.status, 403);

    // Resident without property_stakeholders link is denied 403
    const resLogin = await fetch(`${appUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "resident.joka@ibhan.in", password: SECRETS.RESIDENT_PASSWORD }),
    });
    const residentCookie = (resLogin.headers.get("set-cookie") || "").split(";")[0];
    const resDenied = await fetch(`${appUrl}/api/documents?propertyId=${testPropId}`, {
      headers: { Cookie: residentCookie },
    });
    assert.equal(resDenied.status, 403);

    // Test DPDP Right-to-Erasure on Arjun Sen NRI
    const eraseRes = await fetch(`${appUrl}/api/admin/privacy/erase`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie, Origin: appUrl },
      body: JSON.stringify({
        phone: "+91 9830099887",
        email: "arjun.sen@example.com",
        reason: "Synthetic DPDP erasure drill",
      }),
    });
    assert.equal(eraseRes.status, 200);
    const eraseJson = await eraseRes.json();
    assert.equal(eraseJson.leadsErased >= 1, true);
    assert.equal(eraseJson.contactsErased >= 1, true);

    // Drain outbox -> Frappe CRM receives erased/do_not_contact update
    await fetch(`${appUrl}/api/internal/run-jobs`, {
      method: "POST",
      headers: { Authorization: `Bearer ${SECRETS.CRON_SECRET}` },
    });
    const erasedRemote = mockFrappe.state.leads.get(leadJson.referenceId);
    assert.equal(erasedRemote.custom_do_not_contact, 1);
    assert.equal(erasedRemote.custom_whatsapp_consent, 0);
    console.log("6. PASSED: Vendor directory + DPDP Right-to-Erasure cascaded to Frappe CRM");

    console.log("\nALL FREE MOCK-SERVER INTEGRATION TESTS PASSED (6/6)!");
  } finally {
    nextProc.kill();
    mockFrappe.server.close();
  }
}

main().catch((err) => {
  console.error("Integration test failed:", err);
  process.exit(1);
});
