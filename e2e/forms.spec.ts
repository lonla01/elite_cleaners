import { expect, test, type Page } from "@playwright/test";
import { randomIp, testDb, uniqueEmail } from "./db";

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-real-ip": randomIp() });
  // Decide on cookies up front so the banner never covers the form.
  await page.addInitScript(() =>
    window.localStorage.setItem(
      "cookie-consent",
      JSON.stringify({ version: 1, analytics: false, decidedAt: new Date().toISOString() }),
    ),
  );
});

async function fillContact(page: Page, email: string) {
  await page.getByLabel("Full name").fill("Test Visitor");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Phone number").fill("+352 621 000 000");
  // Service and commune may already be preselected from the URL.
  const service = page.getByRole("combobox", { name: /^Service/ });
  if (!(await service.inputValue())) await service.selectOption("unsure");
  await page.getByLabel(/^Type of property/).selectOption("apartment");
  await page.getByLabel("Postcode").fill("8010");
  const location = page.getByLabel("Town or commune");
  if (!(await location.inputValue())) await location.fill("Strassen");
  await page.getByLabel("Your message").fill("Weekly cleaning for a three-bedroom apartment.");
  await page.getByLabel(/I have read the privacy policy/).check();
}

test.describe("contact form", () => {
  test("shows accessible errors when required fields are missing", async ({ page }) => {
    await page.goto("/en/contact");
    await page.getByRole("button", { name: "Send my request" }).click();
    const summary = page.getByRole("main").getByRole("alert");
    await expect(summary).toBeFocused();
    await expect(summary).toContainText("Full name: This field is required.");
    await expect(summary).toContainText("Please accept the privacy policy");
    // Every field is required except the company.
    for (const field of ["Phone number", "Service", "Type of property", "Postcode"]) {
      await expect(summary).toContainText(`${field}: This field is required.`);
    }
    await expect(summary).not.toContainText("Company");
    await expect(page.getByLabel("Full name")).toHaveAttribute("aria-invalid", "true");
  });

  test("keeps entered values after a validation error", async ({ page }) => {
    await page.goto("/en/contact");
    await page.getByLabel("Full name").fill("Kept Name");
    await page.getByLabel("Email address").fill("not-an-email");
    await page.getByRole("button", { name: "Send my request" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Enter a valid email address",
    );
    await expect(page.getByLabel("Full name")).toHaveValue("Kept Name");
  });

  test("stores the lead and sends both emails", async ({ page }) => {
    const email = uniqueEmail("lead");
    await page.goto("/en/contact?service=office-cleaning&area=strassen");
    await expect(page.getByRole("combobox", { name: /^Service/ })).toHaveValue("office-cleaning");
    await expect(page.getByLabel("Town or commune")).toHaveValue("Strassen");
    await expect(page.getByLabel("Country")).toHaveValue("LU");
    await fillContact(page, email);
    await page.getByRole("button", { name: "Send my request" }).click();
    await expect(page.getByRole("main").getByRole("status")).toContainText(
      "your request is on its way",
    );

    const sql = testDb();
    const [lead] = await sql`select * from leads where email = ${email}`;
    expect(lead).toMatchObject({
      name: "Test Visitor",
      service_id: "office-cleaning",
      location: "Strassen",
      country: "LU",
      postal_code: "L-8010",
      property_type: "apartment",
      locale: "en",
      status: "new",
    });
    expect(lead!.consent_version).toBeTruthy();

    // Emails are sent after the response.
    await expect
      .poll(async () => {
        const rows = await sql`select template, status from email_log
          where related->>'leadId' = ${lead!.id} order by template`;
        return rows.map((r) => `${r.template}:${r.status}`);
      })
      .toEqual(["lead-confirmation:sent", "lead-notification:sent"]);
  });

  test('"other" property type asks for a description', async ({ page }) => {
    const email = uniqueEmail("other");
    await page.goto("/en/contact");
    await fillContact(page, email);
    const description = page.getByLabel("Please specify the type of property");
    await expect(description).toHaveCount(0);
    await page.getByLabel(/^Type of property/).selectOption("other");
    await expect(description).toBeVisible();
    await page.getByRole("button", { name: "Send my request" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Please specify the type of property: This field is required.",
    );
    // Still open after the failed attempt, with the choice kept.
    await expect(page.getByLabel(/^Type of property/)).toHaveValue("other");
    await page.getByLabel("Please specify the type of property").fill("Boathouse");
    await page.getByLabel(/I have read the privacy policy/).check();
    await page.getByRole("button", { name: "Send my request" }).click();
    await expect(page.getByRole("main").getByRole("status")).toBeVisible();
    const [lead] = await testDb()`select property_type, property_type_other from leads
      where email = ${email}`;
    expect(lead).toEqual({ property_type: "other", property_type_other: "Boathouse" });
  });

  test("checks the postcode against the country", async ({ page }) => {
    await page.goto("/en/contact");
    await fillContact(page, uniqueEmail("postcode"));
    await page.getByLabel("Country").selectOption("FR");
    await page.getByRole("button", { name: "Send my request" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Postcode: Enter a valid postcode for the selected country.",
    );
    await expect(page.getByLabel("Country")).toHaveValue("FR");
  });

  test("silently discards submissions that fill the honeypot", async ({ page }) => {
    const email = uniqueEmail("bot");
    await page.goto("/en/contact");
    await fillContact(page, email);
    await page.locator('input[name="website"]').evaluate((el: HTMLInputElement) => {
      el.value = "https://spam.example";
    });
    await page.getByRole("button", { name: "Send my request" }).click();
    await expect(page.getByRole("main").getByRole("status")).toContainText(
      "your request is on its way",
    );
    const rows = await testDb()`select id from leads where email = ${email}`;
    expect(rows).toHaveLength(0);
  });

  test("rate-limits repeated submissions", async ({ page, isMobile }) => {
    test.skip(!!isMobile, "server behaviour, tested once");
    for (let i = 0; i < 6; i++) {
      await page.goto("/en/contact");
      await fillContact(page, uniqueEmail("limit"));
      await page.getByRole("button", { name: "Send my request" }).click();
      if (i < 5) await expect(page.getByRole("main").getByRole("status")).toBeVisible();
    }
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Too many attempts");
  });
});

test.describe("careers form", () => {
  async function fillApplication(page: Page, email: string) {
    await page.getByLabel("Full name").fill("Test Candidate");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Phone number").fill("+352 621 111 111");
    await page.getByLabel("French").check();
    await page.getByLabel("Portuguese").check();
    await page.getByLabel("Availability").selectOption("part-time");
    await page.getByLabel(/I have read the privacy policy/).check();
  }

  test("stores the application with its CV", async ({ page }) => {
    const email = uniqueEmail("applicant");
    await page.goto("/en/careers");
    await fillApplication(page, email);
    await page.getByLabel("CV").setInputFiles({
      name: "cv.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n% test CV\n"),
    });
    await page.getByRole("button", { name: "Send my application" }).click();
    await expect(page.getByRole("main").getByRole("status")).toContainText(
      "Thank you for your application",
    );

    const [row] = await testDb()`select a.languages, a.availability, f.filename, f.content_type
      from job_applications a left join files f on f.id = a.cv_file_id where a.email = ${email}`;
    expect(row).toMatchObject({
      languages: ["fr", "pt"],
      availability: "part-time",
      filename: "cv.pdf",
      content_type: "application/pdf",
    });
  });

  test("rejects files that are not PDF or Word documents", async ({ page }) => {
    await page.goto("/en/careers");
    await fillApplication(page, uniqueEmail("badfile"));
    await page.getByLabel("CV").setInputFiles({
      name: "cv.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("MZ not really a pdf"),
    });
    await page.getByRole("button", { name: "Send my application" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Upload a PDF or Word document.",
    );
  });
});

test.describe("feedback form", () => {
  async function fillFeedback(page: Page, email: string) {
    await page.getByLabel("Full name").fill("Test Client");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Very good").check();
    await page.getByLabel("Your feedback").fill("Punctual team and a spotless result, thank you.");
    await page.getByLabel(/I have read the privacy policy/).check();
  }

  test("is linked from the how it works page", async ({ page }) => {
    await page.goto("/fr/notre-methode");
    await page.getByRole("main").getByRole("link", { name: "Votre avis" }).click();
    await expect(page).toHaveURL(/\/fr\/votre-avis$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Donnez-nous votre avis" }),
    ).toBeVisible();
  });

  test("shows accessible errors when required fields are missing", async ({ page }) => {
    await page.goto("/en/feedback");
    await page.getByRole("button", { name: "Send my feedback" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    await expect(page.getByLabel("Your feedback")).toHaveAttribute("aria-invalid", "true");
  });

  test("stores the feedback and sends both emails", async ({ page }) => {
    const email = uniqueEmail("feedback");
    await page.goto("/en/feedback");
    await fillFeedback(page, email);
    await page.getByRole("button", { name: "Send my feedback" }).click();
    await expect(page.getByRole("main").getByRole("status")).toContainText(
      "Thank you for your feedback",
    );

    const sql = testDb();
    const [row] = await sql`select * from feedback where email = ${email}`;
    expect(row).toMatchObject({ name: "Test Client", rating: 4, locale: "en", status: "new" });
    expect(row!.consent_version).toBeTruthy();

    await expect
      .poll(async () => {
        const rows = await sql`select template, status from email_log
          where related->>'feedbackId' = ${row!.id} order by template`;
        return rows.map((r) => `${r.template}:${r.status}`);
      })
      .toEqual(["feedback-confirmation:sent", "feedback-notification:sent"]);
  });

  test("silently discards submissions that fill the honeypot", async ({ page }) => {
    const email = uniqueEmail("feedback-bot");
    await page.goto("/en/feedback");
    await fillFeedback(page, email);
    await page.locator('input[name="website"]').evaluate((el: HTMLInputElement) => {
      el.value = "https://spam.example";
    });
    await page.getByRole("button", { name: "Send my feedback" }).click();
    await expect(page.getByRole("main").getByRole("status")).toBeVisible();
    const rows = await testDb()`select id from feedback where email = ${email}`;
    expect(rows).toHaveLength(0);
  });
});
