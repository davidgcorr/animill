import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { parseGIF, decompressFrames } from "gifuct-js";
import { newItem, newAnimation, type Document, type Kind } from "../src/model";
function fixture(kind: Kind = "text", duration = 1): Document {
  return {
    version: 3,
    name: "Export test",
    background: "#ffffff",
    duration,
    items: [
      {
        ...newItem(kind),
        content:
          kind === "latex"
            ? "\\frac{x^2+y^2}{z}=\\sqrt{a^2+b^2}"
            : "Hello, animation!",
        fontSize: 42,
        animations: [newAnimation("typeIn", 0, duration)],
      },
    ],
  };
}
async function importFixture(page: Page, doc: Document) {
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
}
async function ink(page: Page) {
  return page.locator("canvas").evaluate((canvas) => {
    const c = canvas as HTMLCanvasElement,
      d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let count = 0;
    for (let i = 0; i < d.length; i += 4)
      if (d[i + 3] > 100 && (d[i] < 120 || d[i + 1] < 120 || d[i + 2] < 120))
        count++;
    return count;
  });
}
async function scrub(page: Page, fraction: number) {
  const b = await page.locator(".transport-slider").boundingBox();
  await page.mouse.click(b!.x + b!.width * fraction, b!.y + b!.height / 2);
}
test("adds text and shapes from the top and separates appearance on the left from animations on the right", async ({
  page,
}) => {
  await page.goto("/");
  const tools = page.getByRole("toolbar", { name: "Creation tools" });
  const box = await tools.boundingBox();
  expect(box!.y).toBe(16);
  expect(box!.width).toBeGreaterThan(box!.height * 5);
  const neutral = await tools.evaluate((e) => {
    const c = getComputedStyle(e).borderColor;
    return c;
  });
  expect(neutral).toMatch(/rgb\((\d+), \1, \1\)/);
  await tools.getByRole("button", { name: "Add text", exact: true }).click();
  await page
    .getByLabel("Text content", { exact: true })
    .fill("Hello, world!\nA second line.");
  await page.getByRole("combobox", { name: "Font weight" }).click();
  await page.getByRole("option", { name: "Bold", exact: true }).click();
  const appearance = page.getByLabel("Object properties", { exact: true }),
    motion = page.getByLabel("Animation properties", { exact: true }),
    left = await appearance.boundingBox(),
    right = await motion.boundingBox();
  expect(left!.x).toBeLessThan(50);
  expect(right!.x).toBeGreaterThan(1100);
  await expect(appearance.locator(".animation-card")).toHaveCount(0);
  await expect(motion.locator("textarea")).toHaveCount(0);
  await expect(
    motion.getByRole("button", { name: "Animation 1 type", exact: true }),
  ).toContainText("Type in");
  await expect.poll(() => ink(page)).toBeGreaterThan(1000);
  await tools.getByRole("button", { name: "Add shape", exact: true }).click();
  await page
    .getByRole("button", { name: "Create rectangle", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Choose rectangle", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Choose ellipse", exact: true })
    .click();
  await page.getByLabel("Width", { exact: true }).fill("280");
  await page.getByLabel("Height", { exact: true }).fill("180");
  await expect(page.getByLabel("Fill", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Add animation", exact: true })
    .click();
  await page.getByRole("button", { name: "Pulse", exact: true }).click();
  await expect(page.locator(".animation-card")).toHaveCount(2);
  await expect(page.getByLabel("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-object-id]")).toHaveCount(5);
  await expect(page.locator(".render-error")).toHaveCount(0);
});
test("types LaTeX symbols progressively without parsing incomplete TeX, including fractions", async ({
  page,
}) => {
  await importFixture(page, fixture("latex", 4));
  await scrub(page, 0.9);
  await expect.poll(() => ink(page)).toBeGreaterThan(500);
  const full = await ink(page);
  await scrub(page, 0);
  await expect.poll(() => ink(page)).toBe(0);
  await scrub(page, 0.3);
  await expect.poll(() => ink(page)).toBeGreaterThan(0);
  const partial = await ink(page);
  expect(partial).toBeLessThan(full);
  await scrub(page, 0.7);
  await expect.poll(() => ink(page)).toBeGreaterThan(partial);
  await scrub(page, 0.3);
  await expect.poll(() => ink(page)).toBe(partial);
  await page.locator(".object-hit").click();
  await expect(
    page.getByRole("button", { name: "Animation 1 type", exact: true }),
  ).toContainText("Type in");
  await page
    .getByRole("button", { name: "Add animation", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Type out", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".render-error")).toHaveCount(0);
});
test("exports a real animated GIF with changing frames and the requested dimensions and duration", async ({
  page,
}) => {
  await importFixture(page, fixture());
  await page.getByRole("button", { name: "Export GIF", exact: true }).click();
  await page.getByRole("combobox", { name: "Export frame rate" }).click();
  await page.getByRole("option", { name: "10 fps", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export GIF", exact: true })
    .last()
    .click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toBe("Export test.gif");
  const bytes = await readFile((await file.path())!);
  expect(bytes.subarray(0, 6).toString()).toBe("GIF89a");
  const gif = parseGIF(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    ),
    frames = decompressFrames(gif, true);
  expect(frames).toHaveLength(10);
  expect(frames[0].dims).toMatchObject({ width: 640, height: 360 });
  expect(frames.reduce((sum, f) => sum + f.delay, 0)).toBe(1000);
  expect(
    Buffer.compare(
      Buffer.from(frames[0].patch),
      Buffer.from(frames.at(-1)!.patch),
    ),
  ).not.toBe(0);
  await expect(page.getByRole("dialog")).toBeHidden();
});
test("exports a playable WebM video with the requested size and duration", async ({
  page,
}) => {
  await importFixture(page, fixture());
  await page.getByRole("button", { name: "Export video", exact: true }).click();
  await page.getByRole("combobox", { name: "Export frame rate" }).click();
  await page.getByRole("option", { name: "10 fps", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export WEBM", exact: true }).click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toBe("Export test.webm");
  const bytes = await readFile((await file.path())!);
  expect([...bytes.subarray(0, 4)]).toEqual([0x1a, 0x45, 0xdf, 0xa3]);
  const metadata = await page.evaluate(
    async (data) => {
      const url = URL.createObjectURL(
          new Blob([new Uint8Array(data)], { type: "video/webm" }),
        ),
        video = document.createElement("video");
      video.muted = true;
      video.src = url;
      await new Promise<void>((resolve, reject) => {
        video.onloadeddata = () => resolve();
        video.onerror = () => reject(Error("Video could not decode"));
      });
      video.currentTime = 0.9;
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
      });
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(video, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 120) count++;
      const result = {
        width: video.videoWidth,
        height: video.videoHeight,
        duration: video.duration,
        ink: count,
      };
      URL.revokeObjectURL(url);
      video.remove();
      return result;
    },
    [...bytes],
  );
  expect(metadata.width).toBe(640);
  expect(metadata.height).toBe(360);
  expect(metadata.duration).toBeCloseTo(1, 1);
  expect(metadata.ink).toBeGreaterThan(100);
});
test("cancels an export without downloading and keeps both customizers usable on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await importFixture(page, fixture("text", 60));
  await page.locator(".object-hit").click();
  await expect(
    page.getByLabel("Object properties", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Animation properties", { exact: true }),
  ).toBeHidden();
  await page
    .locator(".mobile-inspector-tabs")
    .getByRole("button", { name: "Animation", exact: true })
    .click();
  await expect(
    page.getByLabel("Animation properties", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Object properties", { exact: true }),
  ).toBeHidden();
  let downloads = 0;
  page.on("download", () => downloads++);
  await page.getByRole("button", { name: "Export GIF", exact: true }).click();
  await page
    .getByRole("button", { name: "Export GIF", exact: true })
    .last()
    .click();
  await expect(
    page.getByRole("progressbar", { name: "Export progress" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Cancel export", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.waitForTimeout(300);
  expect(downloads).toBe(0);
  await expect(page.locator(".render-error")).toHaveCount(0);
});

test("exports MP4 when the browser encoder supports it, or offers a clear WebM fallback", async ({
  page,
}) => {
  await importFixture(page, fixture());
  await page.getByRole("button", { name: "Export video", exact: true }).click();
  await page.getByRole("combobox", { name: "Export format" }).click();
  await page.getByRole("option", { name: "Video · MP4", exact: true }).click();
  await page.getByRole("combobox", { name: "Export frame rate" }).click();
  await page.getByRole("option", { name: "10 fps", exact: true }).click();
  let completed: import("@playwright/test").Download | undefined;
  page.on("download", (download) => {
    completed = download;
  });
  await page.getByRole("button", { name: "Export MP4", exact: true }).click();
  await expect
    .poll(
      async () =>
        !!completed || (await page.locator(".export-error").isVisible()),
    )
    .toBe(true);
  if (!completed) {
    await expect(page.locator(".export-error")).toContainText(
      "Choose WebM or GIF",
    );
    return;
  }
  expect(completed.suggestedFilename()).toBe("Export test.mp4");
  const bytes = await readFile((await completed.path())!);
  expect(bytes.subarray(4, 8).toString()).toBe("ftyp");
  const info = await page.evaluate(
    async (data) => {
      const video = document.createElement("video");
      video.muted = true;
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(data)], { type: "video/mp4" }),
      );
      video.src = url;
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(Error("Could not decode MP4"));
      });
      const result = {
        width: video.videoWidth,
        height: video.videoHeight,
        duration: video.duration,
      };
      URL.revokeObjectURL(url);
      return result;
    },
    [...bytes],
  );
  expect(info).toMatchObject({ width: 640, height: 360 });
  expect(info.duration).toBeCloseTo(1, 1);
});

test("supports box selection, tight selection GIF export, and iframe export", async ({
  page,
}) => {
  const twoItems: Document = {
    version: 3,
    name: "Selection & iframe",
    background: "#ffffff",
    duration: 1,
    items: [
      {
        ...newItem("shape"),
        id: "shape-a",
        x: -120,
        y: 0,
        width: 100,
        height: 100,
        animations: [newAnimation("selfBuild", 0, 1)],
      },
      {
        ...newItem("text"),
        id: "text-b",
        x: 300,
        y: 0,
        content: "Hi",
        animations: [newAnimation("fadeIn", 0, 1)],
      },
    ],
  };
  await importFixture(page, twoItems);
  // Box-select only the first shape on the left.
  const shapeBox = await page
    .locator('[data-object-id="shape-a"] .object-hit')
    .boundingBox();
  await page.mouse.move(shapeBox!.x - 25, shapeBox!.y - 25);
  await page.mouse.down();
  await page.mouse.move(
    shapeBox!.x + shapeBox!.width + 25,
    shapeBox!.y + shapeBox!.height + 25,
    { steps: 4 },
  );
  await page.mouse.up();
  await expect(
    page.locator('[data-object-id="shape-a"] .object-hit.selected'),
  ).toHaveCount(1);
  await expect(
    page.locator('[data-object-id="text-b"] .object-hit.selected'),
  ).toHaveCount(0);

  // Exporting GIF with selection uses tight square bounding box (not 16:9).
  await page.getByRole("button", { name: "Export GIF", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Export framing" }),
  ).toContainText("Selected object");
  await expect(page.locator(".export-summary")).toContainText("640 × 640");
  await page.getByRole("combobox", { name: "Export frame rate" }).click();
  await page.getByRole("option", { name: "10 fps", exact: true }).click();
  const downloadedGif = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export GIF", exact: true })
    .last()
    .click();
  const gifFile = await downloadedGif;
  const gifBytes = await readFile((await gifFile.path())!);
  const parsedGif = parseGIF(
    gifBytes.buffer.slice(
      gifBytes.byteOffset,
      gifBytes.byteOffset + gifBytes.byteLength,
    ),
  );
  expect(parsedGif.lsd.width).toBe(640);
  expect(parsedGif.lsd.height).toBe(640);

  // Export iframe embed code and HTML download.
  await page
    .getByRole("button", { name: "Export iframe", exact: true })
    .click();
  await page.getByRole("combobox", { name: "Export frame rate" }).click();
  await page.getByRole("option", { name: "10 fps", exact: true }).click();
  await page
    .getByRole("button", { name: "Generate iframe", exact: true })
    .click();
  const embedArea = page.getByLabel("iframe embed code", { exact: true });
  await expect(embedArea).toBeVisible();
  await expect(embedArea).toHaveValue(/<iframe srcdoc="/);
  const downloadedHtml = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download .html", exact: true })
    .click();
  const htmlFile = await downloadedHtml;
  expect(htmlFile.suggestedFilename()).toBe("Selection & iframe.html");
});

test("fits LaTeX bounding boxes, supports 5 fonts, dynamic color spaces, and shape self-build", async ({
  page,
}) => {
  await page.goto("/");
  // Check LaTeX bounding box fits compact fraction tightly (not string-length * 0.43).
  const latexDoc: Document = {
    version: 3,
    name: "LaTeX & Fonts",
    background: "#ffffff",
    duration: 2,
    items: [
      {
        ...newItem("latex"),
        id: "tex-1",
        content: "\\frac{a}{b}",
        fontSize: 48,
        animations: [newAnimation("fadeIn", 0, 1)],
      },
      {
        ...newItem("shape"),
        id: "shape-1",
        x: 200,
        y: 0,
        width: 140,
        height: 100,
        animations: [newAnimation("selfBuild", 0, 2)],
      },
    ],
  };
  await importFixture(page, latexDoc);
  const texRect = page.locator('[data-object-id="tex-1"] .object-hit');
  const widthAttr = Number(await texRect.getAttribute("width"));
  const heightAttr = Number(await texRect.getAttribute("height"));
  expect(widthAttr).toBeLessThan(120);
  expect(heightAttr).toBeGreaterThan(50);

  // Check shape self-build animates progressively.
  await scrub(page, 0);
  await expect.poll(() => ink(page)).toBe(0);
  await scrub(page, 0.3);
  await expect.poll(() => ink(page)).toBeGreaterThan(0);
  const atMid = await ink(page);
  await scrub(page, 0.99);
  await expect.poll(() => ink(page)).toBeGreaterThan(atMid);

  // Add text, choose handwritten Caveat font, and test dynamic color space.
  await page
    .getByRole("toolbar", { name: "Creation tools" })
    .getByRole("button", { name: "Add text", exact: true })
    .click();
  await page.getByRole("combobox", { name: "Font family" }).click();
  await expect(page.getByRole("option")).toHaveCount(5);
  await page.getByRole("option", { name: /Caveat/ }).click();
  await expect(
    page.getByRole("combobox", { name: "Font family" }),
  ).toContainText("Caveat");

  // Choosing a blue color updates the nearby swatches to non-grayscale colors.
  await page.getByLabel("Custom color", { exact: true }).fill("#3b82f6");
  const firstSwatchBg = await page
    .locator(".color-swatch")
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(firstSwatchBg).not.toMatch(/rgb\((\d+), \1, \1\)/);

  // Code element has the same color swatches for Background, Stroke, and Text color.
  await page
    .getByRole("toolbar", { name: "Creation tools" })
    .getByRole("button", { name: "Add code", exact: true })
    .click();
  await expect(
    page.locator(".appearance-inspector .color-swatches"),
  ).toHaveCount(3);
});
