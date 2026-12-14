import { test, expect, type Page } from "@playwright/test";
import { newItem, type Document } from "../src/model";
async function open(page: Page) {
  await page.goto("/");
  const doc: Document = {
    version: 3,
    name: "Vertex editing",
    duration: 6,
    background: "#ffffff",
    items: [{ ...newItem("shape"), animations: [], radius: 0 }],
  };
  await page.locator("input[type=file]").setInputFiles({
    name: "shape.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(doc)),
  });
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue(
    doc.name,
  );
  await expect(
    page.getByRole("button", { name: "Export PNG", exact: true }),
  ).toBeEnabled();
  await page.locator(".object-hit").click();
}
async function center(page: Page, index: number) {
  const b = await page
    .getByLabel(`Shape vertex ${index}`, { exact: true })
    .boundingBox();
  return { x: b!.x + b!.width / 2, y: b!.y + b!.height / 2 };
}
async function ink(page: Page) {
  return page.locator("canvas").evaluate((canvas) => {
    const c = canvas as HTMLCanvasElement,
      d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let count = 0;
    for (let i = 0; i < d.length; i += 4)
      if (d[i + 3] > 100 && d[i] < 100) count++;
    return count;
  });
}
test("creates presets from the top icon submenu and uses icons to choose animation types", async ({
  page,
}) => {
  await page.goto("/");
  const count = await page.locator("[data-object-id]").count();
  await page.getByRole("button", { name: "Add shape", exact: true }).click();
  await expect(page.locator("[data-object-id]")).toHaveCount(count);
  for (const shape of [
    "rectangle",
    "triangle",
    "circle",
    "diamond",
    "hexagon",
    "star",
  ])
    await expect(
      page.getByRole("button", { name: `Create ${shape}`, exact: true }),
    ).toBeVisible();
  await page
    .getByRole("button", { name: "Create triangle", exact: true })
    .click();
  await expect(page.locator("[data-object-id]")).toHaveCount(count + 1);
  await expect(page.locator(".shape-vertex")).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: "Choose triangle", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Animation 1 type", exact: true })
    .click();
  await page.getByRole("button", { name: "Self-build", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Animation 1 type", exact: true }),
  ).toContainText("Self-build");
  await page
    .getByRole("button", { name: "Add animation", exact: true })
    .click();
  await page.getByRole("button", { name: "Pulse", exact: true }).click();
  await expect(page.locator(".animation-card")).toHaveCount(2);
});
test("reshapes vertices live, inserts a faded edge point, and preserves edits through undo and reload", async ({
  page,
}) => {
  await open(page);
  await expect(page.locator(".shape-vertex")).toHaveCount(4);
  const originalInk = await ink(page),
    p = await center(page, 1);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x - 45, p.y + 45, { steps: 6 });
  await expect.poll(() => ink(page)).not.toBe(originalInk);
  await page.mouse.up();
  const a = await center(page, 1),
    b = await center(page, 2);
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2);
  const insert = page.getByLabel("Add vertex", { exact: true });
  await expect(insert).toBeVisible();
  const opacity = await insert.evaluate((e) => getComputedStyle(e).opacity);
  expect(+opacity).toBeLessThan(1);
  await insert.click();
  await expect(page.locator(".shape-vertex")).toHaveCount(5);
  await expect(page.getByLabel("Saved locally", { exact: true })).toBeVisible();
  const inserted = await center(page, 2),
    beforeInsertedMove = await ink(page);
  await page.mouse.move(inserted.x, inserted.y);
  await page.mouse.down();
  await page.mouse.move(inserted.x, inserted.y - 35, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => ink(page)).not.toBe(beforeInsertedMove);
  await page.getByRole("button", { name: "Undo (⌘Z)", exact: true }).click();
  await expect(page.locator(".shape-vertex")).toHaveCount(5);
  await page.getByRole("button", { name: "Undo (⌘Z)", exact: true }).click();
  await expect(page.locator(".shape-vertex")).toHaveCount(4);
  await page.getByRole("button", { name: "Redo (⌘⇧Z)", exact: true }).click();
  await expect(page.locator(".shape-vertex")).toHaveCount(5);
  await expect(page.getByLabel("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Export PNG", exact: true }),
  ).toBeEnabled();
  await page.locator(".object-hit").click();
  await expect(page.locator(".shape-vertex")).toHaveCount(5);
  await page
    .getByRole("button", { name: "Reset vertices", exact: true })
    .click();
  await expect(page.locator(".shape-vertex")).toHaveCount(4);
  await expect(page.locator(".render-error")).toHaveCount(0);
});
test("keeps sliders and editable numbers synchronized for radius and stroke", async ({
  page,
}) => {
  await open(page);
  const radius = page.getByRole("slider", {
    name: "Corner radius slider",
    exact: true,
  });
  await radius.focus();
  await radius.press("Home");
  await radius.press("ArrowRight");
  await expect(
    page.getByRole("spinbutton", { name: "Corner radius", exact: true }),
  ).toHaveValue("1");
  await page
    .getByRole("spinbutton", { name: "Corner radius", exact: true })
    .fill("24");
  await expect(radius).toHaveAttribute("aria-valuenow", "24");
  const stroke = page.getByRole("slider", {
    name: "Stroke width slider",
    exact: true,
  });
  await page
    .getByRole("spinbutton", { name: "Stroke width", exact: true })
    .fill("5.5");
  await expect(stroke).toHaveAttribute("aria-valuenow", "5.5");
  await stroke.focus();
  await stroke.press("ArrowRight");
  await expect(
    page.getByRole("spinbutton", { name: "Stroke width", exact: true }),
  ).toHaveValue("6");
});

