import { expect, test } from "@playwright/test";

test.describe("Omnichannel AI Concierge, Frappe Outbox & Webhook Security", () => {
  test("AI Concierge widget works on public routes, searches verified listings, captures lead into outbox, and enforces human handoff pause", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    const openBtn = page.getByRole("button", { name: /Open Ibhan AI Concierge/i });
    await expect(openBtn).toBeVisible();
    await openBtn.click();

    const input = page.getByRole("textbox", { name: /Message Ibhan AI Concierge/i });
    await expect(input).toBeVisible();

    // 1. Grounded listing search
    await input.fill("Show verified 2 BHK rentals in Godrej Se7en");
    await page.getByRole("button", { name: /Send message/i }).click();
    await expect(page.getByText(/verified rental listings in Joka/i)).toBeVisible({ timeout: 10000 });

    // 2. Capture lead via chat API and verify outbox enqueue + human handoff pause
    const leadChat = await request.post("/api/chat", {
      data: {
        message: "I am an NRI owner in Godrej Se7en, please call me at +91 9830011223",
        visitorName: "Synthetic NRI Owner",
      },
    });
    expect(leadChat.status()).toBe(200);
    const leadChatJson = (await leadChat.json()) as {
      ok: boolean;
      sessionId: string;
      leadRef?: string;
      reply: string;
    };
    expect(leadChatJson.ok).toBe(true);
    expect(leadChatJson.leadRef).toMatch(/^IBH-LD-/);

    // 3. Human handoff locks AI auto-replies
    const handoffRes = await request.post("/api/chat", {
      data: {
        sessionId: leadChatJson.sessionId,
        message: "Please let me talk to a human coordinator",
      },
    });
    expect(handoffRes.status()).toBe(200);
    const handoffJson = (await handoffRes.json()) as { handoffRequested?: boolean };
    expect(handoffJson.handoffRequested).toBe(true);

    const pausedRes = await request.post("/api/chat", {
      data: {
        sessionId: leadChatJson.sessionId,
        message: "Are you still there?",
      },
    });
    const pausedJson = (await pausedRes.json()) as { mode: string };
    expect(pausedJson.mode).toBe("human_paused");

    // 4. Widget is hidden on private /admin route
    await page.goto("/admin");
    await expect(page.getByRole("button", { name: /Open Ibhan AI Concierge/i })).toHaveCount(0);
  });

  test("Admin outbox API enforces RBAC and records enqueued Frappe CRM sync items", async ({
    request,
  }) => {
    const unauth = await request.get("/api/admin/integrations/outbox");
    expect(unauth.status()).toBe(401);

    const login = await request.post("/api/auth/login", {
      data: { email: "admin@ibhan.in", password: "Synthetic-admin-only" },
    });
    expect(login.status()).toBe(200);

    const outboxRes = await request.get("/api/admin/integrations/outbox");
    expect(outboxRes.status()).toBe(200);
    const outboxJson = (await outboxRes.json()) as {
      ok: boolean;
      outbox: { pending: number; recent: Array<{ entityRef: string }> };
    };
    expect(outboxJson.ok).toBe(true);
    expect(outboxJson.outbox.pending).toBeGreaterThanOrEqual(1);
    expect(outboxJson.outbox.recent.some((r) => r.entityRef.startsWith("IBH-LD-"))).toBe(true);
  });

  test("Frappe, WhatsApp, and Exotel inbound webhooks reject unsigned requests", async ({
    request,
  }) => {
    const frappeBad = await request.post("/api/integrations/frappe/webhook", {
      data: { doctype: "CRM Lead", name: "CRM-LEAD-0001", custom_ibhan_ref_id: "IBH-LD-FAKE" },
    });
    expect(frappeBad.status()).toBe(401);

    const waVerifyBad = await request.get(
      "/api/integrations/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=123"
    );
    expect(waVerifyBad.status()).toBe(403);

    const waPostBad = await request.post("/api/integrations/whatsapp/webhook", {
      data: { entry: [] },
    });
    expect(waPostBad.status()).toBe(401);

    const exotelBad = await request.post("/api/integrations/voice/exotel", {
      data: { CallSid: "TEST-1", From: "+919830011223" },
    });
    expect(exotelBad.status()).toBe(401);
  });
});
