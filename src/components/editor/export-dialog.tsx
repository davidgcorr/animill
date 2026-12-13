import { useEffect, useRef, useState } from "react";
import { Download, FileImage, Film, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import type { Document } from "@/model";
import type { Camera, Viewport } from "@/viewport";
import type { ExportFormat, ExportProgress } from "@/export";
export function ExportDialog({
  format: initialFormat,
  onClose,
  doc,
  viewport,
  camera,
  download,
}: {
  format: ExportFormat | null;
  onClose: () => void;
  doc: Document;
  viewport: Viewport;
  camera: Camera;
  download: (blob: Blob, name: string) => void;
}) {
  const [format, setFormat] = useState<ExportFormat>("gif"),
    [width, setWidth] = useState(640),
    [fps, setFps] = useState(15),
    [framing, setFraming] = useState<"all" | "view">("all"),
    [progress, setProgress] = useState<ExportProgress | null>(null),
    [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    if (initialFormat) {
      setFormat(initialFormat);
      setError("");
    }
  }, [initialFormat]);
  useEffect(() => () => controller.current?.abort(), []);
  async function start() {
    if (controller.current) return;
    const control = new AbortController();
    controller.current = control;
    setProgress({ percent: 0, label: "Preparing animation…" });
    setError("");
    try {
      const { exportAnimation } = await import("@/export");
      control.signal.throwIfAborted();
      const blob = await exportAnimation(
        doc,
        viewport,
        camera,
        { format, width, fps, framing },
        control.signal,
        setProgress,
      );
      control.signal.throwIfAborted();
      download(blob, `${doc.name || "Untitled"}.${format}`);
      toast.success(`${format === "gif" ? "GIF" : "Video"} exported.`);
      onClose();
    } catch (e) {
      if (!control.signal.aborted)
        setError(
          e instanceof Error ? e.message : "Could not export this animation.",
        );
    } finally {
      controller.current = null;
      setProgress(null);
    }
  }
  function close() {
    controller.current?.abort();
    onClose();
  }
  const height = Math.max(
    2,
    Math.round(
      (width *
        (framing === "all" ? 9 / 16 : viewport.height / viewport.width)) /
        2,
    ) * 2,
  );
  return (
    <Dialog
      open={initialFormat !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="export-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {format === "gif" ? (
              <FileImage className="size-4" />
            ) : (
              <Film className="size-4" />
            )}
            Export animation
          </DialogTitle>
          <DialogDescription>
            Render the whole animation in your browser. The canvas grid and
            editor controls stay out of the file.
          </DialogDescription>
        </DialogHeader>
        <fieldset disabled={!!progress} className="export-fields">
          <Label className="property-field">
            <span>Format</span>
            <Select
              value={format}
              onValueChange={(value) => setFormat(value as ExportFormat)}
              disabled={!!progress}
            >
              <SelectTrigger aria-label="Export format">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="gif">Animated GIF</SelectItem>
                <SelectItem value="webm">Video · WebM</SelectItem>
                <SelectItem value="mp4">Video · MP4</SelectItem>
              </SelectContent>
            </Select>
          </Label>
          <Label className="property-field">
            <span>Framing</span>
            <Select
              value={framing}
              onValueChange={(value) => setFraming(value as "all" | "view")}
              disabled={!!progress}
            >
              <SelectTrigger aria-label="Export framing">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Fit all objects · 16:9</SelectItem>
                <SelectItem value="view">Current view</SelectItem>
              </SelectContent>
            </Select>
          </Label>
          <div className="property-row">
            <Label className="property-field">
              <span>Size</span>
              <Select
                value={String(width)}
                onValueChange={(value) => setWidth(+value)}
                disabled={!!progress}
              >
                <SelectTrigger aria-label="Export size">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="640">640px wide</SelectItem>
                  <SelectItem value="1280">1280px wide</SelectItem>
                </SelectContent>
              </Select>
            </Label>
            <Label className="property-field">
              <span>Frame rate</span>
              <Select
                value={String(fps)}
                onValueChange={(value) => setFps(+value)}
                disabled={!!progress}
              >
                <SelectTrigger aria-label="Export frame rate">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[10, 15, 30].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} fps
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Label>
          </div>
        </fieldset>
        <div className="export-summary">
          {width} × {height}
          <span>·</span>
          {doc.duration.toFixed(2)} seconds<span>·</span>
          {Math.ceil(doc.duration * fps)} frames
        </div>
        {progress && (
          <div className="export-progress">
            <div>
              <span>{progress.label}</span>
              <span>{progress.percent}%</span>
            </div>
            <Progress aria-label="Export progress" value={progress.percent} />
          </div>
        )}
        {error && (
          <p className="export-error" role="alert">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={close}>
            {progress ? "Cancel export" : "Cancel"}
          </Button>
          <Button size="sm" onClick={start} disabled={!!progress}>
            {progress ? (
              <LoaderCircle className="size-3 animate-spin" />
            ) : (
              <Download className="size-3" />
            )}
            {progress ? "Exporting…" : `Export ${format.toUpperCase()}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
