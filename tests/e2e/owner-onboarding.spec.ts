import { expect, test, type APIRequestContext } from "@playwright/test";

// IBHAN-02 owner onboarding. Sign-ins are limited per address, so each
// simulated person here gets their own address (X-Forwarded-For, trusted in
// the test server) instead of drawing on the suite's shared allowance.
const BASE_URL = "http://127.0.0.1:3100";
let addressCounter = 0;
function visitorHeaders() {
  addressCounter += 1;
  return { "x-forwarded-for": `198.51.100.${addressCounter}` };
}

async function signIn(ctx: APIRequestContext, email: string, password: string) {
  expect((await ctx.post("/api/auth/login", { data: { email, password } })).status()).toBe(200);
}

const shared: {
  admin?: APIRequestContext;
  ownerEmail: string;
  ownerPassword: string;
  ownerState?: Awaited<ReturnType<APIRequestContext["storageState"]>>;
  propertyIds: number[];
} = { ownerEmail: "", ownerPassword: "", propertyIds: [] };

test.describe.serial("Owner onboarding (IBHAN-02)", () => {
  test.beforeAll(async ({ playwright }) => {
    shared.admin = await playwright.request.newContext({ baseURL: BASE_URL, extraHTTPHeaders: visitorHeaders() });
    await signIn(shared.admin, "admin@ibhan.in", process.env.ADMIN_PASSWORD!);
  });

  test.afterAll(async () => {
    await shared.admin?.dispose();
  });

  // WP1: history depth per flat, flat filter. WP2: owner authority on listing submit.
  test("Owner with several flats gets per-flat dashboard history and a flat filter", async ({ page }) => {
    const request = shared.admin!;

    const flats = ["P1", "P2", "P3"];
    const monthsPerFlat = 26; // more than the 24-statement per-flat window
    const stamp = Date.now();
    const ownerEmail = `portfolio.owner.${stamp}@example.com`;

    // One lead, three flats (IBHAN-02 WP4), converted together.
    const leadRes = await request.post("/api/leads", {
      data: {
        leadType: "vacant_care_assessment",
        sourcePage: "/property-management",
        fullName: "Synthetic Portfolio Owner",
        phone: "+91 98300 77881",
        email: ownerEmail,
        locality: `Portfolio Tower ${stamp}, Joka`,
      },
    });
    expect(leadRes.status()).toBe(201);


    const { leads } = (await (await request.get("/api/admin/crm/leads")).json()) as {
      leads: Array<{ id: number; email: string }>;
    };
    const lead = leads.find((l) => l.email === ownerEmail)!;
    for (const flat of flats) {
      expect(
        (
          await request.post("/api/admin/onboarding/flats", {
            data: { leadId: lead.id, society: "Portfolio Tower", unitNumber: flat, carpetAreaSqft: 900, scope: "care" },
          })
        ).status()
      ).toBe(201);
    }
    const convRes = await request.post("/api/admin/onboarding/convert", {
      data: { leadId: lead.id, overrideReason: "Synthetic portfolio test fixture" },
    });
    expect(convRes.status()).toBe(201);
    const conv = (await convRes.json()) as { propertyIds: number[]; initialPassword: string };
    const propertyIds = conv.propertyIds;
    const initialPassword = conv.initialPassword;
    expect(new Set(propertyIds).size).toBe(flats.length);
    // No limit in a mandate means every paid repair still needs the owner, however small.
    const smallQuote = await request.post("/api/admin/operations/approvals", {
      data: { propertyId: propertyIds[0], title: "Synthetic washer", quotedAmountInr: 300 },
    });
    expect(((await smallQuote.json()) as { approval: { status: string } }).approval.status).toBe("pending");
    expect(initialPassword).not.toBe("");

    for (const propertyId of propertyIds) {
      for (let m = 0; m < monthsPerFlat; m++) {
        const year = 2024 + Math.floor(m / 12);
        const month = String((m % 12) + 1).padStart(2, "0");
        const res = await request.post("/api/admin/operations/statements", {
          data: {
            propertyId,
            periodMonth: `${year}-${month}`,
            rentReceivedInr: 20000,
            managementFeeInr: 2000,
            summaryNotes: "Synthetic statement",
          },
        });
        expect(res.status()).toBe(201);
      }
    }

    await page.context().setExtraHTTPHeaders(visitorHeaders());
  await signIn(page.request, ownerEmail, initialPassword);
    shared.ownerEmail = ownerEmail;
    shared.ownerPassword = initialPassword;
    shared.propertyIds = propertyIds;

    // Whole portfolio: every flat, a summary per flat, 24 statements per flat.
    const allRes = await page.request.get("/api/owner/dashboard");
    expect(allRes.status()).toBe(200);
    const all = (await allRes.json()) as {
      properties: Array<{ id: number }>;
      summaries: Array<{ property_id: number; latest_statement_month: string }>;
      statements: Array<{ property_id: number }>;
    };
    expect(all.properties.map((p) => p.id).sort()).toEqual([...propertyIds].sort());
    expect(all.summaries).toHaveLength(flats.length);
    expect(all.summaries.every((s) => s.latest_statement_month === "2026-02")).toBe(true);
    expect(all.statements).toHaveLength(flats.length * 24);
    for (const propertyId of propertyIds) {
      expect(all.statements.filter((s) => s.property_id === propertyId)).toHaveLength(24);
    }

    // One flat only.
    const oneRes = await page.request.get(`/api/owner/dashboard?propertyId=${propertyIds[1]}`);
    expect(oneRes.status()).toBe(200);
    const one = (await oneRes.json()) as {
      properties: Array<{ id: number }>;
      statements: Array<{ property_id: number }>;
    };
    expect(one.properties.map((p) => p.id)).toEqual([propertyIds[1]]);
    expect(one.statements).toHaveLength(24);
    expect(one.statements.every((s) => s.property_id === propertyIds[1])).toBe(true);

    // A flat the owner does not hold, and a malformed id.
    expect(
      (await page.request.get(`/api/owner/dashboard?propertyId=${Math.max(...propertyIds) + 1000}`)).status()
    ).toBe(403);
    expect((await page.request.get("/api/owner/dashboard?propertyId=abc")).status()).toBe(400);

    // Owner submits a listing: authority to rent must be accepted explicitly.
    const listingBody = {
      propertyId: propertyIds[0],
      title: "Synthetic portfolio flat for rent",
      configuration: "2 BHK",
      monthlyRent: 21000,
    };
    expect(
      (await page.request.post("/api/owner/listings", { data: listingBody })).status()
    ).toBe(400);
    const submitRes = await page.request.post("/api/owner/listings", {
      data: { ...listingBody, rentalAuthorityAccepted: true },
    });
    expect(submitRes.status()).toBe(201);
    const { listing } = (await submitRes.json()) as { listing: { id: number; status: string } };
    expect(listing.status).toBe("draft");

    // Staff can publish it without re-recording authority, because the owner gave it.
    const adminList = (await (await request.get("/api/admin/listings")).json()) as {
      listings: Array<{ id: number; ownerAuthorityRecorded: boolean }>;
    };
    expect(adminList.listings.find((l) => l.id === listing.id)?.ownerAuthorityRecorded).toBe(true);
    expect(
      (
        await request.patch(`/api/admin/listings/${listing.id}`, {
          data: { verified: true, status: "published" },
        })
      ).status()
    ).toBe(200);

    // The portal shows every flat and lets the owner narrow to one.
    await page.goto("/owner");
    await expect(page.getByTestId("owner-property-card")).toHaveCount(flats.length);
    const filter = page.getByTestId("owner-flat-filter");
    await expect(filter).toBeVisible();
    await filter.selectOption(String(propertyIds[0]));
    await expect(page.getByText(/Monthly statements \(24\)/)).toBeVisible();
    await expect(page.getByTestId("owner-property-card")).toHaveCount(flats.length);
    shared.ownerState = await page.context().storageState();
  });

  // WP3 and WP6 (delegates): one flat profile edited by owner and property manager.
  test("Owner and property manager share one flat profile with history and owner confirmation", async ({
    playwright,
  }) => {
    const request = shared.admin!;
    const stamp = Date.now();
    const propertyId = shared.propertyIds[0];
    const otherPropertyId = shared.propertyIds[1];
    // Property manager: a coordinator linked to this flat.
    const agentEmail = `profile.agent.${stamp}@example.com`;
    expect(
      (
        await request.post("/api/admin/agents", {
          data: { email: agentEmail, password: "Synthetic-test-only", fullName: "Profile Coordinator", phone: "+91 98300 22110" },
        })
      ).status()
    ).toBe(201);
    expect(
      (
        await request.post(`/api/admin/properties/${propertyId}/stakeholders`, {
          data: { role: "assigned_agent", email: agentEmail },
        })
      ).status()
    ).toBe(201);
    const agent = await playwright.request.newContext({ baseURL: BASE_URL, extraHTTPHeaders: visitorHeaders() });
    const owner = await playwright.request.newContext({ baseURL: BASE_URL, storageState: shared.ownerState, extraHTTPHeaders: visitorHeaders() });
    await signIn(agent, agentEmail, "Synthetic-test-only");

    // Facts apply at once; rent waits for the owner.
    const agentEdit = await agent.patch(`/api/properties/${propertyId}`, {
      data: { changes: { carpetAreaSqft: 950, floor: "4", expectedRentInr: 25000 } },
    });
    expect(agentEdit.status()).toBe(200);
    const agentJson = (await agentEdit.json()) as { applied: string[]; pending: string[] };
    expect(agentJson.applied.sort()).toEqual(["carpetAreaSqft", "floor"]);
    expect(agentJson.pending).toEqual(["expectedRentInr"]);

    const ownerView = (await (await owner.get(`/api/properties/${propertyId}`)).json()) as {
      actor: string;
      profile: { carpetAreaSqft: number; expectedRentInr: number };
      changes: Array<{ id: number; field: string; status: string; changedByRole: string; changedBy: string }>;
    };
    expect(ownerView.actor).toBe("owner");
    expect(ownerView.profile.carpetAreaSqft).toBe(950);
    expect(ownerView.profile.expectedRentInr).toBe(0);
    const areaChange = ownerView.changes.find((c) => c.field === "carpetAreaSqft")!;
    expect(areaChange).toMatchObject({ status: "applied", changedByRole: "property_manager", changedBy: agentEmail });
    const rentChange = ownerView.changes.find((c) => c.field === "expectedRentInr")!;
    expect(rentChange.status).toBe("pending");

    // Only the owner confirms.
    expect(
      (await agent.patch(`/api/properties/${propertyId}/changes/${rentChange.id}`, { data: { decision: "approved" } })).status()
    ).toBe(403);
    expect(
      (await owner.patch(`/api/properties/${propertyId}/changes/${rentChange.id}`, { data: { decision: "approved" } })).status()
    ).toBe(200);
    expect(
      (await owner.patch(`/api/properties/${propertyId}/changes/${rentChange.id}`, { data: { decision: "rejected" } })).status()
    ).toBe(409);

    // Owner edits commercial terms directly; completing the profile clears missing fields.
    const ownerEdit = await owner.patch(`/api/properties/${propertyId}`, {
      data: {
        changes: {
          expectedDepositInr: 50000,
          configuration: "2 BHK",
          furnishing: "semi-furnished",
          rentalScope: true,
          availableFrom: "2027-01-15",
        },
      },
    });
    expect(ownerEdit.status()).toBe(200);
    const ownerEditJson = (await ownerEdit.json()) as {
      pending: string[];
      missingFields: string[];
      profile: { expectedRentInr: number; profileCompletedAt: string };
    };
    expect(ownerEditJson.pending).toEqual([]);
    expect(ownerEditJson.profile.expectedRentInr).toBe(25000);
    expect(ownerEditJson.missingFields).toEqual([]);
    expect(ownerEditJson.profile.profileCompletedAt).not.toBe("");

    // Bad input and unrelated people are refused.
    expect((await owner.patch(`/api/properties/${propertyId}`, { data: { changes: { notAField: 1 } } })).status()).toBe(400);
    expect((await owner.patch(`/api/properties/${propertyId}`, { data: { changes: { carpetAreaSqft: -5 } } })).status()).toBe(400);
    // The coordinator is linked to one flat only.
    expect((await agent.get(`/api/properties/${otherPropertyId}`)).status()).toBe(403);
    expect((await agent.patch(`/api/properties/${otherPropertyId}`, { data: { changes: { floor: "9" } } })).status()).toBe(403);

    // Listing pre-fills from the profile: no rent or area typed.
    const listingRes = await owner.post("/api/owner/listings", {
      data: { propertyId, title: "Profile-filled flat", rentalAuthorityAccepted: true },
    });
    expect(listingRes.status()).toBe(201);
    const { listing } = (await listingRes.json()) as {
      listing: { monthlyRent: number; areaSqft: number; securityDeposit: number };
    };
    expect(listing).toMatchObject({ monthlyRent: 25000, areaSqft: 950, securityDeposit: 50000 });

    // Delegate (power of attorney): needs the POA on file, can view and propose, cannot grant rental authority.
    const delegateEmail = `profile.delegate.${stamp}@example.com`;
    expect(
      (
        await request.post(`/api/admin/properties/${propertyId}/stakeholders`, {
          data: { role: "delegate", email: delegateEmail, fullName: "Synthetic Delegate" },
        })
      ).status()
    ).toBe(400);
    const poaRes = await request.post("/api/documents", {
      data: {
        propertyId,
        category: "power_of_attorney",
        displayName: "POA.pdf",
        mimeType: "application/pdf",
        contentBase64: Buffer.from("%PDF-1.4 synthetic poa").toString("base64"),
      },
    });
    expect(poaRes.status()).toBe(201);
    const { document: poa } = (await poaRes.json()) as { document: { id: number } };
    const delegateRes = await request.post(`/api/admin/properties/${propertyId}/stakeholders`, {
      data: { role: "delegate", email: delegateEmail, fullName: "Synthetic Delegate", poaDocumentId: poa.id },
    });
    expect(delegateRes.status()).toBe(201);
    const { initialPassword: delegatePassword } = (await delegateRes.json()) as { initialPassword: string };
    const delegate = await playwright.request.newContext({ baseURL: BASE_URL, extraHTTPHeaders: visitorHeaders() });
    await signIn(delegate, delegateEmail, delegatePassword);
    const delegateDash = (await (await delegate.get("/api/owner/dashboard")).json()) as {
      properties: Array<{ id: number }>;
    };
    expect(delegateDash.properties.map((p) => p.id)).toEqual([propertyId]);
    expect((await delegate.get(`/api/properties/${otherPropertyId}`)).status()).toBe(403);
    const delegateEdit = (await (
      await delegate.patch(`/api/properties/${propertyId}`, { data: { changes: { expectedRentInr: 27000 } } })
    ).json()) as { pending: string[] };
    expect(delegateEdit.pending).toEqual(["expectedRentInr"]);
    expect(
      (
        await delegate.post("/api/owner/listings", {
          data: { propertyId, title: "Delegate listing", rentalAuthorityAccepted: true },
        })
      ).status()
    ).toBe(403);

    await Promise.all([agent.dispose(), owner.dispose(), delegate.dispose()]);
  });

  // WP4, WP5 (task count) and WP6 (co-owners): one mandate for several flats.
  test("Multi-flat mandate with co-owner signatures, carpet-area fee and per-flat onboarding", async () => {
    const request = shared.admin!;
    const stamp = Date.now();
    const ownerEmail = `mandate.owner.${stamp}@example.com`;
    const coOwnerEmail = `mandate.coowner.${stamp}@example.com`;
    expect(
      (
        await request.post("/api/leads", {
          data: {
            leadType: "vacant_care_assessment",
            sourcePage: "/property-management",
            fullName: "Synthetic Mandate Owner",
            phone: "+91 98300 33221",
            email: ownerEmail,
            locality: `Mandate Towers ${stamp}, Joka`,
          },
        })
      ).status()
    ).toBe(201);
    const { leads } = (await (await request.get("/api/admin/crm/leads")).json()) as {
      leads: Array<{ id: number; email: string }>;
    };
    const leadId = leads.find((l) => l.email === ownerEmail)!.id;

    // Carpet area is required because the fee depends on it.
    expect(
      (
        await request.post("/api/admin/onboarding/flats", {
          data: { leadId, society: "Godrej Se7en", unitNumber: "1A", scope: "care" },
        })
      ).status()
    ).toBe(400);
    const flats = [
      { unitNumber: "1A", carpetAreaSqft: 1000, scope: "care", fee: 3000 },
      { unitNumber: "2B", carpetAreaSqft: 850, scope: "rental", fee: 2550 },
      { unitNumber: "3C", carpetAreaSqft: 1200, scope: "care_and_rental", fee: 3600 },
    ];
    for (const f of flats) {
      const res = await request.post("/api/admin/onboarding/flats", {
        data: { leadId, society: "Godrej Se7en", unitNumber: f.unitNumber, configuration: "2 BHK", carpetAreaSqft: f.carpetAreaSqft, scope: f.scope },
      });
      expect(res.status()).toBe(201);
      expect(((await res.json()) as { flat: { feeInr: number } }).flat.feeInr).toBe(f.fee);
    }
    expect(
      (
        await request.post("/api/admin/onboarding/flats", {
          data: { leadId, society: "godrej se7en", unitNumber: "1a", carpetAreaSqft: 900, scope: "care" },
        })
      ).status()
    ).toBe(409);

    const mandateBase = {
      leadId,
      templateType: "property_management",
      customerName: "Synthetic Mandate Owner",
      customerEmail: ownerEmail,
      customerPhone: "+91 98300 33221",
      propertySummary: "Three flats, Godrej Se7en",
      monthlyFee: 2000,
    };
    // The per-job repair limit is capped at Rs. 2,000 (decided 20 Dec 2026).
    expect(
      (await request.post("/api/admin/agreements", { data: { ...mandateBase, repairApprovalLimitInr: 2500 } })).status()
    ).toBe(400);

    const agrRes = await request.post("/api/admin/agreements", {
      data: {
        repairApprovalLimitInr: 2000,
        leadId,
        templateType: "property_management",
        customerName: "Synthetic Mandate Owner",
        customerEmail: ownerEmail,
        customerPhone: "+91 98300 33221",
        propertySummary: "Three flats, Godrej Se7en",
        monthlyFee: 2000,
        coOwners: [{ fullName: "Synthetic Co Owner", email: coOwnerEmail }],
      },
    });
    expect(agrRes.status()).toBe(201);
    const agrJson = (await agrRes.json()) as {
      agreement: { signToken: string; onboardingFeeInr: number; renderedBody: string; templateVersion: string };
      flats: Array<{ feeInr: number }>;
      signers: Array<{ signToken: string; fullName: string }>;
    };
    expect(agrJson.agreement.onboardingFeeInr).toBe(9150);
    expect(agrJson.agreement.templateVersion).toBe("v1.1");
    expect(agrJson.flats.map((f) => f.feeInr)).toEqual([3000, 2550, 3600]);
    expect(agrJson.agreement.renderedBody).toContain("Schedule A");
    expect(agrJson.agreement.renderedBody).toContain("Synthetic Co Owner");
    expect(agrJson.agreement.renderedBody).toContain("Authority to Rent");
    expect(agrJson.agreement.renderedBody).toContain("Rs. 9,150");
    expect(agrJson.agreement.renderedBody).toContain("Repairs and Approvals (Rs. 2,000 per-job limit)");
    expect(agrJson.agreement.renderedBody).not.toContain("Rs. 0 Threshold");
    expect(agrJson.signers).toHaveLength(1);

    // Primary signs: agreement waits for the co-owner, no payment yet.
    const firstSign = await request.post("/api/agreements/sign", {
      data: { token: agrJson.agreement.signToken, signerName: "Synthetic Mandate Owner", consent: true },
    });
    expect(firstSign.status()).toBe(200);
    const firstJson = (await firstSign.json()) as { agreement: { status: string }; paymentToken: string | null };
    expect(firstJson.agreement.status).toBe("partially_signed");
    expect(firstJson.paymentToken).toBeNull();
    expect((await request.post("/api/admin/onboarding/convert", { data: { leadId } })).status()).toBe(400);

    // Co-owner sees their own name and signs; payment for the full fee follows.
    const coToken = agrJson.signers[0].signToken;
    const coView = (await (await request.get(`/api/agreements/sign?token=${coToken}`)).json()) as {
      agreement: { customerName: string; status: string; waitingForSignatures: number };
    };
    expect(coView.agreement).toMatchObject({ customerName: "Synthetic Co Owner", status: "issued", waitingForSignatures: 1 });
    const coSign = await request.post("/api/agreements/sign", {
      data: { token: coToken, signerName: "Synthetic Co Owner", consent: true },
    });
    const coJson = (await coSign.json()) as { agreement: { status: string }; paymentToken: string | null };
    expect(coJson.agreement.status).toBe("signed");
    expect(coJson.paymentToken).toBeTruthy();

    expect(
      (await request.post("/api/payments/submit", { data: { token: coJson.paymentToken, utr: "556677889900" } })).status()
    ).toBe(200);
    const { payments } = (await (await request.get("/api/admin/payments")).json()) as {
      payments: Array<{ id: number; leadId: number; amountInr: number }>;
    };
    const payment = payments.find((p) => p.leadId === leadId)!;
    expect(payment.amountInr).toBe(9150);
    expect(
      (
        await request.patch(`/api/admin/payments/${payment.id}`, {
          data: { action: "verify", notes: "Synthetic bank match" },
        })
      ).status()
    ).toBe(200);

    // Verification converted the lead: one owner, three flats, co-owner on each.
    const convRes = await request.post("/api/admin/onboarding/convert", { data: { leadId } });
    expect(convRes.status()).toBe(201);
    const conv = (await convRes.json()) as { propertyIds: number[]; tasks: unknown[] };
    expect(conv.propertyIds).toHaveLength(3);
    expect(conv.tasks).toHaveLength(3 * 7);

    // Repairs within the agreed Rs. 2,000 limit go ahead; anything above waits for the owner.
    const quote = async (amount: number) =>
      (
        await (
          await request.post("/api/admin/operations/approvals", {
            data: { propertyId: conv.propertyIds[0], title: `Synthetic repair ${amount}`, quotedAmountInr: amount },
          })
        ).json()
      ).approval as { status: string; autoApproved: boolean; decisionNotes: string };
    expect(await quote(2000)).toMatchObject({ status: "approved", autoApproved: true });
    expect((await quote(1500)).decisionNotes).toContain("Rs. 2,000 per-job limit in signed agreement IBH-AGR");
    expect(await quote(2001)).toMatchObject({ status: "pending", autoApproved: false });

    const expectations = [
      { area: 1000, authority: false },
      { area: 850, authority: true },
      { area: 1200, authority: true },
    ];
    for (const [i, propertyId] of conv.propertyIds.entries()) {
      const view = (await (await request.get(`/api/properties/${propertyId}`)).json()) as {
        profile: { carpetAreaSqft: number; unitNumber: string; rentalScope: boolean };
        rentalAuthorityRecorded: boolean;
      };
      expect(view.profile.carpetAreaSqft).toBe(expectations[i].area);
      expect(view.profile.rentalScope).toBe(expectations[i].authority);
      expect(view.rentalAuthorityRecorded).toBe(expectations[i].authority);
      const { stakeholders } = (await (await request.get(`/api/admin/properties/${propertyId}/stakeholders`)).json()) as {
        stakeholders: Array<{ role: string; email: string; canApproveExpenses: boolean }>;
      };
      // An assigned coordinator may also appear, from lead routing.
      expect(stakeholders.filter((s) => s.role !== "assigned_agent").map((s) => s.role).sort()).toEqual([
        "co_owner",
        "primary_owner",
      ]);
      expect(stakeholders.find((s) => s.role === "co_owner")).toMatchObject({ email: coOwnerEmail, canApproveExpenses: true });
    }

    // Flats on a converted lead are frozen.
    expect(
      (
        await request.post("/api/admin/onboarding/flats", {
          data: { leadId, society: "Godrej Se7en", unitNumber: "4D", carpetAreaSqft: 700, scope: "care" },
        })
      ).status()
    ).toBe(409);
  });

  // WP7: outbound prospecting with do-not-contact, cadence cap and a per-society funnel.
  test("Owner outreach logs touches, respects do-not-contact and the cadence cap, and reports per society", async ({
    browser,
  }) => {
    const request = shared.admin!;
    const stamp = Date.now();
    const society = `Outreach Heights ${stamp}`;
    const tail = String(stamp).slice(-4);
    const prospect = async (data: Record<string, unknown>) =>
      request.post("/api/admin/outreach/prospects", { data: { society, source: "referral", ...data } });

    // Validation and duplicate phone.
    expect((await prospect({ fullName: "X", phone: "+91 98111 0" })).status()).toBe(400);
    expect((await prospect({ fullName: "Bad Source", phone: `+91 98111 1${tail}`, source: "billboard" })).status()).toBe(400);
    const keen = await prospect({ fullName: "Keen Owner", phone: `+91 98111 2${tail}`, email: `keen.${stamp}@example.com`, unitsEstimate: 3, tower: "B" });
    expect(keen.status()).toBe(201);
    const keenId = ((await keen.json()) as { prospect: { id: number } }).prospect.id;
    expect((await prospect({ fullName: "Same Phone", phone: `98111 2${tail}` })).status()).toBe(409);
    const quiet = await prospect({ fullName: "Quiet Owner", phone: `+91 98111 3${tail}`, source: "cold_call" });
    const quietId = ((await quiet.json()) as { prospect: { id: number } }).prospect.id;
    const busy = await prospect({ fullName: "Busy Owner", phone: `+91 98111 4${tail}`, source: "society_event" });
    const busyId = ((await busy.json()) as { prospect: { id: number } }).prospect.id;

    const touch = (id: number, outcome: string, channel = "call") =>
      request.post(`/api/admin/outreach/prospects/${id}/touches`, { data: { channel, outcome, notes: "Synthetic touch" } });

    // Converting before interest is refused; interest then conversion creates one owner lead.
    expect((await request.post(`/api/admin/outreach/prospects/${keenId}/convert`)).status()).toBe(409);
    expect((await touch(keenId, "bogus")).status()).toBe(400);
    expect((await touch(keenId, "no_answer")).status()).toBe(201);
    const interested = await touch(keenId, "meeting_booked", "whatsapp");
    expect(((await interested.json()) as { prospect: { status: string } }).prospect.status).toBe("interested");
    const conv = await request.post(`/api/admin/outreach/prospects/${keenId}/convert`);
    expect(conv.status()).toBe(201);
    const { leadId, prospect: converted } = (await conv.json()) as { leadId: number; prospect: { status: string; leadId: number } };
    expect(converted).toMatchObject({ status: "converted", leadId });
    expect((await request.post(`/api/admin/outreach/prospects/${keenId}/convert`)).status()).toBe(409);
    expect((await touch(keenId, "spoke")).status()).toBe(409);

    // Asked not to be contacted: the flag is set and no further touch or conversion is accepted.
    expect((await touch(quietId, "asked_not_to_contact")).status()).toBe(201);
    expect((await touch(quietId, "spoke")).status()).toBe(409);
    expect((await request.post(`/api/admin/outreach/prospects/${quietId}/convert`)).status()).toBe(409);
    expect(
      (await request.patch(`/api/admin/outreach/prospects/${quietId}`, { data: { doNotContact: false } })).status()
    ).toBe(400);

    // Cadence cap: the fourth unanswered touch pauses the prospect; a fifth is refused with a date.
    for (let i = 1; i <= 4; i += 1) expect((await touch(busyId, "no_answer")).status()).toBe(201);
    const view = (await (await request.get(`/api/admin/outreach/prospects/${busyId}`)).json()) as {
      prospect: { status: string; touchCount: number };
      touches: unknown[];
    };
    expect(view.prospect).toMatchObject({ status: "paused", touchCount: 4 });
    const fifth = await touch(busyId, "no_answer");
    expect(fifth.status()).toBe(409);
    expect(((await fifth.json()) as { error: string }).error).toMatch(/Next touch allowed from \d{4}-\d{2}-\d{2}/);

    // The converted lead signs a mandate, which the society report counts.
    const agr = await request.post("/api/admin/agreements", {
      data: {
        leadId,
        templateType: "property_management",
        customerName: "Keen Owner",
        customerEmail: `keen.${stamp}@example.com`,
        customerPhone: `+91 98111 2${tail}`,
        propertySummary: `Flat in ${society}`,
        monthlyFee: 2000,
      },
    });
    expect(agr.status()).toBe(201);
    const signToken = ((await agr.json()) as { agreement: { signToken: string } }).agreement.signToken;
    expect(
      (await request.post("/api/agreements/sign", { data: { token: signToken, signerName: "Keen Owner", consent: true } })).status()
    ).toBe(200);

    const { societies } = (await (await request.get("/api/admin/outreach/report")).json()) as {
      societies: Array<Record<string, unknown>>;
    };
    expect(societies.find((r) => r.society === society)).toEqual({
      society,
      prospects: 3,
      touches: 7,
      leads: 1,
      signedMandates: 1,
      doNotContact: 1,
      prospectToLeadPct: 33,
      leadToMandatePct: 100,
    });

    // The staff console shows the same row.
    const context = await browser.newContext({ storageState: await request.storageState() });
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/admin`);
    await page.getByTestId("admin-tab-outreach").click();
    const row = page.getByTestId("outreach-society-report").getByRole("row", { name: new RegExp(society) });
    await expect(row).toContainText("100%");
    await context.close();
  });
});
