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
import { fitCamera, type Camera, type Viewport } from "./viewport";
import type { Document } from "./model";
export type ExportFormat = "gif" | "webm" | "mp4";
export interface ExportOptions {
  format: ExportFormat;
  width: number;
  fps: number;
  framing: "all" | "view";
}
export interface ExportProgress {
  percent: number;
  label: string;
}
const yieldToBrowser = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 0));
export function exportViewport(
  options: ExportOptions,
  current: Viewport,
): Viewport {
  const ratio =
    options.framing === "view" ? current.height / current.width : 9 / 16;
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
  const size = exportViewport(options, current),
    factor = size.width / current.width;
  const fitted = fitCamera(doc.items, { width: 1280, height: 720 }),
    fitFactor = size.width / 1280;
  const camera =
    options.framing === "all"
      ? {
          x: fitted.x * fitFactor,
          y: fitted.y * fitFactor,
          zoom: fitted.zoom * fitFactor,
        }
      : {
          x: currentCamera.x * factor,
          y: currentCamera.y * factor,
          zoom: currentCamera.zoom * factor,
        };
  onProgress({ percent: 0, label: "Preparing animation…" });
  await document.fonts.ready;
  signal.throwIfAborted();
  const renderer = await createFrameRenderer(
    doc,
    size,
    camera,
    options.fps,
    signal,
  );
  const count = Math.ceil(doc.duration * options.fps);
  let output: Output | undefined;
  try {
    const gif = options.format === "gif" ? GIFEncoder() : null;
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
        const { data } = context.getImageData(0, 0, size.width, size.height),
          palette = quantize(data, 256);
        const delay = Math.max(
          10,
          (Math.round(end * 100) - Math.round(timestamp * 100)) * 10,
        );
        gif.writeFrame(applyPalette(data, palette), size.width, size.height, {
          palette,
          delay,
          repeat: 0,
          dispose: 1,
        });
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
      return new Blob([gif.bytes()], { type: "image/gif" });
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
