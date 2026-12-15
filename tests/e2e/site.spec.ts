import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const PUBLIC_ROUTES = [
  {
    path: "/",
    title: "Property Management in Joka, Kolkata | Ibhan",
  },
  {
    path: "/property-management",
    title: "Residential Property Management Services in Joka",
  },
  {
    path: "/rental-management",
    title: "Rental & Tenant Management in Joka, Kolkata",
  },
  {
    path: "/blog",
    title: "Joka Homeowner Blog & Guides | Ibhan Property Management",
  },
  {
    path: "/about",
    title: "About Ibhan Property Management",
  },
  {
    path: "/contact",
    title: "Contact Your Local Property Manager in Joka",
  },
  {
    path: "/privacy",
    title: "Privacy Notice | Ibhan Property Management",
  },
  {
    path: "/terms",
    title: "Terms of Use | Ibhan Property Management",
  },
];

const AUDIT_DIR = path.join(process.cwd(), "test-results", "audit-v4");

test.describe("Ibhan Property Management — Editorial Design, Blog CMS, CRM & Auth Portal", () => {
  test.beforeAll(() => {
    fs.mkdirSync(AUDIT_DIR, { recursive: true });
  });

  test("public routes, robots/sitemap, Blog in header & footer, zero broken images, and single-line desktop H2s", async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    expect(await sitemapRes.text()).toContain("/blog");

    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    const healthJson = (await healthRes.json()) as {
      ok: boolean;
      postsCount: number;
    };
    expect(healthJson.ok).toBe(true);
    expect(healthJson.postsCount).toBeGreaterThanOrEqual(4);

    await page.setViewportSize({ width: 1440, height: 900 });

    for (const route of PUBLIC_ROUTES) {
      const response = await page.goto(route.path, { waitUntil: "networkidle" });
      expect(response?.status(), `Status for ${route.path}`).toBe(200);
      await expect(page).toHaveTitle(route.title);

      expect(await page.locator("h1").count(), `H1 count on ${route.path}`).toBe(1);

      const description = await page
        .locator('meta[name="description"]')
        .getAttribute("content");
      expect(description && description.length > 40).toBeTruthy();

      await expect(
        page.getByRole("link", { name: "Chat on WhatsApp" })
      ).toHaveCount(0);

      const checks = await page.evaluate(() => {
        const bodyStyle = getComputedStyle(document.body);
        const brokenImgs = Array.from(document.querySelectorAll("img")).filter(
          (img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth === 0
        ).length;
        return {
          fontSize: parseFloat(bodyStyle.fontSize),
          lineHeight: parseFloat(bodyStyle.lineHeight),
          brokenImgs,
          overflow:
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        };
      });

      expect(checks.fontSize).toBeGreaterThanOrEqual(16);
      expect(checks.lineHeight).toBeGreaterThanOrEqual(24);
      expect(checks.brokenImgs, `Broken images on ${route.path}`).toBe(0);
      expect(checks.overflow, `Horizontal overflow on ${route.path}`).toBe(false);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);

    // Single-line desktop section H2 check
    for (const checkPath of [
      "/",
      "/property-management",
      "/rental-management",
      "/about",
    ]) {
      await page.goto(checkPath, { waitUntil: "networkidle" });
      const wrappedHeadings = await page.evaluate(() =>
        Array.from(document.querySelectorAll("main section h2"))
          .map((h2) => {
            const rect = h2.getBoundingClientRect();
            const lh = parseFloat(getComputedStyle(h2).lineHeight) || 48;
            return {
              text: h2.textContent?.trim() || "",
              height: Math.round(rect.height),
              lines: Math.round(rect.height / lh),
            };
          })
          .filter((item) => item.lines > 1 && item.height > 60)
      );
      expect(
        wrappedHeadings,
        `Wrapped H2 headings on ${checkPath}`
      ).toEqual([]);
    }

    // Blog present in BOTH Header and Footer; header stays owner-focused
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(
      page.locator("header nav").getByRole("link", { name: "Blog" })
    ).toBeVisible();
    await expect(
      page.locator("footer").getByRole("link", { name: /Blog/i })
    ).toBeVisible();
    const headerText = await page.locator("header nav").innerText();
    expect(headerText).not.toContain("Tenant Support");

    // Retired standalone pages still return 404
    for (const retired of ["/maintenance", "/guides"]) {
      const res = await page.goto(retired, { waitUntil: "networkidle" });
      expect(res?.status()).toBe(404);
    }
  });

  test("Homepage Editorial Hero slide switcher, Joka communities, Proof switcher, and Quick Brief/Callback workflows", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // Hero slide switcher 01 -> 02 -> 03
    await expect(page.getByTestId("hero-slide-01")).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await page.getByTestId("hero-slide-02").click();
    await expect(page.getByTestId("hero-slide-02")).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await page.getByTestId("hero-slide-03").click();
    await expect(page.getByTestId("hero-slide-03")).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await page.getByTestId("hero-slide-01").click();

    // Locality dropdown Joka-only check
    const localityText = await page.locator('select[name="area"]').innerText();
    expect(localityText).toContain("Godrej Se7en, Joka");
    expect(localityText).toContain("DTC Southern Heights, Joka");
    expect(localityText).toContain("PS The 102, Joka");
    expect(localityText).not.toContain("Thakurpukur");
    expect(localityText).not.toContain("Behala");
    expect(localityText).not.toContain("Diamond Harbour");

    // Communities gallery
    await expect(
      page.locator("#joka-communities").getByText("Godrej Se7en, Joka")
    ).toBeVisible();
    await expect(
      page.locator("#joka-communities").getByText("DTC Southern Heights, Joka")
    ).toBeVisible();
    await expect(
      page.locator("#joka-communities").getByText("PS The 102, Joka")
    ).toBeVisible();

    // Owner Proof switcher
    const proofPanel = page.getByTestId("owner-proof-panel");
    await expect(proofPanel).toContainText("Godrej Se7en · Vacant Check");
    await page.getByRole("tab", { name: "Pre-Approved Quote" }).click();
    await expect(proofPanel).toContainText("₹1,850.00");

    // Inline callback submission
    await page.getByRole("tab", { name: "Request a call back" }).click();
    await page.locator("#callback-name").fill("Sujata Roy");
    await page.locator("#callback-phone").fill("+91 98300 54321");
    await page.getByRole("button", { name: "Request a call" }).click();
    await expect(page.getByTestId("callback-success")).toContainText("IBH-CBK-");

    // Header Blog link navigates to /blog and opens an article
    await page.locator("header nav").getByRole("link", { name: "Blog" }).click();
    await page.waitForURL("/blog");
    await expect(
      page.getByTestId("blog-card-5-checks-before-you-rent-out-your-flat-joka")
    ).toBeVisible();
    await page
      .getByRole("link", { name: "5 checks before you rent out your flat in Joka" })
      .first()
      .click();
    await page.waitForURL(/\/blog\/5-checks-before-you-rent-out-your-flat-joka/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "5 checks before you rent out your flat in Joka",
      })
    ).toBeVisible();
  });

  test("Owner Notes newsletter subscribe/unsubscribe & cookie consent banner", async ({
    page,
  }) => {
    const uniqueEmail = `owner.${Date.now()}@example.com`;
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    const banner = page.getByTestId("cookie-consent-banner");
    await expect(banner).toBeVisible();
    await banner.getByRole("button", { name: "Essential only" }).click();
    await expect(banner).toHaveCount(0);

    const newsletterSection = page.locator("#owner-notes");
    await newsletterSection.locator("#newsletter-email").fill(uniqueEmail);
    await newsletterSection.locator("#newsletter-consent").check();
    await newsletterSection
      .getByRole("button", { name: "Subscribe to Owner Notes" })
      .click();
    const successBox = page.getByTestId("newsletter-success");
    await expect(successBox).toBeVisible();

    await successBox.getByRole("link", { name: "Manage or unsubscribe" }).click();
    await page.waitForURL(/\/newsletter\/unsubscribe\?token=/);
    await expect(page.getByTestId("unsubscribe-success")).toContainText(
      uniqueEmail
    );
  });

  test("RBAC enforcement: /api/admin/** returns 401 unauthenticated and 403 for resident role", async ({
    page,
    request,
  }) => {
    const unauthOverview = await request.get("/api/admin/overview");
    expect(unauthOverview.status()).toBe(401);

    const unauthPosts = await request.get("/api/admin/posts");
    expect(unauthPosts.status()).toBe(401);

    const unauthLeads = await request.get("/api/admin/crm/leads");
    expect(unauthLeads.status()).toBe(401);

    const unauthTasks = await request.get("/api/admin/crm/tasks");
    expect(unauthTasks.status()).toBe(401);

    const unauthTenant = await request.get("/api/tenant-requests");
    expect(unauthTenant.status()).toBe(401);

    // Sign in as resident
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/tenant-support", { waitUntil: "networkidle" });
    await page.locator("#resident-email").fill("resident.joka@ibhan.in");
    await page.locator("#resident-password").fill("IbhanResident2026");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByTestId("authenticated-tenant-portal")).toBeVisible();

    const forbiddenAdmin = await page.evaluate(async () => {
      const [ov, ld, tk] = await Promise.all([
        fetch("/api/admin/overview"),
        fetch("/api/admin/crm/leads"),
        fetch("/api/admin/crm/tasks"),
      ]);
      return [ov.status, ld.status, tk.status];
    });
    expect(forbiddenAdmin).toEqual([403, 403, 403]);

    await page.getByRole("button", { name: "Sign out" }).click();
  });

  test("End-to-end Admin Blog CMS create -> live /blog verification -> delete, plus Owner CRM & Resident Repair sync", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Submit Owner Enquiry on /contact
    await page.goto("/contact?area=DTC+Southern+Heights%2C+Joka", {
      waitUntil: "networkidle",
    });
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.locator("#owner-name").fill("Debashis Sen");
    await page.locator("#owner-phone").fill("+91 98300 77889");
    await page.locator("#owner-email").fill("debashis.joka@example.com");
    await page.getByRole("button", { name: "Send" }).click();
    const enquiryRef = (await page.getByTestId("enquiry-ref").innerText()).trim();
    expect(enquiryRef).toContain("IBH-OWN-");

    // 2. Resident signs in and submits a Repair Request on /tenant-support
    await page.goto("/tenant-support", { waitUntil: "networkidle" });
    await page.locator("#resident-email").fill("resident.joka@ibhan.in");
    await page.locator("#resident-password").fill("IbhanResident2026");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByTestId("authenticated-tenant-portal")).toBeVisible();

    await page
      .locator("#tenant-description")
      .fill("Kitchen angle valve slight drip below sink trap.");
    await page.getByRole("button", { name: "Send request" }).click();
    const repairRef = (await page.getByTestId("tenant-ref").innerText()).trim();
    expect(repairRef).toContain("IBH-TNT-");

    await page.getByRole("button", { name: "Sign out" }).click();

    // 3. Sign in to /admin as Staff Administrator
    await page.goto("/admin", { waitUntil: "networkidle" });
    await page.locator("#admin-email").fill("admin@ibhan.in");
    await page.locator("#admin-password").fill("IbhanAdmin2026");
    await page.getByRole("button", { name: "Sign in to CMS & CRM" }).click();
    await expect(page.getByTestId("admin-console")).toBeVisible();

    // Screenshot of loaded admin overview
    await expect(page.getByText("Open owner enquiries")).toBeVisible();
    await page.screenshot({
      path: path.join(AUDIT_DIR, "admin-console-1440.png"),
      fullPage: false,
    });

    // 4. Update Owner Enquiry in CRM and confirm persistence across reload
    await page.getByTestId("admin-tab-crm").click();
    const enquiryCard = page.getByTestId(`crm-enquiry-${enquiryRef}`);
    await expect(enquiryCard).toBeVisible();
    await enquiryCard
      .getByLabel(`Status for ${enquiryRef}`)
      .selectOption("inspection_scheduled");
    await enquiryCard
      .getByPlaceholder("Staff coordination note...")
      .fill("Site walkthrough booked Friday 11 am.");
    await enquiryCard.getByRole("button", { name: "Save CRM update" }).click();
    await expect(page.getByRole("status")).toContainText("saved");

    // 5. Assign technician & schedule Repair Request in Resident Repairs tab
    await page.getByTestId("admin-tab-repairs").click();
    const repairCard = page.getByTestId(`crm-repair-${repairRef}`);
    await expect(repairCard).toBeVisible();
    await repairCard
      .getByLabel(`Repair status for ${repairRef}`)
      .selectOption("scheduled");
    await repairCard
      .getByLabel(`Assigned technician for ${repairRef}`)
      .fill("Suman Das");
    await repairCard
      .getByLabel(`Staff note for ${repairRef}`)
      .fill("Plumber arriving Friday 11 am.");
    await repairCard.getByRole("button", { name: "Sync update" }).click();
    await expect(page.getByRole("status")).toContainText("synced");

    // 6. Create & Publish a Blog Post in Blog CMS, verify live, then delete it cleanly
    const testTitle = `Pre-monsoon checks at Godrej Se7en ${Date.now()}`;
    await page.getByTestId("admin-tab-blog").click();
    await page.getByTestId("admin-new-post-btn").click();
    await page.locator('input[name="postTitle"]').fill(testTitle);
    await page
      .locator('textarea[name="postSummary"]')
      .fill(
        "Practical balcony scupper clearing and angle valve inspection checklist before monsoon rains arrive in Joka."
      );
    await page
      .locator('textarea[name="sectionBody-0"]')
      .fill(
        "Test every utility valve and clear courtyard balcony drains prior to heavy South Kolkata rain."
      );
    await page.getByTestId("blog-editor-submit").click();
    await expect(page.getByRole("status")).toContainText(testTitle);

    // Verify live on /blog and /blog/[slug]
    await page.goto("/blog", { waitUntil: "networkidle" });
    await expect(page.getByText(testTitle)).toBeVisible();
    await page.getByRole("link", { name: testTitle }).first().click();
    await expect(
      page.getByRole("heading", { level: 1, name: testTitle })
    ).toBeVisible();

    // Delete test post via CMS to leave DB clean
    await page.goto("/admin", { waitUntil: "networkidle" });
    await page.getByTestId("admin-tab-blog").click();
    const createdCard = page.locator("article", { hasText: testTitle });
    await expect(createdCard).toBeVisible();
    await createdCard.getByRole("button", { name: /Delete/i }).click();
    await expect(page.getByRole("status")).toContainText("Removed article");

    // Sign out admin, verify CRM update persisted for Resident on /tenant-support
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.goto("/tenant-support", { waitUntil: "networkidle" });
    await page.locator("#resident-email").fill("resident.joka@ibhan.in");
    await page.locator("#resident-password").fill("IbhanResident2026");
    await page.getByRole("button", { name: "Sign in" }).click();
    const residentList = page.getByTestId("resident-requests-list");
    await expect(residentList).toContainText("Assigned technician: Suman Das");
    await expect(residentList).toContainText("Plumber arriving Friday 11 am.");
  });

  test("visual audit & zero duplicate photography across Home, Property Management, Rental Management, About, and Blog", async ({
    page,
  }) => {
    const extractImageKeys = async (selector = "main img") =>
      page.evaluate((sel) => {
        return Array.from(document.querySelectorAll(sel)).map((el) => {
          const raw = el.getAttribute("src") || "";
          try {
            const parsed = new URL(raw, window.location.origin);
            return parsed.searchParams.get("url") || parsed.pathname;
          } catch {
            return raw;
          }
        });
      }, selector);

    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Homepage: zero duplicate images across all sections
    await page.goto("/", { waitUntil: "networkidle" });
    const homeImages = await extractImageKeys("main img");
    expect(homeImages.length).toBeGreaterThanOrEqual(12);
    expect(new Set(homeImages).size, `Home images must be unique: ${homeImages.join(", ")}`).toBe(
      homeImages.length
    );

    // Collect non-blog marketing photos on Home to ensure zero reuse on interior service pages
    const homeMarketingImages = await extractImageKeys("main section:not(#owner-guides) img");

    // 2. Property Management (excluding #owner-guides): zero internal duplicates & zero reuse from Home
    await page.goto("/property-management", { waitUntil: "networkidle" });
    const pmMarketingImages = await extractImageKeys("main section:not(#owner-guides) img");
    expect(pmMarketingImages.length).toBe(4);
    expect(new Set(pmMarketingImages).size).toBe(pmMarketingImages.length);
    for (const imgPath of pmMarketingImages) {
      expect(homeMarketingImages, `${imgPath} reused from Home`).not.toContain(imgPath);
    }

    // 3. Rental Management & About: unique images
    await page.goto("/rental-management", { waitUntil: "networkidle" });
    const rentalImages = await extractImageKeys("main img");
    expect(rentalImages.length).toBe(1);
    expect(homeMarketingImages).not.toContain(rentalImages[0]);
    expect(pmMarketingImages).not.toContain(rentalImages[0]);

    await page.goto("/about", { waitUntil: "networkidle" });
    const aboutImages = await extractImageKeys("main img");
    expect(aboutImages.length).toBe(1);
    expect(homeMarketingImages).not.toContain(aboutImages[0]);
    expect(pmMarketingImages).not.toContain(aboutImages[0]);
    expect(rentalImages).not.toContain(aboutImages[0]);

    // 4. Responsive & full-page screenshots
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/", { waitUntil: "networkidle" });
      await page.waitForTimeout(300);

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(overflow, `Overflow at ${width}px`).toBe(false);

      await page.screenshot({
        path: path.join(AUDIT_DIR, `home-above-fold-${width}.png`),
        fullPage: false,
      });
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    for (const item of [
      { url: "/", name: "home-full-1440.png" },
      { url: "/property-management", name: "property-management-full-1440.png" },
      { url: "/rental-management", name: "rental-management-full-1440.png" },
      { url: "/about", name: "about-full-1440.png" },
      { url: "/blog", name: "blog-full-1440.png" },
    ]) {
      await page.goto(item.url, { waitUntil: "networkidle" });
      const banner = page.getByTestId("cookie-consent-banner");
      if (await banner.isVisible()) {
        await banner.getByRole("button", { name: "Essential only" }).click();
      }
      for (const y of [700, 1500, 2300, 3100, 0]) {
        await page.evaluate((pos) => window.scrollTo(0, pos), y);
        await page.waitForTimeout(150);
      }
      await page.screenshot({
        path: path.join(AUDIT_DIR, item.name),
        fullPage: true,
      });
    }
  });

  test("End-to-end 5 Client Lead Forms -> Automated Scoring/Routing -> Admin Lead Pipeline, Task Completion & CSV Export", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Property Care Assessment on /property-management (NRI + Godrej Se7en => high priority)
    await page.goto("/property-management", { waitUntil: "networkidle" });
    const careForm = page.getByTestId("pm-care-lead-form");
    await careForm.locator("#pm-care-name").fill("Soumya Bose");
    await careForm.locator("#pm-care-phone").fill("+91 98300 41122");
    await careForm.locator("#pm-care-email").fill("soumya.nri@example.com");
    await careForm
      .getByRole("button", { name: "Request property care assessment" })
      .click();
    const careReceipt = page.getByTestId("pm-care-lead-receipt");
    await expect(careReceipt).toBeVisible();
    await expect(careReceipt).toContainText("IBH-LD-");
    await expect(careReceipt).toContainText("high priority");
    await expect(careReceipt).toContainText("Dipuraj Thapa");
    const careRef = (await careReceipt.locator(".type-figure").innerText()).trim();

    // 2. Maintenance Estimate Form on /property-management#maintenance
    const maintForm = page.getByTestId("pm-maintenance-lead-form");
    await maintForm.getByPlaceholder("Owner name").fill("Arjun Mitra");
    await maintForm.getByPlaceholder("Mobile / WhatsApp (+91...)").fill("+91 98300 52233");
    await maintForm
      .getByPlaceholder(/Briefly describe/)
      .fill("Kitchen angle valve seepage.");
    await maintForm.getByRole("button", { name: "Request written quote" }).click();
    const maintReceipt = page.getByTestId("pm-maintenance-lead-receipt");
    await expect(maintReceipt).toContainText("IBH-LD-");
    await expect(maintReceipt).toContainText("Joka Maintenance Desk");

    // 3. Rental Readiness Lead Form on /rental-management
    await page.goto("/rental-management", { waitUntil: "networkidle" });
    const rentalForm = page.getByTestId("rental-lead-form");
    await rentalForm.getByPlaceholder("Your full name").fill("Nandini Roy");
    await rentalForm.getByPlaceholder("Mobile / WhatsApp").fill("+91 98300 63344");
    await rentalForm.getByPlaceholder("Email address").fill("nandini@example.com");
    await rentalForm
      .getByRole("button", { name: "Request rent & readiness brief" })
      .click();
    const rentalReceipt = page.getByTestId("rental-lead-receipt");
    await expect(rentalReceipt).toContainText("IBH-LD-");
    await expect(rentalReceipt).toContainText("Joka Tenancy & KYC Desk");

    // 4. Coordinator Call Lead Form on /about
    await page.goto("/about", { waitUntil: "networkidle" });
    const coordForm = page.getByTestId("about-coordinator-form");
    await coordForm.getByPlaceholder("Your name").fill("Prasenjit Das");
    await coordForm
      .getByPlaceholder(/Phone or WhatsApp/)
      .fill("+91 98300 74455");
    await coordForm.getByPlaceholder("Email address").fill("prasenjit@example.com");
    await coordForm
      .getByRole("button", { name: /Book 15-minute Joka coordinator call/i })
      .click();
    await expect(page.getByTestId("about-coordinator-receipt")).toContainText(
      "IBH-LD-"
    );

    // 5. Article Checklist Lead Form on /blog/[slug]
    await page.goto("/blog/5-checks-before-you-rent-out-your-flat-joka", {
      waitUntil: "networkidle",
    });
    const blogForm = page.getByTestId("blog-checklist-form");
    await blogForm.getByPlaceholder("Your name").fill("Tanmoy Basu");
    await blogForm.getByPlaceholder("WhatsApp number").fill("+91 98300 85566");
    await blogForm
      .getByRole("button", { name: "Request tailored WhatsApp checklist" })
      .click();
    await expect(page.getByTestId("blog-checklist-receipt")).toContainText(
      "IBH-LD-"
    );

    // 6. Staff Admin /admin Lead Pipeline verification, stage-change workflow & task completion
    await page.goto("/admin", { waitUntil: "networkidle" });
    await page.locator("#admin-email").fill("admin@ibhan.in");
    await page.locator("#admin-password").fill("IbhanAdmin2026");
    await page.getByRole("button", { name: "Sign in to CMS & CRM" }).click();
    await expect(page.getByTestId("admin-console")).toBeVisible();

    await page.getByTestId("admin-tab-pipeline").click();
    await expect(page.getByTestId("lead-pipeline-tab")).toBeVisible();

    const leadCard = page.getByTestId(`crm-lead-${careRef}`);
    await expect(leadCard).toBeVisible();
    await expect(leadCard).toContainText("Soumya Bose");
    await expect(leadCard).toContainText(/high\s*·\s*100\/100/i);

    // Advance stage to inspection_scheduled -> verifies stage automation spawns walkthrough task
    await leadCard
      .getByLabel(`Pipeline stage for ${careRef}`)
      .selectOption("inspection_scheduled");
    await leadCard
      .getByLabel(`CRM note for ${careRef}`)
      .fill("Owner requested Friday walkthrough.");
    await leadCard.getByRole("button", { name: "Save & run workflow" }).click();
    await expect(page.getByRole("status")).toContainText(careRef);

    // Expand automated tasks & timeline and complete a task
    await page.getByTestId(`toggle-workflow-${careRef}`).click();
    await expect(leadCard).toContainText("Complete site walkthrough");
    await expect(leadCard).toContainText("Stage moved from new to inspection_scheduled");
    await leadCard.getByRole("button", { name: "Mark done" }).first().click();
    await expect(page.getByRole("status")).toContainText("completed");

    // Screenshot populated Lead Pipeline
    await page.screenshot({
      path: path.join(AUDIT_DIR, "admin-pipeline-1440.png"),
      fullPage: false,
    });

    // CSV export check while signed in
    const csvCheck = await page.evaluate(async () => {
      const res = await fetch("/api/admin/crm/leads?format=csv");
      return {
        status: res.status,
        contentType: res.headers.get("content-type") || "",
        body: await res.text(),
      };
    });
    expect(csvCheck.status).toBe(200);
    expect(csvCheck.contentType).toContain("text/csv");
    expect(csvCheck.body).toContain(careRef);

    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("admin-tab-pipeline").click();
    await expect(
      page
        .getByTestId(`crm-lead-${careRef}`)
        .getByLabel(`Pipeline stage for ${careRef}`)
    ).toHaveValue("inspection_scheduled");
  });
});
