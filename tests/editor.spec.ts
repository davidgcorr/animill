import { test, expect } from "@playwright/test";
test("renders native Motion Canvas nodes and plays and scrubs the scene", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".timecode")).toContainText("3.50");
  await expect
    .poll(() =>
      page.locator("canvas").evaluate((canvas) => {
        const c = canvas as HTMLCanvasElement;
        const data = c
          .getContext("2d")!
          .getImageData(0, 0, c.width, c.height).data;
        let colored = 0;
        for (let i = 0; i < data.length; i += 4)
          if (data[i] < 180 || data[i + 1] < 180 || data[i + 2] < 180)
            colored++;
        return colored;
      }),
    )
    .toBeGreaterThan(1000);
  await page.getByTitle("Back to start").click();
  await expect(page.locator(".timecode")).toContainText("0.00");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => page.locator(".timecode").textContent())
    .not.toContain("0.00");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("slider", { name: "Timeline playhead" }).fill("90");
  await expect(page.locator(".timecode")).toContainText("3.00");
  await page.getByTitle("Toggle loop").click();
  await page.getByRole("slider", { name: "Timeline playhead" }).fill("170");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect
    .poll(async () =>
      parseFloat((await page.locator(".timecode").textContent())!),
    )
    .toBeLessThan(2);
  await expect(page.locator(".render-error")).toHaveCount(0);
  expect(errors).toEqual([]);
});
test("creates, edits, hides, duplicates, deletes, undoes and persists objects", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Code Make your code tell a story" })
    .click();
  await expect(page.locator(".layer")).toHaveCount(4);
  const content = page.getByLabel("Code · JavaScript");
  await content.fill("const answer = 42;");
  await page.getByLabel("Name", { exact: true }).fill("My code");
  await page.getByLabel("Entrance").selectOption("draw");
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator(".render-error")).toHaveCount(0);
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await expect(page.locator(".layer")).toHaveCount(5);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator(".layer")).toHaveCount(4);
  await page.getByTitle("Undo (⌘Z)", { exact: true }).click();
  await expect(page.locator(".layer")).toHaveCount(5);
  await page.keyboard.press("Control+Shift+Z");
  await expect(page.locator(".layer")).toHaveCount(4);
  await page.keyboard.press("Control+z");
  await expect(page.locator(".layer")).toHaveCount(5);
  await page.locator(".layer").first().getByTitle("Hide object").click();
  await expect(
    page.locator(".layer").first().getByTitle("Show object"),
  ).toBeVisible();
  await expect(page.locator(".save-state")).toContainText("Saved locally");
  await page.reload();
  await expect(page.locator(".layer")).toHaveCount(5);
  await expect(page.getByText("My code copy", { exact: true })).toHaveCount(2);
});
test("edits Bézier control points and imports and exports project files", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator(".layer-select")
    .filter({ hasText: "Bézier curve" })
    .click();
  const handle = page.locator(".handles circle").nth(1);
  const before = await handle.getAttribute("cx");
  const box = await handle.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box!.x + box!.width / 2 + 30,
    box!.y + box!.height / 2 + 20,
    { steps: 5 },
  );
  await page.mouse.up();
  await expect(handle).not.toHaveAttribute("cx", before!);
  const downloaded = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export project", exact: true })
    .click();
  const download = await downloaded;
  const path = await download.path();
  expect(path).toBeTruthy();
  await page.getByTitle("Project options").click();
  await page.getByRole("button", { name: "New blank project" }).click();
  await expect(page.locator(".layer")).toHaveCount(0);
  await page.locator("input[type=file]").setInputFiles(path!);
  await expect(page.locator(".layer")).toHaveCount(3);
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue(
    "A little curve of inspiration",
  );
  await page.locator("input[type=file]").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":1}'),
  });
  await expect(page.getByRole("status")).toContainText("valid Animill project");
  await expect(page.locator(".layer")).toHaveCount(3);
});
