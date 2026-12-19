import { expect, test } from "@playwright/test";

// An owner with several flats must see the same history depth per flat as a
// one-flat owner. Before IBHAN-02 WP1 the dashboard capped statements at 24
// across the whole portfolio, so older months for each flat disappeared.
test("Owner with several flats gets per-flat dashboard history and a flat filter", async ({
  page,
  request,
}) => {
  const adminPassword = process.env.ADMIN_PASSWORD;
  expect(adminPassword).toBeTruthy();

  const flats = ["P1", "P2", "P3"];
  const monthsPerFlat = 26; // more than the 24-statement per-flat window
  const stamp = Date.now();
  const ownerEmail = `portfolio.owner.${stamp}@example.com`;

  for (const flat of flats) {
    const leadRes = await request.post("/api/leads", {
      data: {
        leadType: "vacant_care_assessment",
        sourcePage: "/property-management",
        fullName: "Synthetic Portfolio Owner",
        phone: "+91 98300 77881",
        email: ownerEmail,
        locality: `Portfolio Tower ${flat} ${stamp}, Joka`,
      },
    });
    expect(leadRes.status()).toBe(201);
  }

  expect(
    (
      await request.post("/api/auth/login", {
        data: { email: "admin@ibhan.in", password: adminPassword },
      })
    ).status()
  ).toBe(200);

  const { leads } = (await (await request.get("/api/admin/crm/leads")).json()) as {
    leads: Array<{ id: number; email: string }>;
  };
  const ownerLeads = leads.filter((l) => l.email === ownerEmail);
  expect(ownerLeads).toHaveLength(flats.length);

  const propertyIds: number[] = [];
  let initialPassword = "";
  for (const [index, lead] of ownerLeads.entries()) {
    const convRes = await request.post("/api/admin/onboarding/convert", {
      data: {
        leadId: lead.id,
        unitNumber: flats[index],
        overrideReason: "Synthetic portfolio test fixture",
      },
    });
    expect(convRes.status()).toBe(201);
    const conv = (await convRes.json()) as {
      propertyId: number;
      initialPassword?: string;
    };
    propertyIds.push(conv.propertyId);
    if (conv.initialPassword) initialPassword = conv.initialPassword;
  }
  expect(new Set(propertyIds).size).toBe(flats.length);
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

  expect(
    (
      await page.request.post("/api/auth/login", {
        data: { email: ownerEmail, password: initialPassword },
      })
    ).status()
  ).toBe(200);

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
});
