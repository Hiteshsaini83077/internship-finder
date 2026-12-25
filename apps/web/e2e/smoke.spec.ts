import { expect, test } from "@playwright/test";

test.describe("Internship Finder E2E Smoke Suite", () => {
  test("loads feed, filters by domain, opens drawer, and bookmarks to /tracker", async ({
    page,
  }) => {
    // 1. Homepage loads seeded internships
    await page.goto("/");
    const cards = page.locator("article");
    await expect(cards.first()).toBeVisible();
    const initialCount = await cards.count();
    expect(initialCount).toBeGreaterThanOrEqual(5);

    // 2. Clicking a domain filter chip updates the list
    await page.getByRole("button", { name: "AI/ML", exact: true }).click();
    await expect(page.getByText(/in AI\/ML/i)).toBeVisible();
    await expect(cards.first()).toBeVisible();
    const filteredCount = await cards.count();
    expect(filteredCount).toBeGreaterThanOrEqual(1);
    expect(filteredCount).toBeLessThan(initialCount);

    // Capture the first filtered internship title for tracker verification
    const targetTitle = (
      await cards.first().locator("h3").textContent()
    )?.trim();
    expect(targetTitle).toBeTruthy();

    // 3. Opening InternshipDrawer displays the Apply link and resume checklist
    await cards
      .first()
      .getByRole("button", { name: /View Details/i })
      .click();

    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText("Resume Checklist")).toBeVisible();
    const applyLink = drawer.getByRole("link", { name: /Apply on/i });
    await expect(applyLink).toBeVisible();
    await expect(applyLink).toHaveAttribute("target", "_blank");
    await expect(applyLink).toHaveAttribute("rel", /noopener/);

    // Close drawer before bookmarking via card icon
    await drawer.getByRole("button", { name: "Close drawer" }).click();
    await expect(drawer).toBeHidden();

    // 4. Bookmarking adds the item to /tracker
    const firstCard = cards.first();
    const saveButton = firstCard.getByRole("button", {
      name: /Save internship|Remove from saved/i,
    });
    const labelBefore = (await saveButton.getAttribute("aria-label")) || "";
    const wasAlreadySaved = labelBefore.toLowerCase().includes("remove");
    if (!wasAlreadySaved) {
      await saveButton.click();
      await expect(
        firstCard.getByRole("button", { name: "Remove from saved" })
      ).toBeVisible();
    }

    await page.goto("/tracker");
    await expect(page.getByText("Application Tracker")).toBeVisible();
    await expect(page.getByText(targetTitle as string)).toBeVisible();

    // Clean up bookmark if this test created it so smoke tests remain idempotent
    if (!wasAlreadySaved) {
      await page.goto("/");
      await page.getByRole("button", { name: "AI/ML", exact: true }).click();
      await expect(cards.first()).toBeVisible();
      await page
        .locator("article")
        .filter({ hasText: targetTitle as string })
        .first()
        .getByRole("button", { name: "Remove from saved" })
        .click();
    }
  });
});