test("adds a vertex to short circle edges while zoomed out", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Add shape", exact: true }).click();
  await page
    .getByRole("button", { name: "Create circle", exact: true })
    .click();
  await expect(page.locator(".shape-vertex")).toHaveCount(32);
  await page.getByRole("button", { name: "Zoom out", exact: true }).click();
  await page.getByRole("button", { name: "Zoom out", exact: true }).click();
  const a = await center(page, 1),
    b = await center(page, 2);
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2);
  await expect(page.getByLabel("Add vertex", { exact: true })).toBeVisible();
  await page.getByLabel("Add vertex", { exact: true }).click();
  await expect(page.locator(".shape-vertex")).toHaveCount(33);
  await expect(
    page.getByRole("slider", { name: "Corner radius slider", exact: true }),
  ).toBeVisible();
});

test("creates editable lines and arrows from the shape menu and preserves open endpoints", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Project options" }).click();
  await page.getByRole("menuitem", { name: "New blank project" }).click();
  await page.getByRole("button", { name: "Add shape", exact: true }).click();
  await page.getByRole("button", { name: "Create line", exact: true }).click();
  await expect(page.locator(".shape-vertex")).toHaveCount(2);
  await expect(page.locator(".shape-edge-hit")).toHaveCount(1);
  await expect(page.getByLabel("Fill", { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Export PNG", exact: true }),
  ).toBeEnabled();
  const linePixels = await ink(page);
  await page.getByRole("button", { name: "Add shape", exact: true }).click();
  await page.getByRole("button", { name: "Create arrow", exact: true }).click();
  await expect(page.locator(".shape-vertex")).toHaveCount(2);
  await expect(page.locator(".shape-edge-hit")).toHaveCount(1);
  await expect.poll(() => ink(page)).toBeGreaterThan(linePixels);
  const endpoint = await center(page, 2);
  await page.mouse.move(endpoint.x, endpoint.y);
  await page.mouse.down();
  await page.mouse.move(endpoint.x + 30, endpoint.y - 55, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByLabel("Saved locally", { exact: true })).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("animill-project")!),
  );
  expect(saved.items[1].shape).toBe("arrow");
  expect(saved.items[1].vertices).toHaveLength(2);
  expect(saved.items[1].vertices[1][1]).toBeLessThan(0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Export PNG", exact: true }),
  ).toBeEnabled();
  await expect(page.locator("[data-object-id]")).toHaveCount(2);
  await expect(page.locator(".render-error")).toHaveCount(0);
});
test("creates a Bézier curve from the shape menu with its four original curve handles", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add shape", exact: true }).click();
  await page
    .getByRole("button", { name: "Create Bézier curve", exact: true })
    .click();
  await expect(page.locator(".handles circle")).toHaveCount(4);
  await expect(
    page.getByLabel("Object properties", { exact: true }),
  ).toContainText("Bézier curve");
  const before = await page
      .locator(".handles circle")
      .nth(1)
      .getAttribute("cy"),
    b = await page.locator(".handles circle").nth(1).boundingBox();
  await page.mouse.move(b!.x + b!.width / 2, b!.y + b!.height / 2);
  await page.mouse.down();
  await page.mouse.move(b!.x + b!.width / 2 + 20, b!.y + b!.height / 2 + 25, {
    steps: 5,
  });
  await page.mouse.up();
  await expect(page.locator(".handles circle").nth(1)).not.toHaveAttribute(
    "cy",
    before!,
  );
  await expect(page.locator(".render-error")).toHaveCount(0);
});
