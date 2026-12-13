import { test, expect, type Page } from "@playwright/test";
async function open(page: Page) {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".timecode")).toContainText("3.50");
}
async function scrub(page: Page, fraction: number) {
  const box = await page.locator(".transport-slider").boundingBox();
  await page.mouse.click(
    box!.x + box!.width * fraction,
    box!.y + box!.height / 2,
  );
}
async function paintedPixels(page: Page) {
  return page.locator("canvas").evaluate((canvas) => {
    const c = canvas as HTMLCanvasElement,
      data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let count = 0;
    for (let i = 0; i < data.length; i += 4)
      if (
        data[i + 3] > 100 &&
        (data[i] < 180 || data[i + 1] < 180 || data[i + 2] < 180)
      )
        count++;
    return count;
  });
}
test("renders native Motion Canvas and plays, scrubs and loops from floating controls", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page);
  await expect.poll(() => paintedPixels(page)).toBeGreaterThan(1000);
  const viewport = await page
    .locator("[data-testid=infinite-canvas]")
    .boundingBox();
  expect(viewport!.width).toBe(1440);
  expect(viewport!.height).toBe(1000);
  await page
    .getByRole("button", { name: "Back to start", exact: true })
    .click();
  await expect(page.locator(".timecode")).toContainText("0.00");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => page.locator(".timecode").textContent())
    .not.toContain("0.00");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await scrub(page, 0.5);
  await expect(page.locator(".timecode")).toContainText("3.00");
  await page.getByRole("button", { name: "Toggle loop" }).click();
  await scrub(page, 0.95);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect
    .poll(async () =>
      parseFloat((await page.locator(".timecode").textContent())!),
    )
    .toBeLessThan(2);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Expand timeline" }).click();
  await expect(page.locator(".tracks")).toBeVisible();
  await page.getByRole("button", { name: "Collapse timeline" }).click();
  await expect(page.locator(".tracks")).toBeHidden();
  await expect(page.locator(".render-error")).toHaveCount(0);
  expect(errors).toEqual([]);
});
test("expands icon tools and edits, duplicates, hides, undoes and persists objects", async ({
  page,
}) => {
  await open(page);
  await expect(
    page.getByRole("button", { name: "Add code", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Expand tools" }).click();
  await expect(page.locator(".tool-dock")).toHaveClass(/expanded/);
  await page.getByRole("button", { name: "Add code", exact: true }).click();
  await expect(page.locator("[data-object-id]")).toHaveCount(4);
  await expect(
    page.getByLabel("Object properties", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Code · JavaScript", { exact: true })
    .fill("const answer = 42;");
  await page.getByLabel("Name", { exact: true }).fill("My code");
  await page.getByRole("combobox", { name: "Entrance" }).click();
  await page.getByRole("option", { name: "Type in" }).click();
  await page
    .getByRole("button", { name: "Duplicate object", exact: true })
    .click();
  await expect(page.locator("[data-object-id]")).toHaveCount(5);
  await page
    .getByRole("button", { name: "Delete object", exact: true })
    .click();
  await expect(page.locator("[data-object-id]")).toHaveCount(4);
  await page.getByRole("button", { name: "Undo (⌘Z)", exact: true }).click();
  await expect(page.locator("[data-object-id]")).toHaveCount(5);
  await page.keyboard.press("Control+Shift+Z");
  await expect(page.locator("[data-object-id]")).toHaveCount(4);
  await page.keyboard.press("Control+z");
  await expect(page.locator("[data-object-id]")).toHaveCount(5);
  await page.getByRole("button", { name: "Objects", exact: true }).click();
  await expect(page.locator(".object-row")).toHaveCount(5);
  await page
    .locator(".object-row")
    .first()
    .getByRole("button", { name: "Hide object" })
    .click();
  await expect(page.locator("[data-object-id]")).toHaveCount(4);
  await page
    .locator(".object-row")
    .first()
    .getByRole("button", { name: "Show object" })
    .click();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-object-id]")).toHaveCount(5);
  await page.getByRole("button", { name: "Objects", exact: true }).click();
  await expect(
    page.locator(".object-row").filter({ hasText: "My code copy" }),
  ).toHaveCount(1);
});
test("pans an infinite world, adds beyond the previous slide bounds, zooms and fits", async ({
  page,
}) => {
  await open(page);
  const canvas = page.getByTestId("infinite-canvas");
  await page.mouse.move(1100, 800);
  await page.mouse.wheel(2500, 1400);
  await expect(canvas).toHaveAttribute("data-camera-x", "-2500");
  await expect(canvas).toHaveAttribute("data-camera-y", "-1415");
  await page.getByRole("button", { name: "Add code", exact: true }).click();
  await expect(page.getByLabel("X position", { exact: true })).toHaveValue(
    "2941",
  );
  await expect(page.getByLabel("Y position", { exact: true })).toHaveValue(
    "1665",
  );
  await expect.poll(() => paintedPixels(page)).toBeGreaterThan(500);
  await page.getByLabel("X position", { exact: true }).fill("4000");
  await expect(page.getByLabel("X position", { exact: true })).toHaveValue(
    "4000",
  );
  await page
    .getByRole("button", { name: "Fit all objects (F)", exact: true })
    .click();
  await expect
    .poll(async () => +(await canvas.getAttribute("data-zoom"))!)
    .toBeLessThan(0.5);
  const before = +(await canvas.getAttribute("data-zoom"))!;
  await page.mouse.move(700, 500);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -35);
  await page.keyboard.up("Control");
  await expect
    .poll(async () => +(await canvas.getAttribute("data-zoom"))!)
    .toBeGreaterThan(before);
  await page.getByRole("button", { name: "Deselect", exact: true }).click();
  await page.getByRole("button", { name: "Pan canvas", exact: true }).click();
  const x = +(await canvas.getAttribute("data-camera-x"))!;
  await page.mouse.move(800, 780);
  await page.mouse.down();
  await page.mouse.move(940, 810, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(async () => +(await canvas.getAttribute("data-camera-x"))!)
    .toBeCloseTo(x + 140, 1);
});
test("drags curve handles and round-trips project files with icon exports", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Objects", exact: true }).click();
  await page
    .locator(".object-select")
    .filter({ hasText: "Bézier curve" })
    .click();
  await page.keyboard.press("Escape");
  const handle = page.locator(".handles circle").nth(1);
  const before = await handle.getAttribute("cx"),
    box = await handle.boundingBox();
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
  const download = await downloaded,
    path = await download.path();
  expect(path).toBeTruthy();
  expect(
    await page
      .getByRole("button", { name: "Export project", exact: true })
      .innerText(),
  ).toBe("");
  const pngPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PNG", exact: true }).click();
  expect((await pngPromise).suggestedFilename()).toBe("animill-canvas.png");
  await page.getByRole("button", { name: "Project options" }).click();
  await page.getByRole("menuitem", { name: "New blank project" }).click();
  await expect(page.locator("[data-object-id]")).toHaveCount(0);
  await expect(page.getByText("A little space for a big idea.")).toBeVisible();
  await page.locator("input[type=file]").setInputFiles(path!);
  await expect(page.locator("[data-object-id]")).toHaveCount(3);
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue(
    "A little curve of inspiration",
  );
  await page.locator("input[type=file]").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":1}'),
  });
  await expect(
    page.getByText("Choose a valid Animill project file."),
  ).toBeVisible();
  await expect(page.locator("[data-object-id]")).toHaveCount(3);
});
test("keeps floating controls usable on a narrow screen and keyboard-focuses shadcn dialogs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page
    .getByRole("button", { name: "Add Bézier curve", exact: true })
    .click();
  await expect(
    page.getByLabel("Object properties", { exact: true }),
  ).toBeVisible();
  const panel = await page.locator(".inspector").boundingBox();
  expect(panel!.x).toBeGreaterThanOrEqual(0);
  expect(panel!.x + panel!.width).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Deselect", exact: true }).click();
  await page
    .getByRole("button", { name: "Help and shortcuts", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page
    .getByRole("button", { name: "Canvas settings", exact: true })
    .click();
  const grid = page.getByRole("switch", { name: "Dot grid" });
  await expect(grid).toBeChecked();
  await grid.click();
  await expect(grid).not.toBeChecked();
});
