import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { parseGIF, decompressFrames } from "gifuct-js";
import {
  newItem,
  newAnimation,
  type Document,
  type Item,
  type Kind,
} from "../src/model";
async function open(
  page: Page,
  kind: Kind = "shape",
  patch: Partial<Item> = {},
  background = "#ffffff",
  duration = 1,
) {
  await page.goto("/");
  const doc: Document = {
    version: 3,
    name: "Transparency",
    duration,
    background,
    items: [{ ...newItem(kind), animations: [], ...patch }],
  };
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
  await page.locator(".object-hit").click();
}
async function pixels(page: Page) {
  return page.locator("canvas").evaluate((canvas) => {
    const c = canvas as HTMLCanvasElement,
      context = c.getContext("2d")!,
      data = context.getImageData(0, 0, c.width, c.height).data;
    let visible = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 100) visible++;
    return {
      center: [...context.getImageData(c.width / 2, c.height / 2, 1, 1).data],
      visible,
    };
  });
}
test("adds a transparent box beside color pickers and preserves a transparent fill and stroke through saving", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page);
  await page
    .getByRole("button", { name: "Set fill transparent", exact: true })
    .click();
  await expect.poll(async () => (await pixels(page)).center[3]).toBe(0);
  await expect
    .poll(async () => (await pixels(page)).visible)
    .toBeGreaterThan(100);
  await page.getByLabel("Stroke", { exact: true }).fill("#ecbe55");
  await expect
    .poll(() =>
      page.locator("canvas").evaluate((canvas) => {
        const c = canvas as HTMLCanvasElement;
        const data = c
          .getContext("2d")!
          .getImageData(0, 0, c.width, c.height).data;
        let colored = 0;
        for (let i = 0; i < data.length; i += 4)
          if (
            data[i] === 236 &&
            data[i + 1] === 190 &&
            data[i + 2] === 85 &&
            data[i + 3] > 100
          )
            colored++;
        return colored;
      }),
    )
    .toBeGreaterThan(100);
  await expect(
    page.getByRole("button", { name: "Set fill transparent", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Fill", { exact: true })).toHaveValue("#f5f5f5");
  await page
    .getByRole("button", { name: "Set stroke transparent", exact: true })
    .click();
  await expect.poll(async () => (await pixels(page)).visible).toBe(0);
  await page.getByLabel("Fill", { exact: true }).fill("#ecbe55");
  await expect
    .poll(async () => (await pixels(page)).center)
    .toEqual([236, 190, 85, 255]);
  await expect(
    page.getByRole("button", { name: "Set fill transparent", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page
    .getByRole("button", { name: "Set fill transparent", exact: true })
    .click();
  await expect(page.getByLabel("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Export PNG", exact: true }),
  ).toBeEnabled();
  await page.locator(".object-hit").click();
  await expect(
    page.getByRole("button", { name: "Set fill transparent", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "Set stroke transparent", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".render-error")).toHaveCount(0);
  expect(errors).toEqual([]);
});
for (const kind of ["shape", "code"] as const)
  test(`keeps ${kind} strokes editable and exportable with a transparent fill`, async ({
    page,
  }) => {
    await open(
      page,
      kind,
      {
        background: "transparent",
        color: "transparent",
        stroke: "#171717",
        strokeWidth: 2,
      },
      "transparent",
    );
    await expect.poll(async () => (await pixels(page)).center[3]).toBe(0);
    const thin = (await pixels(page)).visible;
    expect(thin).toBeGreaterThan(100);
    await page
      .getByRole("spinbutton", { name: "Stroke width", exact: true })
      .fill("8");
    await expect
      .poll(async () => (await pixels(page)).visible)
      .toBeGreaterThan(thin * 2);
    await page
      .getByRole("button", { name: "Set stroke transparent", exact: true })
      .click();
    await expect.poll(async () => (await pixels(page)).visible).toBe(0);
    await page.getByLabel("Stroke", { exact: true }).click();
    await expect
      .poll(async () => (await pixels(page)).visible)
      .toBeGreaterThan(thin * 2);
    const downloaded = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export PNG", exact: true }).click();
    const bytes = await readFile((await (await downloaded).path())!);
    const result = await page.evaluate(
      async (data) => {
        const image = await createImageBitmap(
          new Blob([new Uint8Array(data)], { type: "image/png" }),
        );
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0);
        const rgba = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        ).data;
        let visible = 0,
          transparent = 0;
        for (let i = 3; i < rgba.length; i += 4) {
          if (rgba[i] > 100) visible++;
          if (rgba[i] === 0) transparent++;
        }
        image.close();
        return { visible, transparent };
      },
      [...bytes],
    );
    expect(result.visible).toBeGreaterThan(100);
    expect(result.transparent).toBeGreaterThan(result.visible);
  });
test("hides highlighted code text and preserves canvas transparency in PNG exports", async ({
  page,
}) => {
  await open(page, "code", {
    background: "transparent",
    stroke: "transparent",
  });
  await expect
    .poll(async () => (await pixels(page)).visible)
    .toBeGreaterThan(100);
  await page
    .getByRole("button", { name: "Set text color transparent", exact: true })
    .click();
  await expect.poll(async () => (await pixels(page)).visible).toBe(0);
  await page.getByRole("button", { name: "Deselect", exact: true }).click();
  await page
    .getByRole("button", { name: "Canvas settings", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Set canvas background transparent",
      exact: true,
    })
    .click();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Saved locally", { exact: true })).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PNG", exact: true }).click();
  const file = await downloaded,
    bytes = await readFile((await file.path())!);
  const alpha = await page.evaluate(
    async (data) => {
      const image = await createImageBitmap(
        new Blob([new Uint8Array(data)], { type: "image/png" }),
      );
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const rgba = context.getImageData(0, 0, image.width, image.height).data;
      let sum = 0;
      for (let i = 3; i < rgba.length; i += 4) sum += rgba[i];
      image.close();
      return sum;
    },
    [...bytes],
  );
  expect(alpha).toBe(0);
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("animill-project")!),
  );
  expect(saved.background).toBe("transparent");
  expect(saved.items[0].color).toBe("transparent");
});
test("exports real transparent GIF frames without leaving a ghost after fade-out", async ({
  page,
}) => {
  await open(
    page,
    "shape",
    {
      background: "#171717",
      stroke: "transparent",
      animations: [newAnimation("fadeOut", 0.2, 0.6)],
    },
    "transparent",
  );
  await page.getByRole("button", { name: "Export GIF", exact: true }).click();
  await page.getByRole("combobox", { name: "Export frame rate" }).click();
  await page.getByRole("option", { name: "10 fps", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export GIF", exact: true })
    .last()
    .click();
  const bytes = await readFile((await (await downloaded).path())!),
    frames = decompressFrames(
      parseGIF(
        bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength,
        ),
      ),
      true,
    );
  expect(frames).toHaveLength(10);
  const first = frames[0].patch,
    last = frames.at(-1)!.patch;
  let visible = 0,
    clear = 0;
  for (let i = 3; i < first.length; i += 4) {
    if (first[i] > 0) visible++;
    if (first[i] === 0) clear++;
  }
  expect(visible).toBeGreaterThan(100);
  expect(clear).toBeGreaterThan(100);
  let finalVisible = 0;
  for (let i = 3; i < last.length; i += 4) if (last[i] > 0) finalVisible++;
  expect(finalVisible).toBe(0);
  expect(frames.every((frame) => frame.disposalType === 2)).toBe(true);
});
