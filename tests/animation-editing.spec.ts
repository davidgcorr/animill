import { test, expect, type Page } from "@playwright/test";
import {
  newItem,
  newAnimation,
  type Document,
  type Item,
  type Kind,
} from "../src/model";
// Exercise migration of existing v2 project files throughout the editing tests.
type ProjectFixture = Omit<Document, "version"> & { version: 2 };
function fixture(
  kind: Kind = "code",
  patch: Partial<Item> = {},
): ProjectFixture {
  return {
    version: 2,
    name: "Animation test",
    duration: 6,
    background: "#ffffff",
    items: [
      {
        ...newItem(kind),
        content:
          kind === "code"
            ? "const answer = 42;"
            : kind === "latex"
              ? "x^2 + y^2 = z^2"
              : "",
        background: "#ffffff",
        strokeWidth: 0,
        colorScheme: "plain",
        animations: [],
        ...patch,
      },
    ],
  };
}
async function importFixture(page: Page, doc: ProjectFixture) {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "project.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(doc)),
  });
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue(
    doc.name,
  );
  await expect(
    page.getByRole("button", { name: "Export PNG", exact: true }),
  ).toBeEnabled();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
    );
  });
}
async function selectOnly(page: Page) {
  await page.locator(".object-hit").click();
  await expect(
    page.getByLabel("Object properties", { exact: true }),
  ).toBeVisible();
}
async function canvasState(page: Page) {
  return page.locator("canvas").evaluate((canvas) => {
    const c = canvas as HTMLCanvasElement,
      ctx = c.getContext("2d")!,
      data = ctx.getImageData(0, 0, c.width, c.height).data;
    let ink = 0,
      opaque = 0,
      left = c.width,
      right = 0,
      top = c.height,
      bottom = 0;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (data[i + 3] > 100) {
          opaque++;
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
          if (data[i] < 120 || data[i + 1] < 120 || data[i + 2] < 120) ink++;
        }
      }
    return { ink, opaque, width: right - left + 1, height: bottom - top + 1 };
  });
}
async function scrub(page: Page, fraction: number) {
  const b = await page.locator(".transport-slider").boundingBox();
  await page.mouse.click(b!.x + b!.width * fraction, b!.y + b!.height / 2);
}
for (const kind of ["code", "latex", "bezier"] as const) {
  test(`resizes rendered ${kind} with corner handles, persists and undoes`, async ({
    page,
  }) => {
    await importFixture(page, fixture(kind));
    await expect
      .poll(async () => (await canvasState(page)).opaque)
      .toBeGreaterThan(100);
    await selectOnly(page);
    const shape = page.locator(".object-hit"),
      initial = await shape.boundingBox(),
      handle = page.getByLabel("Resize bottom right", { exact: true }),
      b = await handle.boundingBox(),
      pixels = await canvasState(page);
    await page.mouse.move(b!.x + b!.width / 2, b!.y + b!.height / 2);
    await page.mouse.down();
    await page.mouse.move(b!.x + b!.width / 2 + 85, b!.y + b!.height / 2 + 50, {
      steps: 8,
    });
    await expect
      .poll(async () => (await shape.boundingBox())!.width)
      .toBeGreaterThan(initial!.width * 1.1);
    await expect
      .poll(async () => (await canvasState(page)).width)
      .toBeGreaterThan(pixels.width * 1.1);
    await page.mouse.up();
    await expect(
      page.getByLabel("Saved locally", { exact: true }),
    ).toBeVisible();
    const scale = await page.evaluate(
      () => JSON.parse(localStorage.getItem("animill-project")!).items[0].scale,
    );
    expect(scale).toBeGreaterThan(1.1);
    await page.getByRole("button", { name: "Undo (⌘Z)", exact: true }).click();
    await expect
      .poll(async () => (await shape.boundingBox())!.width)
      .toBeCloseTo(initial!.width, 0);
    await page.getByRole("button", { name: "Redo (⌘⇧Z)", exact: true }).click();
    await page.reload();
    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("animill-project")!).items[0].scale,
        ),
      )
      .toBeCloseTo(scale, 3);
  });
}
test("types characters progressively in a stable card, seeks backwards, and combines later effects", async ({
  page,
}) => {
  const doc = fixture("code", {
    content: "ABCDEFGHIJKLMNOPQRSTUVWXYZ\nconst answer = 42;",
    fontSize: 32,
    animations: [newAnimation("typeIn", 1, 2), newAnimation("fadeOut", 4, 1)],
  });
  await importFixture(page, doc);
  await expect
    .poll(async () => (await canvasState(page)).ink)
    .toBeGreaterThan(2000);
  const full = await canvasState(page);
  await scrub(page, 0.08);
  await expect.poll(async () => (await canvasState(page)).ink).toBe(0);
  const blank = await canvasState(page);
  expect(blank.width).toBe(full.width);
  expect(blank.height).toBe(full.height);
  await scrub(page, 0.25);
  await expect
    .poll(async () => (await canvasState(page)).ink)
    .toBeGreaterThan(100);
  const partial = await canvasState(page);
  expect(partial.ink).toBeLessThan(full.ink * 0.6);
  expect(partial.width).toBe(full.width);
  await scrub(page, 0.52);
  await expect.poll(async () => (await canvasState(page)).ink).toBe(full.ink);
  await scrub(page, 0.25);
  await expect
    .poll(async () => (await canvasState(page)).ink)
    .toBe(partial.ink);
  await scrub(page, 0.9);
  await expect.poll(async () => (await canvasState(page)).opaque).toBe(0);
  await selectOnly(page);
  await page.getByRole("button", { name: "Expand timeline" }).click();
  await expect(page.locator(".clip")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Add animation", exact: true })
    .click();
  await page.getByRole("button", { name: "Pulse", exact: true }).click();
  await expect(page.locator(".animation-card")).toHaveCount(3);
  await expect(page.locator(".clip")).toHaveCount(3);
  await expect(page.locator(".timecode")).toContainText("/ 6.40s");
  await page
    .getByRole("button", { name: "Remove animation 2", exact: true })
    .click();
  await expect(page.locator(".animation-card")).toHaveCount(2);
  await expect(page.getByLabel("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await selectOnly(page);
  await expect(page.locator(".animation-card")).toHaveCount(2);
});
test("code appearance changes render and migrate old project animation settings", async ({
  page,
}) => {
  const item = newItem("code");
  const {
    scale,
    background,
    stroke,
    strokeWidth,
    colorScheme,
    animations,
    ...legacyItem
  } = item;
  const old = {
    version: 1,
    name: "Legacy project",
    duration: 6,
    background: "#ffffff",
    items: [
      {
        ...legacyItem,
        name: "Old name",
        animation: "draw",
        start: 0.5,
        duration: 1.5,
      },
    ],
  };
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "legacy.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(old)),
  });
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue(
    "Legacy project",
  );
  await selectOnly(page);
  await expect(
    page.getByRole("button", { name: "Animation 1 type", exact: true }),
  ).toContainText("Type in");
  await expect(page.getByLabel("Name", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("X position", { exact: true })).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "Color scheme", exact: true })
    .click();
  await page.getByRole("option", { name: "Midnight", exact: true }).click();
  await expect(page.getByLabel("Background", { exact: true })).toHaveValue(
    "#202331",
  );
  await expect
    .poll(async () =>
      page.locator("canvas").evaluate((c) => {
        const canvas = c as HTMLCanvasElement,
          ctx = canvas.getContext("2d")!,
          data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let count = 0;
        for (let i = 0; i < data.length; i += 4)
          if (
            data[i] === 32 &&
            data[i + 1] === 35 &&
            data[i + 2] === 49 &&
            data[i + 3] > 200
          )
            count++;
        return count;
      }),
    )
    .toBeGreaterThan(1000);
  await page.getByLabel("Stroke", { exact: true }).fill("#ff0000");
  await page.getByLabel("Stroke width", { exact: true }).fill("5");
  await expect(page.getByLabel("Saved locally", { exact: true })).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("animill-project")!),
  );
  expect(saved.version).toBe(3);
  expect(saved.items[0].stroke).toBe("#ff0000");
  expect(saved.items[0].strokeWidth).toBe(5);
  expect(saved.items[0].animations[0].type).toBe("typeIn");
  await expect(page.locator(".render-error")).toHaveCount(0);
});
