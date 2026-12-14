import { GIFEncoder, quantize, applyPalette } from "gifenc";
import {
  BufferTarget,
  CanvasSource,
  Output,
  WebMOutputFormat,
  Mp4OutputFormat,
  Quality,
  canEncodeVideo,
  type VideoCodec,
} from "mediabunny";
import { createFrameRenderer } from "./engine";
import {
  fitCamera,
  itemsBoundingBox,
  type Camera,
  type Viewport,
} from "./viewport";
import type { Document } from "./model";
export type ExportFormat = "gif" | "webm" | "mp4" | "iframe";
export type ExportFraming = "all" | "view" | "selection";
export interface ExportOptions {
  format: ExportFormat;
  width: number;
  fps: number;
  framing: ExportFraming;
  selectedIds?: string[];
}
export interface ExportProgress {
  percent: number;
  label: string;
}
const yieldToBrowser = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 0));
export function exportViewport(
  options: Pick<ExportOptions, "framing" | "width" | "selectedIds">,
  current: Viewport,
  doc?: Document,
): Viewport {
  let ratio =
    options.framing === "view" ? current.height / current.width : 9 / 16;
  if (
    options.framing === "selection" &&
    doc &&
    options.selectedIds &&
    options.selectedIds.length > 0
  ) {
    const selectedSet = new Set(options.selectedIds);
    const box = itemsBoundingBox(
      doc.items.filter((i) => selectedSet.has(i.id)),
      12,
    );
    if (box) ratio = box.height / box.width;
  }
  return {
    width: options.width,
    height: Math.max(2, Math.round((options.width * ratio) / 2) * 2),
  };
}
export async function exportAnimation(
  doc: Document,
  current: Viewport,
  currentCamera: Camera,
  options: ExportOptions,
  signal: AbortSignal,
  onProgress: (p: ExportProgress) => void,
): Promise<Blob> {
  const isSelection =
    options.framing === "selection" &&
    options.selectedIds &&
    options.selectedIds.length > 0;
  const selectedSet = isSelection ? new Set(options.selectedIds) : null;
  const exportDoc: Document = selectedSet
    ? { ...doc, items: doc.items.filter((i) => selectedSet.has(i.id)) }
    : doc;
  const size = exportViewport(options, current, exportDoc),
    factor = size.width / current.width;
  let camera: Camera;
  if (isSelection) {
    const box = itemsBoundingBox(exportDoc.items, 12);
    if (box) {
      const zoom = Math.min(size.width / box.width, size.height / box.height);
      camera = {
        x: -(box.x + box.width / 2) * zoom,
        y: -(box.y + box.height / 2) * zoom,
        zoom,
      };
    } else {
      camera = { x: 0, y: 0, zoom: 1 };
    }
  } else if (options.framing === "all") {
    const fitted = fitCamera(exportDoc.items, { width: 1280, height: 720 }),
      fitFactor = size.width / 1280;
    camera = {
      x: fitted.x * fitFactor,
      y: fitted.y * fitFactor,
      zoom: fitted.zoom * fitFactor,
    };
  } else {
    camera = {
      x: currentCamera.x * factor,
      y: currentCamera.y * factor,
      zoom: currentCamera.zoom * factor,
    };
  }
  onProgress({ percent: 0, label: "Preparing animation…" });
  await document.fonts.ready;
  signal.throwIfAborted();
  const videoMatte =
    (options.format === "mp4" || options.format === "webm") &&
    exportDoc.background === "transparent";
  const renderer = await createFrameRenderer(
    videoMatte ? { ...exportDoc, background: "#ffffff" } : exportDoc,
    size,
    camera,
    options.fps,
    signal,
  );
  const count = Math.ceil(exportDoc.duration * options.fps);
  let output: Output | undefined;
  try {
    const gif =
      options.format === "gif" || options.format === "iframe"
        ? GIFEncoder()
        : null;
    let video: CanvasSource | undefined, target: BufferTarget | undefined;
    if (!gif) {
      const quality = new Quality("high");
      const candidates: VideoCodec[] =
        options.format === "mp4" ? ["avc"] : ["vp9", "vp8"];
      let codec: VideoCodec | undefined;
      for (const candidate of candidates)
        if (
          await canEncodeVideo(candidate, {
            ...size,
            frameRate: options.fps,
            quality,
          })
        ) {
          codec = candidate;
          break;
        }
      if (!codec)
        throw Error(
          options.format === "mp4"
            ? "MP4 encoding is unavailable in this browser. Choose WebM or GIF."
            : "Video encoding is unavailable in this browser. Choose GIF, or use a browser with WebCodecs support.",
        );
      target = new BufferTarget();
      output = new Output({
        format:
          options.format === "mp4"
            ? new Mp4OutputFormat()
            : new WebMOutputFormat(),
        target,
      });
      video = new CanvasSource(renderer.canvas, {
        codec,
        quality,
        keyFrameInterval: 2,
      });
      output.addVideoTrack(video, { frameRate: options.fps });
      await output.start();
    }
    const context = renderer.canvas.getContext("2d", {
      willReadFrequently: true,
    })!;
    for (let index = 0; index < count; index++) {
      signal.throwIfAborted();
      const timestamp = index / options.fps,
        end = Math.min(doc.duration, (index + 1) / options.fps);
      // Include the completed state in the final frame of the file.
      await renderer.render(index === count - 1 ? doc.duration : timestamp);
      if (gif) {
        const { data } = context.getImageData(0, 0, size.width, size.height);
        const hasTransparency = exportDoc.background === "transparent";
        const format = hasTransparency ? "rgba4444" : "rgb565";
        const palette = quantize(data, hasTransparency ? 255 : 256, {
          format,
          oneBitAlpha: true,
        });
        let transparentIndex = hasTransparency
          ? palette.findIndex((color) => color[3] === 0)
          : -1;
        // Reserve index zero even for an opaque frame so GIF disposal can
        // clear it correctly when later frames become transparent.
        if (hasTransparency && transparentIndex < 0) {
          palette.unshift([0, 0, 0, 0]);
          transparentIndex = 0;
        }
        if (transparentIndex > 0)
          [palette[0], palette[transparentIndex]] = [
            palette[transparentIndex],
            palette[0],
          ];
        const delay = Math.max(
          10,
          (Math.round(end * 100) - Math.round(timestamp * 100)) * 10,
        );
        gif.writeFrame(
          applyPalette(data, palette, format),
          size.width,
          size.height,
          {
            palette,
            delay,
            repeat: 0,
            dispose: hasTransparency ? 2 : 1,
            transparent: transparentIndex >= 0,
            transparentIndex: 0,
          },
        );
      } else
        await video!.add(timestamp, end - timestamp, { keyFrame: index === 0 });
      onProgress({
        percent: Math.round(((index + 1) / count) * 95),
        label: `Rendering frame ${index + 1} of ${count}`,
      });
      await yieldToBrowser();
    }
    signal.throwIfAborted();
    onProgress({ percent: 97, label: "Finishing file…" });
    if (gif) {
      gif.finish();
      const gifBlob = new Blob([gif.bytes()], { type: "image/gif" });
      if (options.format === "iframe") {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("Could not encode iframe."));
          reader.readAsDataURL(gifBlob);
        });
        const title = (exportDoc.name || "Animation")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
        const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:${exportDoc.background};display:flex;align-items:center;justify-content:center}img{width:100%;height:100%;object-fit:contain;display:block}</style></head><body><img src="${dataUrl}" alt="${title}"/></body></html>`;
        return new Blob([html], { type: "text/html" });
      }
      return gifBlob;
    }
    await output!.finalize();
    signal.throwIfAborted();
    return new Blob([target!.buffer!], {
      type: options.format === "mp4" ? "video/mp4" : "video/webm",
    });
  } catch (error) {
    if (output) await output.cancel().catch(() => {});
    throw error;
  } finally {
    renderer.dispose();
  }
}
