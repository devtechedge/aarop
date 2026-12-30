import { expect, test } from "@playwright/test";

test.describe("AAROP live demo", () => {
  test("renders the hero, loop chrome, agents, and architecture", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByTestId("hero-title")).toHaveText("AAROP");
    await expect(page.getByRole("heading", { name: "1 · Live Agentic Loop" })).toBeVisible();
    await expect(page.getByTestId("objective-input")).toBeVisible();
    await expect(page.getByTestId("run-agent")).toBeVisible();
    await expect(page.getByTestId("agents-grid")).toBeVisible();
    await expect(page.getByTestId("architecture")).toBeVisible();
    await expect(page.getByText("This demo runs the full agentic-loop")).toBeVisible();
  });

  test("compute scenario runs the loop and commits a verified result", async ({ page }) => {
    await page.goto("/");

    await page.getByTestId("scenario-compute").click();

    await expect(page.getByTestId("loop-result")).toContainText("60", { timeout: 20_000 });
    await expect(page.getByTestId("loop-result")).toContainText("VERIFIED");
    await expect(page.getByTestId("execution-trace")).toContainText("loop_complete");
  });

  test("research scenario advances through all tasks and synthesizes a result", async ({ page }) => {
    await page.goto("/");

    await page.getByTestId("scenario-research").click();

    const result = page.getByTestId("loop-result");
    await expect(result).toContainText("VERIFIED", { timeout: 30_000 });
    await expect(result).toContainText("Perceive");
    await expect(result).toContainText("Retrieval-Augmented");
    await expect(page.getByTestId("execution-trace")).toContainText("synthesize");
  });

  test("budget scenario escalates instead of looping forever", async ({ page }) => {
    await page.goto("/");

    await page.getByTestId("scenario-budget").click();

    await expect(page.getByTestId("loop-result")).toContainText("ESCALATED", { timeout: 20_000 });
    await expect(page.getByTestId("execution-trace")).toContainText("escalat", { timeout: 5_000 });
  });

  test("theme toggle switches data-theme and persists across reload", async ({ page }) => {
    await page.goto("/");

    const html = page.locator("html");
    const before = await html.getAttribute("data-theme");
    expect(before).toMatch(/^(dark|light)$/);

    await page.getByTestId("theme-toggle").click();

    const after = await html.getAttribute("data-theme");
    expect(after).toMatch(/^(dark|light)$/);
    expect(after).not.toBe(before);

    await page.reload();
    await expect(html).toHaveAttribute("data-theme", after!);
  });

  test("390px viewport keeps the header and controls inside the page", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await expect(page.getByTestId("theme-toggle")).toBeVisible();
    await expect(page.getByTestId("run-agent")).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
