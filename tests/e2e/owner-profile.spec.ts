import { expect, test, type APIRequestContext } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3100";

async function login(ctx: APIRequestContext, email: string, password: string) {
  expect((await ctx.post("/api/auth/login", { data: { email, password } })).status()).toBe(200);
}

// IBHAN-02 WP3 and WP6 (delegates): one flat profile edited by the owner and the
// assigned property manager, with commercial changes waiting for the owner.
test("Owner and property manager share one flat profile with history and owner confirmation", async ({
  request,
  playwright,
}) => {
  const stamp = Date.now();
  const ownerEmail = `profile.owner.${stamp}@example.com`;
  expect(
    (
      await request.post("/api/leads", {
        data: {
          leadType: "vacant_care_assessment",
          sourcePage: "/property-management",
          fullName: "Synthetic Profile Owner",
          phone: "+91 98300 55443",
          email: ownerEmail,
          locality: `Profile Court ${stamp}, Joka`,
        },
      })
    ).status()
  ).toBe(201);

  await login(request, "admin@ibhan.in", process.env.ADMIN_PASSWORD!);
  const { leads } = (await (await request.get("/api/admin/crm/leads")).json()) as {
    leads: Array<{ id: number; email: string }>;
  };
  const lead = leads.find((l) => l.email === ownerEmail)!;
  const conv = (await (
    await request.post("/api/admin/onboarding/convert", {
      data: { leadId: lead.id, unitNumber: "4B", overrideReason: "Synthetic profile test fixture" },
    })
  ).json()) as { propertyId: number; initialPassword: string };
  const propertyId = conv.propertyId;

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
  const otherAgentEmail = `profile.other.${stamp}@example.com`;
  await request.post("/api/admin/agents", {
    data: { email: otherAgentEmail, password: "Synthetic-test-only", fullName: "Other Coordinator", phone: "+91 98300 22119" },
  });

  const agent = await playwright.request.newContext({ baseURL: BASE_URL });
  const owner = await playwright.request.newContext({ baseURL: BASE_URL });
  const otherAgent = await playwright.request.newContext({ baseURL: BASE_URL });
  await login(agent, agentEmail, "Synthetic-test-only");
  await login(owner, ownerEmail, conv.initialPassword);
  await login(otherAgent, otherAgentEmail, "Synthetic-test-only");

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
  expect((await otherAgent.get(`/api/properties/${propertyId}`)).status()).toBe(403);
  expect((await otherAgent.patch(`/api/properties/${propertyId}`, { data: { changes: { floor: "9" } } })).status()).toBe(403);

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
  const delegate = await playwright.request.newContext({ baseURL: BASE_URL });
  await login(delegate, delegateEmail, delegatePassword);
  const delegateDash = (await (await delegate.get("/api/owner/dashboard")).json()) as {
    properties: Array<{ id: number }>;
  };
  expect(delegateDash.properties.map((p) => p.id)).toEqual([propertyId]);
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

  await Promise.all([agent.dispose(), owner.dispose(), otherAgent.dispose(), delegate.dispose()]);
});
