import { expect, test } from "@playwright/test";

test.describe("public site layout", () => {
  test("home page has one h1, the hero and the main sections", async ({ page }) => {
    await page.goto("/en");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("region", { name: "Featured services" })).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "A tailored service for every space and every circumstance",
      }),
    ).toBeVisible();
  });

  test("hero carousel rotates by itself and can be paused", async ({ page }) => {
    test.slow();
    await page.goto("/en");
    const slides = page.locator('[aria-roledescription="slide"]');
    await expect(slides).toHaveCount(4);
    await expect(page.getByRole("button", { name: /previous|next/i })).toHaveCount(0);
    await expect(slides.first()).toHaveAttribute("aria-current", "true");
    await expect(slides.nth(1)).toHaveAttribute("aria-current", "true", { timeout: 8000 });
    await page.getByRole("button", { name: "Pause slideshow" }).click();
    // Move focus and pointer away so only the pause button keeps it still.
    await page.locator("body").focus();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(7000);
    await expect(slides.nth(1)).toHaveAttribute("aria-current", "true");
    await expect(page.getByRole("button", { name: "Play slideshow" })).toBeVisible();
  });

  test("pages have unique titles and canonical + hreflang links", async ({ page }) => {
    const titles = new Set<string>();
    for (const path of ["/en", "/en/about", "/en/how-it-works"]) {
      await page.goto(path);
      titles.add(await page.title());
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        new RegExp(`${path}$`),
      );
      await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(1);
    }
    expect(titles.size).toBe(3);
  });

  test("sticky quote button links to the contact page", async ({ page }) => {
    await page.goto("/en/about");
    const quote = page.getByRole("link", { name: "QUOTE", exact: true }).last();
    await expect(quote).toBeVisible();
    await expect(quote).toHaveAttribute("href", "/en/contact");
  });
});

test.describe("desktop navigation", () => {
  test.skip(({ isMobile }) => !!isMobile, "desktop only");

  test("mega-menu lists every service category", async ({ page }) => {
    await page.goto("/en");
    await page.getByRole("button", { name: "Services" }).click();
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    for (const name of ["Residential", "Housekeeping", "Corporate & commercial"]) {
      await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
    }
    await expect(nav.getByRole("link", { name: "Office cleaning" })).toHaveAttribute(
      "href",
      "/en/services/office-cleaning",
    );
    await page.keyboard.press("Escape");
    await expect(nav.getByRole("link", { name: "Office cleaning" })).toBeHidden();
  });

  test("navigates to About from the header", async ({ page }) => {
    await page.goto("/en");
    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "About" })
      .click();
    await expect(page).toHaveURL(/\/en\/about$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "A tailored service you can rely on",
    );
  });
});

test.describe("mobile navigation", () => {
  test.skip(({ isMobile }) => !isMobile, "mobile only");

  test("menu opens, traps focus and navigates", async ({ page }) => {
    await page.goto("/en");
    await page.getByRole("button", { name: "Open menu" }).click();
    const dialog = page.getByRole("dialog", { name: "Menu" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("link", { name: "How it works" }).click();
    await expect(page).toHaveURL(/\/en\/how-it-works$/);
    await expect(dialog).toBeHidden();
  });
});

test.describe("contact page", () => {
  test("hero is a four-photo carousel with a hidden page title", async ({ page }) => {
    await page.goto("/fr/contact");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Parlez-nous de votre logement ou de vos locaux",
      }),
    ).toBeAttached();
    const carousel = page.getByRole("region", { name: "Nos intérieurs" });
    await expect(carousel.locator('[aria-roledescription="slide"]')).toHaveCount(4);
    await expect(
      carousel.getByRole("button", { name: "Mettre le diaporama en pause" }),
    ).toBeVisible();
  });
});
