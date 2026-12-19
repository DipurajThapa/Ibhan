import { expect, test } from "@playwright/test";

test.describe("Ibhan Funnels, Rental Listings, Appointments & Security Controls", () => {
  test("Public /rentals page, unverified-listing protection, live /rentals/[slug], and cleanup", async ({
    page,
    request,
  }) => {
    const adminPassword = process.env.ADMIN_PASSWORD;
    expect(adminPassword, "Test administrator must be configured").toBeTruthy();

    // 1. Public /rentals loads cleanly
    const res = await page.goto("/rentals", { waitUntil: "networkidle" });
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toContainText("Verified rental flats in Joka");

    // 2. Unauthenticated admin endpoints return 401
    expect((await request.get("/api/admin/listings")).status()).toBe(401);
    expect((await request.get("/api/admin/crm/appointments")).status()).toBe(401);

    // 3. Cross-site CSRF check blocks foreign Origin on authenticated & legacy admin mutations
    const csrfRes = await request.post("/api/auth/logout", {
      headers: { Origin: "https://evil.example" },
    });
    expect(csrfRes.status()).toBe(403);

    const legacyAdminCsrf = await request.post("/api/admin/posts", {
      headers: { Origin: "https://evil.example" },
      data: { title: "Blocked" },
    });
    expect(legacyAdminCsrf.status()).toBe(403);

    // 3b. Newsletter topic segmentation persists exact selected topic (P0-2 fix)
    const segEmail = `segment.${Date.now()}@example.com`;
    const subRes = await request.post("/api/newsletter/subscribe", {
      data: {
        email: segEmail,
        topicInterest: "vacant-care",
        consent: true,
        sourcePage: "blog",
      },
    });
    expect(subRes.status()).toBe(201);

    // 4. Sign in as admin and verify unverified listing cannot be published
    const loginRes = await request.post("/api/auth/login", {
      data: { email: "admin@ibhan.in", password: adminPassword },
    });
    expect(loginRes.status()).toBe(200);

    // Verify newsletter topic segmentation stored "vacant-care" (not fallback "all")
    const subsRes = await request.get("/api/admin/crm/subscribers");
    expect(subsRes.status()).toBe(200);
    const { subscribers } = (await subsRes.json()) as {
      subscribers: Array<{ email: string; topicInterest: string }>;
    };
    const matchedSub = subscribers.find((s) => s.email === segEmail);
    expect(matchedSub?.topicInterest).toBe("vacant-care");

    const draftRes = await request.post("/api/admin/listings", {
      data: {
        title: "Test Unverified 2 BHK",
        society: "Godrej Se7en",
        locality: "Godrej Se7en, Joka",
        configuration: "2 BHK",
        monthlyRent: 24000,
        securityDeposit: 48000,
        description: "E2E test listing.",
        verified: false,
        status: "published",
      },
    });
    expect(draftRes.status()).toBe(201);
    const { listing } = (await draftRes.json()) as {
      listing: { id: number; slug: string; status: string; verified: boolean };
    };
    // Unverified listing is forced to draft and not publicly accessible
    expect(listing.status).toBe("draft");
    expect((await page.goto(`/rentals/${listing.slug}`))?.status()).toBe(404);

    // 5. Publishing needs a recorded owner authority to rent
    const noAuthorityRes = await request.patch(`/api/admin/listings/${listing.id}`, {
      data: { verified: true, status: "published" },
    });
    expect(noAuthorityRes.status()).toBe(409);
    expect((await page.goto(`/rentals/${listing.slug}`))?.status()).toBe(404);
    const weakEvidenceRes = await request.patch(`/api/admin/listings/${listing.id}`, {
      data: {
        verified: true,
        status: "published",
        ownerAuthority: { grantedByName: "Synthetic Owner", evidenceNote: "ok" },
      },
    });
    expect(weakEvidenceRes.status()).toBe(400);

    // Verify & publish with authority -> live /rentals/[slug] loads 200
    const pubRes = await request.patch(`/api/admin/listings/${listing.id}`, {
      data: {
        verified: true,
        status: "published",
        ownerAuthority: {
          grantedByName: "Synthetic Owner",
          evidenceNote: "Synthetic dated WhatsApp authority for e2e",
        },
      },
    });
    expect(pubRes.status()).toBe(200);
    const adminList = (await (await request.get("/api/admin/listings")).json()) as {
      listings: Array<{ id: number; ownerAuthorityRecorded: boolean }>;
    };
    expect(adminList.listings.find((l) => l.id === listing.id)?.ownerAuthorityRecorded).toBe(true);
    // Creating a live listing directly also needs authority
    expect((await request.post("/api/admin/listings", {
      data: {
        title: "No Authority Flat",
        society: "Godrej Se7en",
        configuration: "2 BHK",
        monthlyRent: 20000,
        description: "Should not go live.",
        verified: true,
        status: "published",
      },
    })).status()).toBe(409);
    const liveRes = await page.goto(`/rentals/${listing.slug}`, { waitUntil: "networkidle" });
    expect(liveRes?.status()).toBe(200);
    await expect(page.locator("h1")).toContainText("Test Unverified 2 BHK");

    // 6. Clean up test listing so no fabricated listing remains
    const delRes = await request.delete(`/api/admin/listings/${listing.id}`);
    expect(delRes.status()).toBe(200);
  });

  test("Appointment booking prevents double-booking conflicts and restricts analytics to public routes", async ({
    request,
  }) => {
    // Pick a Monday–Saturday date 14 days out to avoid Sunday
    const target = new Date();
    target.setDate(target.getDate() + 14);
    if (target.getUTCDay() === 0) target.setDate(target.getDate() + 1);
    const dateStr = target.toISOString().slice(0, 10);

    const slotsRes = await request.get(`/api/appointments/slots?date=${dateStr}`);
    expect(slotsRes.status()).toBe(200);
    const { slots } = (await slotsRes.json()) as {
      slots: Array<{ slot: string; available: boolean }>;
    };
    const freeSlot = slots.find((s) => s.available)?.slot;
    expect(freeSlot).toBeTruthy();

    // First booking succeeds (201) and returns a self-service manageToken
    const first = await request.post("/api/appointments", {
      data: {
        appointmentType: "owner_consultation",
        fullName: "Arjun Mukherjee",
        phone: "+91 98300 77889",
        email: "arjun.mukherjee@example.com",
        locality: "Godrej Se7en, Joka",
        scheduledDate: dateStr,
        timeSlot: freeSlot,
        sourcePage: "/about",
      },
    });
    expect(first.status()).toBe(201);
    const firstBody = (await first.json()) as {
      appointment: { referenceId: string; manageToken: string; leadId: number };
    };
    expect(firstBody.appointment.manageToken.length).toBeGreaterThan(20);

    // Second booking for exact same date & slot returns 409 Conflict
    const second = await request.post("/api/appointments", {
      data: {
        appointmentType: "owner_consultation",
        fullName: "Another Owner",
        phone: "+91 98300 77880",
        locality: "DTC Southern Heights, Joka",
        scheduledDate: dateStr,
        timeSlot: freeSlot,
        sourcePage: "/about",
      },
    });
    expect(second.status()).toBe(409);

    // Self-service lookup & cancel via manageToken works without auth
    const lookupRes = await request.get(
      `/api/appointments/manage?token=${encodeURIComponent(firstBody.appointment.manageToken)}`
    );
    expect(lookupRes.status()).toBe(200);
    const cancelRes = await request.patch("/api/appointments/manage", {
      data: { token: firstBody.appointment.manageToken, action: "cancel" },
    });
    expect(cancelRes.status()).toBe(200);
    expect((await cancelRes.json()).appointment).not.toHaveProperty("notes");
    expect((await request.patch("/api/appointments/manage", {
      data: { token: firstBody.appointment.manageToken, action: "reschedule", scheduledDate: dateStr, timeSlot: freeSlot },
    })).status()).toBe(400);

    // Admin can trigger idempotent job runner and record a structured consultation
    const adminPassword = process.env.ADMIN_PASSWORD;
    const loginRes = await request.post("/api/auth/login", {
      data: { email: "admin@ibhan.in", password: adminPassword },
    });
    expect(loginRes.status()).toBe(200);

    const runJobsRes = await request.post("/api/internal/run-jobs");
    expect(runJobsRes.status()).toBe(200);
    const runJobsJson = (await runJobsRes.json()) as { ok: boolean; processed: number };
    expect(runJobsJson.ok).toBe(true);

    const consultRes = await request.post("/api/agent/consultations", {
      data: {
        leadId: firstBody.appointment.leadId,
        outcome: "Interested in monthly vacant care",
        requirements: "Needs monsoon balcony check and meter photos",
        quotedPackage: "Vacant flat care (monthly)",
        nextAction: "Send Property Management Agreement draft",
      },
    });
    expect(consultRes.status()).toBe(201);

    // Zero-PII analytics allowlist validation
    const okEvent = await request.post("/api/analytics/event", {
      data: { eventName: "booking_completed", pagePath: "/about", utmSource: "google" },
    });
    expect(okEvent.status()).toBe(202);
    for (const pagePath of ["/payments/synthetic", "/agreements/sign/synthetic", "/owner", "/about?token=test"]) {
      expect((await request.post("/api/analytics/event", {
        data: { pagePath, eventName: "page_view" },
      })).status()).toBe(400);
    }

    const badEvent = await request.post("/api/analytics/event", {
      data: { eventName: "arbitrary_unlisted_event", pagePath: "/about" },
    });
    expect(badEvent.status()).toBe(400);
  });

  test("Module 3: Agreement signing, UPI UTR bank-verification gate, and Lead-to-Owner onboarding", async ({
    page,
    request,
  }) => {
    const adminPassword = process.env.ADMIN_PASSWORD;
    expect(adminPassword).toBeTruthy();

    // 1. Capture owner lead
    const ownerEmail = `owner.conv.${Date.now()}@example.com`;
    const leadRes = await request.post("/api/leads", {
      data: {
        leadType: "vacant_care_assessment",
        sourcePage: "/property-management",
        fullName: "Debashish Bose",
        phone: "+91 98300 66554",
        email: ownerEmail,
        locality: "Godrej Se7en, Joka",
      },
    });
    expect(leadRes.status()).toBe(201);

    // 2. Sign in as admin and locate the new lead ID
    const loginRes = await request.post("/api/auth/login", {
      data: { email: "admin@ibhan.in", password: adminPassword },
    });
    expect(loginRes.status()).toBe(200);

    const leadsRes = await request.get("/api/admin/crm/leads");
    const { leads } = (await leadsRes.json()) as {
      leads: Array<{ id: number; email: string }>;
    };
    const lead = leads.find((l) => l.email === ownerEmail);
    expect(lead).toBeTruthy();

    // 3. Onboarding gate blocks conversion before agreement + verified payment
    const blocked1 = await request.post("/api/admin/onboarding/convert", {
      data: { leadId: lead!.id },
    });
    expect(blocked1.status()).toBe(400);

    // 4. Issue Property Management Agreement and sign on public page
    const agrRes = await request.post("/api/admin/agreements", {
      data: {
        leadId: lead!.id,
        templateType: "property_management",
        customerName: "Debashish Bose",
        customerEmail: ownerEmail,
        customerPhone: "+91 98300 66554",
        propertySummary: "Flat 7C, Godrej Se7en, Joka",
        monthlyFee: 2500,
      },
    });
    expect(agrRes.status()).toBe(201);
    const { agreement } = (await agrRes.json()) as {
      agreement: { id: number; signToken: string };
    };

    await page.goto(`/agreements/sign/${agreement.signToken}`, { waitUntil: "networkidle" });
    await page.locator("#signer-consent").check();
    await page.getByRole("button", { name: "Accept and sign agreement" }).click();
    await expect(page.getByTestId("agreement-signed-banner")).toBeVisible();

    // 5. Submit UPI UTR on public payment page -> must stay 'reference_submitted'
    await page.getByRole("link", { name: "Proceed to UPI payment" }).click();
    await page.waitForURL(/\/payments\//);
    await page.locator("#payment-utr").fill("435198204112");
    await page.getByRole("button", { name: "Submit UPI reference for verification" }).click();
    await expect(page.getByText("435198204112")).toBeVisible();

    // 6. Onboarding gate MUST STILL block while payment is unverified
    const blocked2 = await request.post("/api/admin/onboarding/convert", {
      data: { leadId: lead!.id },
    });
    expect(blocked2.status()).toBe(400);

    // 7. Admin verifies payment against bank statement -> receipt issued
    const paysRes = await request.get("/api/admin/payments");
    const { payments } = (await paysRes.json()) as {
      payments: Array<{ id: number; leadId: number; status: string }>;
    };
    const pay = payments.find((p) => p.leadId === lead!.id);
    expect(pay?.status).toBe("reference_submitted");

    const verifyRes = await request.patch(`/api/admin/payments/${pay!.id}`, {
      data: { action: "verify", notes: "Matched on HDFC statement" },
    });
    expect(verifyRes.status()).toBe(200);
    const verifyJson = (await verifyRes.json()) as {
      payment: { status: string; receiptNumber: string };
    };
    expect(verifyJson.payment.status).toBe("verified");
    expect(verifyJson.payment.receiptNumber).toMatch(/^RCP-/);

    // 8. Onboarding conversion succeeds and activates property once all tasks finish
    const convRes = await request.post("/api/admin/onboarding/convert", {
      data: { leadId: lead!.id, unitNumber: "7C", servicePackage: "vacant_care" },
    });
    expect(convRes.status()).toBe(201);
    const convJson = (await convRes.json()) as {
      propertyId: number;
      initialPassword: string;
      tasks: Array<{ id: number; requiredEvidence: string; evidenceCategory: string }>;
    };
    expect(convJson.tasks.length).toBeGreaterThanOrEqual(7);

    // Checklist items close only with evidence (WP5): a bare click is refused.
    expect((await request.patch(`/api/admin/onboarding/tasks/${convJson.tasks[0].id}`)).status()).toBe(400);
    let activated = false;
    for (const task of convJson.tasks) {
      let data: { documentId?: number; note?: string } = { note: "Synthetic welcome pack emailed" };
      if (task.requiredEvidence !== "note") {
        const up = await request.post("/api/documents", {
          data: {
            propertyId: convJson.propertyId,
            category: task.evidenceCategory,
            displayName: `${task.evidenceCategory}.pdf`,
            mimeType: task.requiredEvidence === "photo" ? "image/png" : "application/pdf",
            contentBase64: (task.requiredEvidence === "photo"
              ? Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("synthetic")])
              : Buffer.from("%PDF-1.4 synthetic")
            ).toString("base64"),
          },
        });
        expect(up.status(), `upload ${task.evidenceCategory}`).toBe(201);
        data = { documentId: ((await up.json()) as { document: { id: number } }).document.id };
      }
      const doneRes = await request.patch(`/api/admin/onboarding/tasks/${task.id}`, { data });
      expect(doneRes.status()).toBe(200);
      const doneJson = (await doneRes.json()) as { propertyActivated: boolean };
      if (doneJson.propertyActivated) activated = true;
    }
    expect(activated).toBe(true);
    expect((await page.request.post("/api/auth/login", {
      data: { email: ownerEmail, password: convJson.initialPassword },
    })).status()).toBe(200);
    const dashboard = await page.request.get("/api/owner/dashboard");
    expect(dashboard.status()).toBe(200);
    expect((await dashboard.json()).properties).toMatchObject([{ id: convJson.propertyId, unit_number: "7C" }]);
    expect((await page.request.post("/api/owner/listings", {
      data: { propertyId: convJson.propertyId + 1000, title: "Unrelated", monthlyRent: 10000 },
    })).status()).toBe(403);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/owner");
    await expect(page.getByText(/7C/).first()).toBeVisible();
  });

  test("Modules 4 & 5: Rental application, hold state, tenant onboarding, inspection, owner quote approval & monthly statement", async ({
    request,
  }) => {
    const adminPassword = process.env.ADMIN_PASSWORD;
    expect(adminPassword).toBeTruthy();

    // Sign in as admin
    const loginRes = await request.post("/api/auth/login", {
      data: { email: "admin@ibhan.in", password: adminPassword },
    });
    expect(loginRes.status()).toBe(200);

    // 1. Create verified published rental listing
    const listRes = await request.post("/api/admin/listings", {
      data: {
        title: "E2E Verified 3 BHK Courtyard Flat",
        society: "PS The 102",
        locality: "PS The 102, Joka",
        configuration: "3 BHK",
        monthlyRent: 28000,
        securityDeposit: 56000,
        description: "Temporary E2E verification flat.",
        verified: true,
        status: "published",
        ownerAuthority: {
          grantedByName: "Synthetic Owner",
          evidenceNote: "Synthetic signed authority letter for e2e",
        },
      },
    });
    expect(listRes.status()).toBe(201);
    const { listing } = (await listRes.json()) as {
      listing: { id: number; slug: string };
    };

    // 2. Prospective tenant submits application
    const appRes = await request.post("/api/rentals/apply", {
      data: {
        listingSlug: listing.slug,
        applicantName: "Sohini Chatterjee",
        applicantEmail: `sohini.${Date.now()}@example.com`,
        applicantPhone: "+91 98301 55443",
        occupantCount: 3,
        occupation: "Software Engineer",
        desiredMoveIn: "2027-01-01",
      },
    });
    expect(appRes.status()).toBe(201);
    const { application } = (await appRes.json()) as {
      application: { id: number };
    };

    const competing = await request.post("/api/rentals/apply", {
      data: { listingSlug: listing.slug, applicantPhone: "+91 98301 55489", applicantName: "Synthetic Applicant" },
    });
    expect(competing.status()).toBe(201);
    const otherId = (await competing.json()).application.id;
    // 3. Approve application -> listing moves to hold_pending_approval -> second applicant blocked (409)
    const approveRes = await request.patch(`/api/admin/rental-applications/${application.id}`, {
      data: { action: "approve" },
    });
    expect(approveRes.status()).toBe(200);
    expect((await request.patch(`/api/admin/rental-applications/${otherId}`, { data: { action: "approve" } })).status()).toBe(409);
    expect((await request.patch(`/api/admin/listings/${listing.id}`, { data: { status: "published" } })).status()).toBe(409);
    expect((await request.patch(`/api/admin/rental-applications/${application.id}`, {
      data: { action: "onboard", startDate: "2027-02-30", overrideReason: "Invalid date test" },
    })).status()).toBe(400);

    const conflictingApp = await request.post("/api/rentals/apply", {
      data: {
        listingSlug: listing.slug,
        applicantName: "Conflicting Prospect",
        applicantPhone: "+91 98301 99887",
      },
    });
    expect(conflictingApp.status()).toBe(409);

    // 4. Unified onboarding gate: MUST block unverified onboarding without override
    const blockedOnboard = await request.patch(`/api/admin/rental-applications/${application.id}`, {
      data: { action: "onboard" },
    });
    expect(blockedOnboard.status()).toBe(400);

    // Onboard with explicit audited override -> creates tenancy + active property + flips listing to rented
    const onboardRes = await request.patch(`/api/admin/rental-applications/${application.id}`, {
      data: {
        action: "onboard",
        overrideReason: "Synthetic E2E test override for Module 5 operations check",
      },
    });
    expect(onboardRes.status()).toBe(200);
    const onboardJson = (await onboardRes.json()) as {
      propertyId: number;
      tenancyId: number;
    };
    expect(onboardJson.propertyId).toBeGreaterThan(0);

    // 5. Module 5: Publish digital inspection -> create repair quote -> approve quote -> publish monthly statement
    const todayMonth = new Date().toISOString().slice(0, 7);
    const todayDate = new Date().toISOString().slice(0, 10);

    const insRes = await request.post("/api/agent/inspections", {
      data: {
        propertyId: onboardJson.propertyId,
        visitDate: todayDate,
        meterReading: "14820 kWh",
        checklist: { roomsAired: true, tapsRun: true, drainsClear: true },
        summary: "All rooms aired and balcony drains clear.",
      },
    });
    expect(insRes.status()).toBe(201);

    const quoteRes = await request.post("/api/admin/operations/approvals", {
      data: {
        propertyId: onboardJson.propertyId,
        title: "Kitchen sink angle valve replacement",
        quotedAmountInr: 1850,
        vendorName: "Local Joka Plumber",
      },
    });
    expect(quoteRes.status()).toBe(201);
    const { approval } = (await quoteRes.json()) as { approval: { id: number } };

    const decideRes = await request.patch(`/api/owner/approvals/${approval.id}`, {
      data: { decision: "approved", notes: "Approved for immediate fix" },
    });
    expect(decideRes.status()).toBe(200);
    expect((await request.patch(`/api/owner/approvals/${approval.id}`, { data: { decision: "rejected" } })).status()).toBe(409);

    const stmtRes = await request.post("/api/admin/operations/statements", {
      data: {
        propertyId: onboardJson.propertyId,
        periodMonth: todayMonth,
        rentReceivedInr: 28000,
        managementFeeInr: 2800,
        summaryNotes: "Routine inspection and approved tap repair completed.",
      },
    });
    expect(stmtRes.status()).toBe(201);
    const { statement } = (await stmtRes.json()) as {
      statement: { approvedRepairsInr: number; inspectionsCount: number };
    };
    expect(statement.approvedRepairsInr).toBe(1850);
    expect(statement.inspectionsCount).toBeGreaterThanOrEqual(1);

    // Preserve history on linked listings. This suite runs on a disposable database.
    expect((await request.delete(`/api/admin/listings/${listing.id}`)).status()).toBe(409);
  });

  test("Complete 10-Stage Rental Lifecycle: visit outcome, offers, reservation conflict, closure gate, revenue split, handover & lost lead", async ({
    request,
  }) => {
    const adminPassword = process.env.ADMIN_PASSWORD;
    expect(adminPassword).toBeTruthy();

    const loginRes = await request.post("/api/auth/login", {
      data: { email: "admin@ibhan.in", password: adminPassword },
    });
    expect(loginRes.status()).toBe(200);

    // Stage 01 & 02: Create verified rental listing
    const listRes = await request.post("/api/admin/listings", {
      data: {
        title: "Full Lifecycle 2 BHK Flat",
        society: "Godrej Se7en",
        locality: "Godrej Se7en, Joka",
        configuration: "2 BHK",
        monthlyRent: 22000,
        securityDeposit: 44000,
        description: "Synthetic E2E rental flat.",
        verified: true,
        status: "published",
        ownerAuthority: {
          grantedByName: "Synthetic Owner",
          evidenceNote: "Synthetic signed authority letter for e2e",
        },
      },
    });
    expect(listRes.status()).toBe(201);
    const { listing } = (await listRes.json()) as { listing: { id: number; slug: string } };

    // Stage 03: Two prospective tenants enquire for the same property
    const winnerEmail = `winner.${Date.now()}@example.com`;
    const lostEmail = `lost.${Date.now()}@example.com`;
    await request.post("/api/leads", {
      data: {
        leadType: "rental_enquiry",
        sourcePage: `/rentals/${listing.slug}`,
        fullName: "Rohan Sen",
        phone: "+91 98302 11223",
        email: winnerEmail,
        locality: "Godrej Se7en, Joka",
      },
    });
    await request.post("/api/leads", {
      data: {
        leadType: "rental_enquiry",
        sourcePage: `/rentals/${listing.slug}`,
        fullName: "Kunal Das",
        phone: "+91 98302 33445",
        email: lostEmail,
        locality: "Godrej Se7en, Joka",
      },
    });

    const leadsRes = await request.get("/api/admin/crm/leads");
    const { leads } = (await leadsRes.json()) as { leads: Array<{ id: number; email: string }> };
    const winnerLead = leads.find((l) => l.email === winnerEmail)!;
    const lostLead = leads.find((l) => l.email === lostEmail)!;
    expect(winnerLead).toBeTruthy();
    expect(lostLead).toBeTruthy();

    // Stage 05: Book visit and record structured attendance + feedback
    const visitDate = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);
    if (visitDate.getUTCDay() === 0) visitDate.setUTCDate(visitDate.getUTCDate() + 1);
    const visitDateStr = visitDate.toISOString().slice(0, 10);
    const slotsRes = await request.get(`/api/appointments/slots?date=${visitDateStr}`);
    const { slots } = (await slotsRes.json()) as { slots: Array<{ slot: string; available: boolean }> };
    const freeSlot = slots.find((s) => s.available)!.slot;

    const aptRes = await request.post("/api/appointments", {
      data: {
        appointmentType: "property_visit",
        listingSlug: listing.slug,
        fullName: "Rohan Sen",
        phone: "+91 98302 11223",
        email: winnerEmail,
        locality: "Godrej Se7en, Joka",
        scheduledDate: visitDateStr,
        timeSlot: freeSlot,
        sourcePage: `/rentals/${listing.slug}`,
      },
    });
    expect(aptRes.status()).toBe(201);
    const { appointment } = (await aptRes.json()) as { appointment: { id: number } };

    const outcomeRes = await request.post(`/api/agent/visits/${appointment.id}/outcome`, {
      data: {
        attended: true,
        interestLevel: "high",
        feedback: "Liked the natural light and balcony view.",
        objections: "Asked if AC servicing is done before move-in.",
        nextAction: "Submit offer to owner",
      },
    });
    expect(outcomeRes.status()).toBe(200);

    // Stage 06: Offer & counteroffer negotiation (first rejected, second accepted)
    const offer1Res = await request.post("/api/admin/rentals/offers", {
      data: {
        leadId: winnerLead.id,
        listingId: listing.id,
        offeredBy: "tenant",
        proposedRent: 19500,
        proposedDeposit: 40000,
      },
    });
    expect(offer1Res.status()).toBe(201);
    const { offer: offer1 } = (await offer1Res.json()) as { offer: { id: number } };
    expect(
      (await request.patch(`/api/admin/rentals/offers/${offer1.id}`, { data: { decision: "rejected" } })).status()
    ).toBe(200);

    const offer2Res = await request.post("/api/admin/rentals/offers", {
      data: {
        leadId: winnerLead.id,
        listingId: listing.id,
        offeredBy: "owner",
        proposedRent: 21500,
        proposedDeposit: 43000,
        conditions: "Fresh AC servicing included before handover",
      },
    });
    expect(offer2Res.status()).toBe(201);
    const { offer: offer2 } = (await offer2Res.json()) as { offer: { id: number } };
    expect(
      (await request.patch(`/api/admin/rentals/offers/${offer2.id}`, { data: { decision: "accepted" } })).status()
    ).toBe(200);

    // Stage 07: Application, verification, approval & time-bound reservation (conflict blocked)
    const appRes = await request.post("/api/rentals/apply", {
      data: {
        listingSlug: listing.slug,
        applicantName: "Rohan Sen",
        applicantEmail: winnerEmail,
        applicantPhone: "+91 98302 11223",
        occupantCount: 2,
        occupation: "Bank Manager",
        desiredMoveIn: "2027-02-01",
      },
    });
    expect(appRes.status()).toBe(201);
    const { application } = (await appRes.json()) as { application: { id: number } };

    // Reserve property -> second reservation for same listing returns 409 Conflict
    const res1 = await request.post("/api/admin/rentals/reservations", {
      data: { listingId: listing.id, applicationId: application.id, leadId: winnerLead.id, hoursValid: 48 },
    });
    expect(res1.status()).toBe(201);
    const res2 = await request.post("/api/admin/rentals/reservations", {
      data: { listingId: listing.id, leadId: lostLead.id, hoursValid: 24 },
    });
    expect(res2.status()).toBe(409);

    // Verify application + owner approval
    expect(
      (
        await request.patch(`/api/admin/rental-applications/${application.id}`, {
          data: { action: "verify", verificationStatus: "verified", verificationNotes: "ID & employment verified" },
        })
      ).status()
    ).toBe(200);
    expect(
      (await request.patch(`/api/admin/rental-applications/${application.id}`, { data: { action: "approve" } })).status()
    ).toBe(200);

    // Stage 09 Gate check: MUST fail before signed agreement & verified payment
    const blockedClose = await request.post("/api/admin/rentals/close", {
      data: { applicationId: application.id, leadId: winnerLead.id, startDate: "2027-02-01" },
    });
    expect(blockedClose.status()).toBe(400);

    // Stage 08: Sign Leave & License agreement + verify separated Owner Deposit & Ibhan Brokerage
    const agrRes = await request.post("/api/admin/agreements", {
      data: {
        leadId: winnerLead.id,
        templateType: "leave_and_license",
        customerName: "Rohan Sen",
        applicationId: application.id,
        customerPhone: "+91 98302 11223",
        propertySummary: "Full Lifecycle 2 BHK Flat, Godrej Se7en, Joka",
        monthlyFee: 43000,
      },
    });
    expect(agrRes.status()).toBe(201);
    const { agreement } = await agrRes.json();
    expect(agreement.customerEmail).toBe(winnerEmail);
    expect(agreement.monthlyFee).toBe(21500);
    expect(
      (
        await request.post("/api/agreements/sign", {
          data: { token: agreement.signToken, signerName: "Rohan Sen", consent: true },
        })
      ).status()
    ).toBe(200);

    // Create separate Ibhan brokerage payment
    const brokRes = await request.post("/api/admin/payments", {
      data: {
        leadId: winnerLead.id,
        purpose: "brokerage_fee",
        amountInr: 21500,
        applicationId: application.id,
        customerName: "Rohan Sen",
      },
    });
    expect(brokRes.status()).toBe(201);

    // Verify both payments on bank statement
    const allPays = (await (await request.get("/api/admin/payments")).json()) as {
      payments: Array<{ id: number; leadId: number; paymentToken: string; recipientType: string }>;
    };
    for (const p of allPays.payments.filter((x) => x.leadId === winnerLead.id)) {
      expect((await request.patch(`/api/admin/payments/${p.id}`, { data: { action: "verify" } })).status()).toBe(409);
      const checkout = await request.get("/api/payments/submit", { params: { token: p.paymentToken } });
      const before = (await checkout.json()).payment;
      if (p.recipientType === "owner") {
        expect(before.upiUri).toBe("");
        expect(before.upiVpa).toBe("");
      } else {
        expect(before.upiVpa).toBe("synthetic@invalid");
      }
      const submitted = await request.post("/api/payments/submit", {
        data: { token: p.paymentToken, utr: String(900000000000 + p.id) },
      });
      expect(submitted.status()).toBe(200);
      const view = (await submitted.json()).payment;
      expect(view).not.toHaveProperty("notes");
      expect(view).not.toHaveProperty("paymentToken");
      expect(view.upiUri).toBe("");
      expect(
        (await request.patch(`/api/admin/payments/${p.id}`, { data: { action: "verify" } })).status()
      ).toBe(200);
    }

    const mismatch = await request.post("/api/admin/rentals/close", {
      data: { applicationId: application.id, leadId: lostLead.id, startDate: "2027-02-01" },
    });
    expect(mismatch.status()).toBe(400);
    expect((await mismatch.json()).error).toContain("different lead");
    // Stage 09: Deal Closure succeeds with exact revenue split
    const closeRes = await request.post("/api/admin/rentals/close", {
      data: { applicationId: application.id, leadId: winnerLead.id, startDate: "2027-02-01" },
    });
    expect(closeRes.status()).toBe(200);
    const closeJson = (await closeRes.json()) as {
      tenancyId: number;
      revenueSummary: { ibhanRevenueInr: number; ownerFundsInr: number };
    };
    expect(closeJson.revenueSummary.ownerFundsInr).toBe(43000);
    expect(closeJson.revenueSummary.ibhanRevenueInr).toBe(21500);

    // Stage 10: Complete handover checklist -> schedules 3-day feedback email
    const handoverRes = await request.patch(`/api/admin/rentals/handover/${closeJson.tenancyId}`, {
      data: {
        inspectionDone: true,
        inventoryRecorded: true,
        keysHandedOver: true,
        meterReading: "15210 kWh",
        documentsVerified: true,
        tenantAcknowledged: true,
      },
    });
    expect(handoverRes.status()).toBe(200);
    const handoverJson = (await handoverRes.json()) as { handover: { completedAt: string } };
    expect(handoverJson.handover.completedAt.length).toBeGreaterThan(10);

    // Stage 11: Close lost lead with structured reason & stop follow-ups
    const lostRes = await request.post(`/api/admin/crm/leads/${lostLead.id}/lost`, {
      data: { reason: "budget_mismatch", retainForNurturing: false },
    });
    expect(lostRes.status()).toBe(200);

    // Verify 10-stage pipeline summary & owner direct listing submission
    const pipeRes = await request.get("/api/admin/rentals/pipeline");
    expect(pipeRes.status()).toBe(200);
    const pipeJson = (await pipeRes.json()) as {
      ok: boolean;
      stageCounts: Record<string, number>;
    };
    expect(pipeJson.ok).toBe(true);
    expect(pipeJson.stageCounts.closed_won).toBeGreaterThanOrEqual(1);

    // Preserve history on linked listings. This suite runs on a disposable database.
    expect((await request.delete(`/api/admin/listings/${listing.id}`)).status()).toBe(409);

    // Verify /api/health readiness telemetry & X-Request-Id header
    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    expect(healthRes.headers()["x-request-id"]).toBeTruthy();
    const healthJson = (await healthRes.json()) as {
      ok: boolean;
      queue?: { pendingJobsCount: number };
    };
    expect(healthJson.ok).toBe(true);
    expect(typeof healthJson.queue?.pendingJobsCount).toBe("number");
  });

  test("Withdrawal releases hold, agreement reissue supersedes old link, and ended tenancy revokes portal tickets", async ({
    request,
    browser,
  }) => {
    expect(
      (
        await request.post("/api/auth/login", {
          data: { email: "admin@ibhan.in", password: process.env.ADMIN_PASSWORD },
        })
      ).status()
    ).toBe(200);

    const listRes = await request.post("/api/admin/listings", {
      data: {
        title: "Withdrawal & Exit Guard 2 BHK",
        society: "PS The 102",
        locality: "PS The 102, Joka",
        configuration: "2 BHK",
        monthlyRent: 24000,
        securityDeposit: 48000,
        description: "Synthetic withdrawal & exit test flat.",
        verified: true,
        status: "published",
        ownerAuthority: {
          grantedByName: "Synthetic Owner",
          evidenceNote: "Synthetic signed authority letter for e2e",
        },
      },
    });
    expect(listRes.status()).toBe(201);
    const { listing } = (await listRes.json()) as { listing: { id: number; slug: string } };

    // 1. Applicant A applies, gets owner approval, then withdraws -> hold releases back to published
    const withdrawEmail = `withdraw.${Date.now()}@example.com`;
    const appARes = await request.post("/api/rentals/apply", {
      data: {
        listingSlug: listing.slug,
        applicantName: "Ananya Roy",
        applicantEmail: withdrawEmail,
        applicantPhone: "+91 98305 11122",
      },
    });
    expect(appARes.status()).toBe(201);
    const { application: appA } = (await appARes.json()) as {
      application: { id: number; leadId: number };
    };
    expect(
      (await request.patch(`/api/admin/rental-applications/${appA.id}`, { data: { action: "approve" } })).status()
    ).toBe(200);
    expect(
      (
        await request.patch(`/api/admin/rental-applications/${appA.id}`, {
          data: { action: "withdraw", notes: "Moved to another city" },
        })
      ).status()
    ).toBe(200);

    // Listing should accept Applicant B again
    const tenantEmail = `exit.${Date.now()}@example.com`;
    const appBRes = await request.post("/api/rentals/apply", {
      data: {
        listingSlug: listing.slug,
        applicantName: "Sourav Basu",
        applicantEmail: tenantEmail,
        applicantPhone: "+91 98305 33344",
      },
    });
    expect(appBRes.status()).toBe(201);
    const { application: appB } = (await appBRes.json()) as {
      application: { id: number; leadId: number };
    };

    expect(
      (
        await request.patch(`/api/admin/rental-applications/${appB.id}`, {
          data: { action: "verify", verificationStatus: "verified" },
        })
      ).status()
    ).toBe(200);
    expect(
      (await request.patch(`/api/admin/rental-applications/${appB.id}`, { data: { action: "approve" } })).status()
    ).toBe(200);

    // 2. Agreement reissue supersedes first link (signing first link returns error)
    const agr1 = (
      await (
        await request.post("/api/admin/agreements", {
          data: {
            leadId: appB.leadId,
            applicationId: appB.id,
            templateType: "leave_and_license",
            customerName: "Sourav Basu",
            customerEmail: tenantEmail,
            customerPhone: "+91 98305 33344",
            propertySummary: "Withdrawal & Exit Guard 2 BHK, PS The 102",
            monthlyFee: 24000,
            securityDeposit: 48000,
          },
        })
      ).json()
    ).agreement as { signToken: string };
    const agr2 = (
      await (
        await request.post("/api/admin/agreements", {
          data: {
            leadId: appB.leadId,
            applicationId: appB.id,
            templateType: "leave_and_license",
            customerName: "Sourav Basu",
            customerEmail: tenantEmail,
            customerPhone: "+91 98305 33344",
            propertySummary: "Withdrawal & Exit Guard 2 BHK, PS The 102",
            monthlyFee: 24000,
            securityDeposit: 48000,
          },
        })
      ).json()
    ).agreement as { signToken: string };

    expect(
      (
        await request.post("/api/agreements/sign", {
          data: { token: agr1.signToken, signerName: "Sourav Basu", consent: true },
        })
      ).status()
    ).toBe(400);
    expect(
      (
        await request.post("/api/agreements/sign", {
          data: { token: agr2.signToken, signerName: "Sourav Basu", consent: true },
        })
      ).status()
    ).toBe(200);

    // 3. Onboard via audited override & end tenancy -> ended tenant gets 403 on repair requests
    const onboardRes = await request.patch(`/api/admin/rental-applications/${appB.id}`, {
      data: {
        action: "onboard",
        startDate: new Date().toISOString().slice(0, 10),
        overrideReason: "Synthetic E2E tenancy exit test",
      },
    });
    expect(onboardRes.status()).toBe(200);
    const { tenancyId, initialPassword } = (await onboardRes.json()) as {
      tenancyId: number;
      initialPassword: string;
    };
    expect(initialPassword).toBeTruthy();

    // Verify new tenant can log in before exit, then admin closes tenancy & revokes access
    const tenantCtx = await browser.newContext();
    expect(
      (
        await tenantCtx.request.post("/api/auth/login", {
          data: { email: tenantEmail, password: initialPassword },
        })
      ).status()
    ).toBe(200);

    // Close without key return -> blocked (400); with key return -> 200
    expect(
      (
        await request.post(`/api/admin/operations/tenancies/${tenancyId}/close`, {
          data: { keysReturned: false },
        })
      ).status()
    ).toBe(400);
    expect(
      (
        await request.post(`/api/admin/operations/tenancies/${tenancyId}/close`, {
          data: { keysReturned: true, depositSettlementNotes: "Settled" },
        })
      ).status()
    ).toBe(200);

    // Ended tenant session is deactivated/blocked from filing new repair requests (401 or 403)
    const blockedTicket = await tenantCtx.request.post("/api/tenant-requests", {
      data: {
        tenantName: "Sourav Basu",
        phone: "+91 98305 33344",
        propertyReference: "PS The 102",
        description: "Post-exit ticket check",
      },
    });
    expect([401, 403]).toContain(blockedTicket.status());
    await tenantCtx.close();
  });

  test("Agent workspace stays separate from global administration and unassigned records", async ({ request, page }) => {
    expect((await request.post("/api/auth/login", {
      data: { email: "admin@ibhan.in", password: process.env.ADMIN_PASSWORD },
    })).status()).toBe(200);
    const email = `agent.${Date.now()}@example.com`;
    const password = "Synthetic-test-only";
    expect((await request.post("/api/admin/agents", {
      data: { email, password, fullName: "Test Coordinator", phone: "+91 98300 88123" },
    })).status()).toBe(201);
    const agent = page.request;
    expect((await agent.post("/api/auth/login", { data: { email, password } })).status()).toBe(200);
    expect((await agent.get("/api/agent/workspace")).status()).toBe(200);
    for (const path of ["listings", "rentals/pipeline", "payments"]) {
      expect((await agent.get(`/api/admin/${path}`)).status()).toBe(403);
    }
    expect((await agent.post("/api/agent/consultations", { data: { leadId: 1, outcome: "Test" } })).status()).toBe(403);
    expect((await agent.post("/api/agent/visits/1/outcome", { data: { attended: true } })).status()).toBe(403);
    expect((await agent.post("/api/agent/inspections", {
      data: { propertyId: 1, visitDate: "2026-12-16" },
    })).status()).toBe(403);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/agent");
    await expect(page.getByLabel("Assigned property")).toBeVisible();
  });
});
