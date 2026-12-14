import { useEffect, useRef, useState } from "react";
import {
  Check,
  CodeXml,
  Copy,
  Download,
  FileImage,
  Film,
  LoaderCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
import { itemsBoundingBox, type Camera, type Viewport } from "@/viewport";
import type { ExportFormat, ExportFraming, ExportProgress } from "@/export";
export function ExportDialog({
  format: initialFormat,
  onClose,
  doc,
  viewport,
  camera,
  selectedIds,
  download,
}: {
  format: ExportFormat | null;
  onClose: () => void;
  doc: Document;
  viewport: Viewport;
  camera: Camera;
  selectedIds: string[];
  download: (blob: Blob, name: string) => void;
}) {
  const [format, setFormat] = useState<ExportFormat>("gif"),
    [width, setWidth] = useState(640),
    [fps, setFps] = useState(15),
    [framing, setFraming] = useState<ExportFraming>("all"),
    [progress, setProgress] = useState<ExportProgress | null>(null),
    [iframeResult, setIframeResult] = useState<{
      code: string;
      blob: Blob;
    } | null>(null),
    [copied, setCopied] = useState(false),
    [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    if (initialFormat) {
      setFormat(initialFormat);
      setFraming(selectedIds.length > 0 ? "selection" : "all");
      setIframeResult(null);
      setCopied(false);
      setError("");
    }
  }, [initialFormat, selectedIds.length]);
  useEffect(() => () => controller.current?.abort(), []);
  let ratio = framing === "view" ? viewport.height / viewport.width : 9 / 16;
  if (framing === "selection" && selectedIds.length > 0) {
    const selectedSet = new Set(selectedIds);
    const box = itemsBoundingBox(
      doc.items.filter((i) => selectedSet.has(i.id)),
      12,
    );
    if (box) ratio = box.height / box.width;
  }
  const height = Math.max(2, Math.round((width * ratio) / 2) * 2);
  async function start() {
    if (controller.current) return;
    const control = new AbortController();
    controller.current = control;
    setProgress({ percent: 0, label: "Preparing animation…" });
    setIframeResult(null);
    setError("");
    try {
      const { exportAnimation } = await import("@/export");
      control.signal.throwIfAborted();
      const blob = await exportAnimation(
        doc,
        viewport,
        camera,
        { format, width, fps, framing, selectedIds },
        control.signal,
        setProgress,
      );
      control.signal.throwIfAborted();
      if (format === "iframe") {
        const html = await blob.text();
        const escaped = html.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
        const code = `<iframe srcdoc="${escaped}" width="${width}" height="${height}" style="border:0;max-width:100%;border-radius:8px;overflow:hidden;" loading="lazy"></iframe>`;
        setIframeResult({ code, blob });
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          toast.success("iframe embed code copied to clipboard.");
        } catch {
          toast.success("iframe embed ready.");
        }
        return;
      }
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
            ) : format === "iframe" ? (
              <CodeXml className="size-4" />
            ) : (
              <Film className="size-4" />
            )}
            Export animation
          </DialogTitle>
          <DialogDescription>
            {selectedIds.length > 0 && framing === "selection"
              ? `Exporting ${selectedIds.length} selected ${selectedIds.length === 1 ? "object" : "objects"} with a tight bounding box.`
              : "Render the whole animation in your browser. The canvas grid and editor controls stay out of the file."}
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
                <SelectItem value="iframe">Embed · iframe</SelectItem>
              </SelectContent>
            </Select>
          </Label>
          <Label className="property-field">
            <span>Framing</span>
            <Select
              value={framing}
              onValueChange={(value) => setFraming(value as ExportFraming)}
              disabled={!!progress}
            >
              <SelectTrigger aria-label="Export framing">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {selectedIds.length > 0 && (
                  <SelectItem value="selection">
                    Selected {selectedIds.length === 1 ? "object" : "objects"} ·
                    tight fit
                  </SelectItem>
                )}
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
        {iframeResult && (
          <div className="space-y-2">
            <Label className="property-field">
              <span>Embed code</span>
              <Textarea
                aria-label="iframe embed code"
                readOnly
                rows={3}
                value={iframeResult.code}
                onFocus={(e) => e.currentTarget.select()}
              />
            </Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(iframeResult.code);
                  setCopied(true);
                  toast.success("iframe embed code copied.");
                }}
              >
                {copied ? (
                  <Check className="size-3" />
                ) : (
                  <Copy className="size-3" />
                )}
                {copied ? "Copied" : "Copy iframe"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  download(iframeResult.blob, `${doc.name || "Untitled"}.html`);
                  toast.success("HTML embed downloaded.");
                }}
              >
                <Download className="size-3" />
                Download .html
              </Button>
            </div>
          </div>
        )}
        {doc.background === "transparent" &&
          (format === "mp4" || format === "webm") && (
            <p className="property-hint">
              Video uses a white background. Choose PNG or GIF to preserve
              transparency.
            </p>
          )}
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={close}>
            {progress ? "Cancel export" : iframeResult ? "Done" : "Cancel"}
          </Button>
          <Button size="sm" onClick={start} disabled={!!progress}>
            {progress ? (
              <LoaderCircle className="size-3 animate-spin" />
            ) : (
              <Download className="size-3" />
            )}
            {progress
              ? "Exporting…"
              : format === "iframe"
                ? "Generate iframe"
                : `Export ${format.toUpperCase()}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
