import { useEffect, useRef, useState } from "react";
import type React from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  ChevronDown,
  CodeXml,
  HelpCircle,
  Image,
  Maximize2,
  Minus,
  Plus,
  Redo2,
  Settings2,
  Spline,
  Undo2,
  X,
  FilePlus2,
  Film,
  FileImage,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/sonner";
import { IconButton } from "@/components/editor/icon-button";
import { Inspector } from "@/components/editor/inspector";
import { ColorPicker } from "@/components/editor/color-picker";
import { ExportDialog } from "@/components/editor/export-dialog";
import type { ExportFormat } from "./export";
import { ShapeHandles } from "@/components/editor/shape-handles";
import { normalizedVertices, shapePreset } from "./shapes";
import { ToolDock } from "@/components/editor/tool-dock";
import { Timeline } from "@/components/editor/timeline";
import { createEngine, ensureSceneFonts, type Engine } from "./engine";
import {
  animationEnd,
  loadDocument,
  newItem,
  validateDocument,
  type Document,
  type Item,
  type Kind,
  type Point,
  type ShapeKind,
} from "./model";
import {
  fitCamera,
  itemBounds,
  resizeItem,
  screenToWorld,
  zoomAt,
  type Camera,
  type Viewport,
} from "./viewport";

export default function App() {
  const [doc, setDoc] = useState(loadDocument),
    [selectedIds, setSelectedIds] = useState<string[]>([]),
    [marquee, setMarquee] = useState<{
      x: number;
      y: number;
      width: number;
      height: number;
    } | null>(null),
    [frame, setFrame] = useState(105),
    [playing, setPlaying] = useState(false),
    [loop, setLoop] = useState(false),
    [saved, setSaved] = useState(true),
    [error, setError] = useState("");
  const [engineReady, setEngineReady] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat | null>(null);
  const [mobilePanel, setMobilePanel] = useState<"appearance" | "animation">(
    "appearance",
  );
  const [renderDoc, setRenderDoc] = useState(doc);
  const [camera, setCamera] = useState<Camera>({ x: 0, y: -15, zoom: 0.85 }),
    [viewport, setViewport] = useState<Viewport>({
      width: window.innerWidth,
      height: window.innerHeight,
    });
  const [tool, setTool] = useState<"select" | "hand">("select"),
    [spaceHeld, setSpaceHeld] = useState(false),
    [panning, setPanning] = useState(false),
    [grid, setGrid] = useState(true),
    [timelineExpanded, setTimelineExpanded] = useState(false),
    [help, setHelp] = useState(false);
  const host = useRef<HTMLDivElement>(null),
    surface = useRef<HTMLDivElement>(null),
    engine = useRef<Engine | null>(null),
    file = useRef<HTMLInputElement>(null),
    past = useRef<Document[]>([]),
    future = useRef<Document[]>([]),
    [, refreshHistory] = useState(0);
  const frameRef = useRef(frame),
    loopRef = useRef(loop),
    playingRef = useRef(playing),
    cameraRef = useRef(camera),
    viewportRef = useRef(viewport),
    spacePanned = useRef(false),
    spaceDown = useRef(false);
  frameRef.current = frame;
  loopRef.current = loop;
  playingRef.current = playing;
  cameraRef.current = camera;
  viewportRef.current = viewport;
  const selected = selectedIds.length === 1 ? selectedIds[0] : null;
  const setSelected = (id: string | null) => setSelectedIds(id ? [id] : []);
  const item = doc.items.find((i) => i.id === selected);
  function commit(next: Document) {
    past.current = [...past.current.slice(-49), doc];
    future.current = [];
    setDoc(next);
    setRenderDoc(next);
    setEngineReady(false);
    setSaved(false);
    refreshHistory((v) => v + 1);
    setPlaying(false);
  }
  function update(patch: Partial<Item>) {
    if (item)
      commit({
        ...doc,
        duration: Math.max(doc.duration, animationEnd({ ...item, ...patch })),
        items: doc.items.map((i) =>
          i.id === item.id ? { ...i, ...patch } : i,
        ),
      });
  }
  function undo() {
    const next = past.current.pop();
    if (next) {
      future.current.push(doc);
      setDoc(next);
      setRenderDoc(next);
      setEngineReady(false);
      setSaved(false);
      refreshHistory((v) => v + 1);
      setPlaying(false);
    }
  }
  function redo() {
    const next = future.current.pop();
    if (next) {
      past.current.push(doc);
      setDoc(next);
      setRenderDoc(next);
      setEngineReady(false);
      setSaved(false);
      refreshHistory((v) => v + 1);
      setPlaying(false);
    }
  }
  function seek(f: number) {
    setPlaying(false);
    engine.current?.player.togglePlayback(false);
    const bounded = Math.max(0, Math.min(Math.round(f), doc.duration * 30 - 1));
    setFrame(bounded);
    engine.current?.player.requestSeek(bounded);
  }
  function togglePlay() {
    if (!playing && frame >= doc.duration * 30 - 2)
      engine.current?.player.requestSeek(0);
    setPlaying(!playing);
  }
  function add(kind: Kind, shape?: ShapeKind) {
    const c = cameraRef.current;
    const base = newItem(kind);
    const added = {
      ...base,
      ...(shape ? shapePreset(shape) : {}),
      x: Math.round(-c.x / c.zoom),
      y: Math.round(-c.y / c.zoom),
      animations: base.animations.map((a) => ({
        ...a,
        duration: Math.min(a.duration, doc.duration),
      })),
    };
    commit({ ...doc, items: [...doc.items, added] });
    setSelected(added.id);
    setTool("select");
    seek(Math.max(frame, 45));
  }
  function remove() {
    if (selectedIds.length > 0) {
      const removeSet = new Set(selectedIds);
      commit({ ...doc, items: doc.items.filter((i) => !removeSet.has(i.id)) });
      setSelectedIds([]);
    }
  }
  function duplicate() {
    const targets = doc.items.filter((i) => selectedIds.includes(i.id));
    if (targets.length > 0) {
      const copies = targets.map((t) => ({
        ...t,
        id: crypto.randomUUID(),
        x: t.x + 30,
        y: t.y + 30,
      }));
      commit({ ...doc, items: [...doc.items, ...copies] });
      setSelectedIds(copies.map((c) => c.id));
    }
  }
  function newProject() {
    commit({ ...doc, name: "Untitled animation", items: [] });
    setSelected(null);
    seek(0);
    setCamera({ x: 0, y: 0, zoom: 1 });
  }
  function focusObject(id: string) {
    const i = doc.items.find((i) => i.id === id);
    setSelected(id);
    setTool("select");
    if (i) setCamera((c) => ({ ...c, x: -i.x * c.zoom, y: -i.y * c.zoom }));
  }
  function fit() {
    setCamera(fitCamera(doc.items, viewportRef.current));
  }
  function zoomTo(zoom: number) {
    setCamera((c) =>
      zoomAt(c, zoom, [viewport.width / 2, viewport.height / 2], viewport),
    );
  }
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setViewport((previous) => {
        const width = Math.round(entry.contentRect.width),
          height = Math.round(entry.contentRect.height);
        return previous.width === width && previous.height === height
          ? previous
          : { width, height };
      }),
    );
    if (surface.current) observer.observe(surface.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!host.current) return;
      setError("");
      try {
        await ensureSceneFonts(renderDoc);
        if (cancelled || !host.current) return;
        const current = createEngine(
          renderDoc,
          host.current,
          Math.min(frameRef.current, renderDoc.duration * 30 - 1),
          setFrame,
          setError,
          viewport,
          cameraRef.current,
          () => setEngineReady(true),
        );
        engine.current = current;
        current.player.toggleLoop(loopRef.current);
        current.player.onStateChanged.subscribe(
          (s) => setPlaying(!s.paused),
          false,
        );
        current.player.togglePlayback(playingRef.current);
      } catch (e) {
        setError(String(e));
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      engine.current?.dispose();
      engine.current = null;
      setEngineReady(false);
    };
  }, [renderDoc, viewport]);
  useEffect(() => {
    if (gesture.current?.type !== "object") setRenderDoc(doc);
  }, [doc]);
  useEffect(() => {
    engine.current?.setCamera(camera);
  }, [camera]);
  useEffect(() => {
    engine.current?.player.togglePlayback(playing);
  }, [playing]);
  useEffect(() => {
    engine.current?.player.toggleLoop(loop);
  }, [loop]);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem("animill-project", JSON.stringify(doc));
        setSaved(true);
      } catch {
        toast.error("Browser storage is full. Export your project to save it.");
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [doc]);
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    function wheel(e: WheelEvent) {
      e.preventDefault();
      const multiplier =
        e.deltaMode === 1
          ? 16
          : e.deltaMode === 2
            ? viewportRef.current.height
            : 1;
      const dx = e.deltaX * multiplier,
        dy = e.deltaY * multiplier;
      if (e.ctrlKey || e.metaKey) {
        const rect = element!.getBoundingClientRect();
        setCamera((c) =>
          zoomAt(
            c,
            c.zoom * Math.exp(-dy * 0.01),
            [e.clientX - rect.left, e.clientY - rect.top],
            viewportRef.current,
          ),
        );
      } else setCamera((c) => ({ ...c, x: c.x - dx, y: c.y - dy }));
    }
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, []);
  useEffect(() => {
    function isEditing(target: EventTarget | null) {
      return (
        target instanceof HTMLElement &&
        !!target.closest(
          'input,textarea,select,[role="dialog"],[role="menu"],[role="listbox"],[contenteditable="true"]',
        )
      );
    }
    function down(e: KeyboardEvent) {
      if (help || isEditing(e.target)) return;
      if (e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) {
          spaceDown.current = true;
          spacePanned.current = false;
          setSpaceHeld(true);
        }
        return;
      }
      if (e.key === "?") setHelp(true);
      if (e.key === "Escape") {
        setSelected(null);
        setTool("select");
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        remove();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "1") add("code");
      if (e.key === "2") add("latex");
      if (e.key === "3") add("bezier");
      if (e.key === "4") add("text");
      if (e.key === "5") add("shape");
      if (e.key.toLowerCase() === "h") setTool("hand");
      if (e.key.toLowerCase() === "v") setTool("select");
      if (e.key === "f") fit();
    }
    function up(e: KeyboardEvent) {
      if (e.code === "Space" && spaceDown.current) {
        e.preventDefault();
        spaceDown.current = false;
        setSpaceHeld(false);
        if (!spacePanned.current) togglePlay();
      }
    }
    function blur() {
      spaceDown.current = false;
      setSpaceHeld(false);
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  });
  function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportProject() {
    download(
      new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }),
      `${doc.name || "Untitled"}.animill.json`,
    );
    toast.success("Project exported.");
  }
  function openExport(format: ExportFormat) {
    setPlaying(false);
    setExportFormat(format);
  }
  function exportPNG() {
    engine.current?.snapshot().toBlob((blob) => {
      if (blob) {
        download(blob, "animill-canvas.png");
        toast.success("Current view saved as PNG.");
      }
    });
  }
  async function importProject(e: React.ChangeEvent<HTMLInputElement>) {
    try {
      const f = e.target.files?.[0];
      if (!f) return;
      if (f.size > 2e6) throw Error("Project files must be smaller than 2 MB.");
      const imported = validateDocument(JSON.parse(await f.text()));
      commit(imported);
      setSelected(null);
      setCamera(fitCamera(imported.items, viewport));
      seek(Math.min(imported.duration * 30 - 1, 105));
      toast.success("Project imported.");
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not import this project.",
      );
    } finally {
      e.target.value = "";
    }
  }
  const gesture = useRef<
    | (
        | { type: "pan"; pointer: number; start: Point; camera: Camera }
        | {
            type: "marquee";
            pointer: number;
            start: Point;
            additive: boolean;
            initial: string[];
          }
        | {
            type: "object";
            pointer: number;
            id: string;
            ids: string[];
            start: Point;
            positions: Record<string, Point>;
            point?: number;
            corner?: number;
            vertex?: number;
            vertexBase?: Item;
            before: Document;
          }
      )
    | null
  >(null);
  function localPoint(e: React.PointerEvent): Point {
    const rect = surface.current!.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }
  function startCanvasPointer(e: React.PointerEvent) {
    if (e.button !== 0 && e.button !== 1) return;
    if (tool === "hand" || spaceDown.current || e.button === 1) {
      startPan(e);
      return;
    }
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const start = screenToWorld(localPoint(e), cameraRef.current, viewport);
    gesture.current = {
      type: "marquee",
      pointer: e.pointerId,
      start,
      additive: e.shiftKey,
      initial: selectedIds,
    };
    setMarquee({ x: start[0], y: start[1], width: 0, height: 0 });
    if (!e.shiftKey) setSelectedIds([]);
  }
  function startPan(e: React.PointerEvent) {
    if (e.button !== 0 && e.button !== 1) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = {
      type: "pan",
      pointer: e.pointerId,
      start: localPoint(e),
      camera: cameraRef.current,
    };
    setPanning(true);
    if (!spaceDown.current && tool === "select") setSelectedIds([]);
  }
  function startDrag(
    e: React.PointerEvent,
    i: Item,
    point?: number,
    corner?: number,
    vertex?: number,
  ) {
    if (e.button !== 0 && e.button !== 1) return;
    e.stopPropagation();
    if (tool === "hand" || spaceDown.current || e.button === 1) {
      startPan(e);
      return;
    }
    e.preventDefault();
    if (vertex !== undefined) surface.current!.setPointerCapture(e.pointerId);
    else e.currentTarget.setPointerCapture(e.pointerId);
    let activeIds: string[];
    if (
      e.shiftKey &&
      point === undefined &&
      corner === undefined &&
      vertex === undefined
    ) {
      activeIds = selectedIds.includes(i.id)
        ? selectedIds.filter((id) => id !== i.id)
        : [...selectedIds, i.id];
      setSelectedIds(activeIds);
    } else if (
      selectedIds.includes(i.id) &&
      point === undefined &&
      corner === undefined &&
      vertex === undefined
    ) {
      activeIds = selectedIds;
    } else {
      activeIds = [i.id];
      setSelectedIds(activeIds);
    }
    setPlaying(false);
    const positions: Record<string, Point> = {};
    for (const entry of doc.items) {
      if (activeIds.includes(entry.id))
        positions[entry.id] = [entry.x, entry.y];
    }
    gesture.current = {
      type: "object",
      pointer: e.pointerId,
      id: i.id,
      ids: activeIds,
      start: screenToWorld(localPoint(e), cameraRef.current, viewport),
      positions,
      point,
      corner,
      vertex,
      vertexBase: vertex !== undefined ? i : undefined,
      before: doc,
    };
  }
  function insertVertex(
    e: React.PointerEvent,
    item: Item,
    edge: number,
    point: Point,
  ) {
    const vertices = [...normalizedVertices(item)];
    if (vertices.length >= 128) return;
    vertices.splice(edge + 1, 0, [
      point[0] / item.width,
      point[1] / item.height,
    ]);
    const changed = { ...item, vertices };
    startDrag(e, changed, undefined, undefined, edge + 1);
    engine.current?.updateItem(changed);
    setSaved(false);
    setDoc((previous) => ({
      ...previous,
      items: previous.items.map((i) => (i.id === item.id ? changed : i)),
    }));
  }
  function movePointer(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    const local = localPoint(e);
    if (g.type === "pan") {
      const dx = local[0] - g.start[0],
        dy = local[1] - g.start[1];
      if (Math.abs(dx) + Math.abs(dy) > 3) spacePanned.current = true;
      setCamera({ ...g.camera, x: g.camera.x + dx, y: g.camera.y + dy });
      return;
    }
    const p = screenToWorld(local, cameraRef.current, viewport);
    if (g.type === "marquee") {
      const x = Math.min(g.start[0], p[0]),
        y = Math.min(g.start[1], p[1]),
        width = Math.abs(p[0] - g.start[0]),
        height = Math.abs(p[1] - g.start[1]);
      setMarquee({ x, y, width, height });
      const hits = doc.items
        .filter((entry) => !entry.hidden)
        .filter((entry) => {
          const b = itemBounds(entry);
          const left = entry.x + b.x,
            right = left + b.width,
            top = entry.y + b.y,
            bottom = top + b.height;
          return (
            right >= x && left <= x + width && bottom >= y && top <= y + height
          );
        })
        .map((entry) => entry.id);
      setSelectedIds(
        g.additive ? Array.from(new Set([...g.initial, ...hits])) : hits,
      );
      return;
    }
    setSaved(false);
    if (
      g.corner !== undefined ||
      g.point !== undefined ||
      g.vertex !== undefined
    ) {
      const original =
        g.vertexBase ?? g.before.items.find((i) => i.id === g.id)!;
      let moved = { ...original };
      if (g.corner !== undefined) {
        moved = resizeItem(original, g.corner, [
          p[0] - g.start[0],
          p[1] - g.start[1],
        ]);
      } else if (g.vertex !== undefined) {
        moved.vertices = [...normalizedVertices(original)];
        moved.vertices[g.vertex] = [
          Math.max(
            -100,
            Math.min(
              100,
              (p[0] - original.x) / original.scale / original.width,
            ),
          ),
          Math.max(
            -100,
            Math.min(
              100,
              (p[1] - original.y) / original.scale / original.height,
            ),
          ),
        ];
      } else if (g.point !== undefined) {
        moved.points = [...original.points];
        moved.points[g.point] = [
          Math.round((p[0] - original.x) / original.scale),
          Math.round((p[1] - original.y) / original.scale),
        ];
      }
      engine.current?.updateItem(moved);
      setDoc((prev) => ({
        ...prev,
        items: prev.items.map((i) => (i.id === g.id ? moved : i)),
      }));
      return;
    }
    const dx = Math.round(p[0] - g.start[0]),
      dy = Math.round(p[1] - g.start[1]);
    const idSet = new Set(g.ids);
    setDoc((prev) => ({
      ...prev,
      items: prev.items.map((i) => {
        if (!idSet.has(i.id)) return i;
        const base = g.positions[i.id] ?? [i.x, i.y];
        const moved = { ...i, x: base[0] + dx, y: base[1] + dy };
        engine.current?.updateItem(moved);
        return moved;
      }),
    }));
  }

  function endPointer(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    if (g.type === "marquee") {
      gesture.current = null;
      setMarquee(null);
      return;
    }
    if (g.type === "object" && g.before !== doc) {
      past.current = [...past.current.slice(-49), g.before];
      future.current = [];
      refreshHistory((v) => v + 1);
    }
    gesture.current = null;
    setRenderDoc(doc);
    setPanning(false);
  }
  const zoom = Math.round(camera.zoom * 100);
  return (
    <TooltipProvider delayDuration={350}>
      <div
        className={
          "editor-app mobile-panel-" +
          mobilePanel +
          (timelineExpanded ? " timeline-open" : "")
        }
      >
        <div
          ref={surface}
          className={
            "infinite-canvas " +
            (spaceHeld || tool === "hand" ? "pan-tool " : "") +
            (panning ? "panning" : "")
          }
          data-testid="infinite-canvas"
          data-camera-x={camera.x}
          data-camera-y={camera.y}
          data-zoom={camera.zoom}
          style={{
            backgroundColor: doc.background,
            backgroundImage: grid
              ? "radial-gradient(circle, #d4d4d4 0.8px, transparent 0.8px)"
              : "none",
            backgroundSize: `${24 * camera.zoom}px ${24 * camera.zoom}px`,
            backgroundPosition: `${viewport.width / 2 + camera.x}px ${viewport.height / 2 + camera.y}px`,
          }}
          onPointerDown={startCanvasPointer}
          onPointerMove={movePointer}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
        >
          <div className="motion-host" ref={host} />
          <svg
            className="selection-overlay"
            width={viewport.width}
            height={viewport.height}
            aria-label="Canvas objects"
          >
            <g
              transform={`translate(${viewport.width / 2 + camera.x},${viewport.height / 2 + camera.y}) scale(${camera.zoom})`}
            >
              {doc.items
                .filter((i) => !i.hidden)
                .map((i) => {
                  const natural = itemBounds(i);
                  const padding = i.kind === "shape" ? 8 / camera.zoom : 0;
                  const b = {
                      x: natural.x - padding,
                      y: natural.y - padding,
                      width: natural.width + padding * 2,
                      height: natural.height + padding * 2,
                    },
                    active = selectedIds.includes(i.id),
                    singleActive = selectedIds.length === 1 && active;
                  return (
                    <g
                      key={i.id}
                      transform={`translate(${i.x},${i.y})`}
                      data-object-id={i.id}
                    >
                      <rect
                        {...b}
                        rx={5 / camera.zoom}
                        className={"object-hit " + (active ? "selected" : "")}
                        onPointerDown={(e) => startDrag(e, i)}
                        style={{ strokeWidth: 1 / camera.zoom }}
                      />
                      {singleActive && (
                        <>
                          {[
                            [b.x, b.y],
                            [b.x + b.width, b.y],
                            [b.x, b.y + b.height],
                            [b.x + b.width, b.y + b.height],
                          ].map(([x, y], j) => (
                            <rect
                              key={j}
                              className={"selection-corner corner-" + j}
                              aria-label={`Resize ${["top left", "top right", "bottom left", "bottom right"][j]}`}
                              onPointerDown={(e) =>
                                startDrag(e, i, undefined, j)
                              }
                              x={x - 4 / camera.zoom}
                              y={y - 4 / camera.zoom}
                              width={8 / camera.zoom}
                              height={8 / camera.zoom}
                              style={{ strokeWidth: 1 / camera.zoom }}
                            />
                          ))}
                          {i.kind === "shape" && (
                            <ShapeHandles
                              item={i}
                              zoom={camera.zoom}
                              onVertex={(e, index) =>
                                startDrag(e, i, undefined, undefined, index)
                              }
                              onInsert={(e, edge, point) =>
                                insertVertex(e, i, edge, point)
                              }
                            />
                          )}
                          {i.kind === "bezier" && (
                            <g
                              className="handles"
                              transform={`scale(${i.scale})`}
                            >
                              <line
                                x1={i.points[0][0]}
                                y1={i.points[0][1]}
                                x2={i.points[1][0]}
                                y2={i.points[1][1]}
                                vectorEffect="non-scaling-stroke"
                              />
                              <line
                                x1={i.points[2][0]}
                                y1={i.points[2][1]}
                                x2={i.points[3][0]}
                                y2={i.points[3][1]}
                                vectorEffect="non-scaling-stroke"
                              />
                              {i.points.map((p, j) => (
                                <circle
                                  key={j}
                                  cx={p[0]}
                                  cy={p[1]}
                                  r={5 / (camera.zoom * i.scale)}
                                  vectorEffect="non-scaling-stroke"
                                  onPointerDown={(e) => startDrag(e, i, j)}
                                />
                              ))}
                            </g>
                          )}
                        </>
                      )}
                    </g>
                  );
                })}
              {marquee && (
                <rect
                  className="selection-marquee"
                  x={marquee.x}
                  y={marquee.y}
                  width={marquee.width}
                  height={marquee.height}
                  style={{ strokeWidth: 1 / camera.zoom }}
                />
              )}
            </g>
          </svg>
        </div>
        <Card className="floating-panel project-bar">
          <span className="brand-mark">
            <Spline className="size-[21px]" />
          </span>
          <Separator orientation="vertical" className="!h-5" />
          <Input
            aria-label="Project name"
            className="project-name"
            value={doc.name}
            onChange={(e) => commit({ ...doc, name: e.target.value })}
          />
          <span
            className={"save-indicator " + (saved ? "saved" : "")}
            title={saved ? "Saved locally" : "Saving…"}
            aria-label={saved ? "Saved locally" : "Saving"}
          >
            <Check className="size-3" />
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Project options"
                className="editor-icon"
              >
                <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={12}>
              <DropdownMenuItem onClick={newProject}>
                <FilePlus2 />
                New blank project
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => file.current?.click()}>
                <ArrowUpFromLine />
                Open project file
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={exportProject}>
                <ArrowDownToLine />
                Export project
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openExport("gif")}>
                <FileImage />
                Export animated GIF
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openExport("webm")}>
                <Film />
                Export video
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openExport("iframe")}>
                <CodeXml />
                Export iframe
              </DropdownMenuItem>
              <DropdownMenuItem disabled={!engineReady} onClick={exportPNG}>
                <Image />
                Save current view as PNG
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Card>
        <Card className="floating-panel action-bar">
          <IconButton
            label="Undo (⌘Z)"
            disabled={!past.current.length}
            onClick={undo}
          >
            <Undo2 />
          </IconButton>
          <IconButton
            label="Redo (⌘⇧Z)"
            disabled={!future.current.length}
            onClick={redo}
          >
            <Redo2 />
          </IconButton>
          <Separator orientation="vertical" className="!h-5 mx-1" />
          <IconButton
            label="Import project"
            onClick={() => file.current?.click()}
          >
            <ArrowUpFromLine />
          </IconButton>
          <IconButton label="Export project" onClick={exportProject}>
            <ArrowDownToLine />
          </IconButton>
          <IconButton
            label="Export PNG"
            disabled={!engineReady}
            onClick={exportPNG}
          >
            <Image />
          </IconButton>
          <IconButton label="Export GIF" onClick={() => openExport("gif")}>
            <FileImage />
          </IconButton>
          <IconButton label="Export video" onClick={() => openExport("webm")}>
            <Film />
          </IconButton>
          <IconButton
            label="Export iframe"
            onClick={() => openExport("iframe")}
          >
            <CodeXml />
          </IconButton>
        </Card>
        <Input
          hidden
          className="hidden"
          ref={file}
          type="file"
          accept=".json"
          onChange={importProject}
        />
        <ToolDock
          tool={tool}
          setTool={setTool}
          onAdd={add}
          onAddShape={(shape) => add("shape", shape)}
          items={doc.items}
          selected={selected}
          onSelect={focusObject}
          onHide={(i) =>
            commit({
              ...doc,
              items: doc.items.map((n) =>
                n.id === i.id ? { ...n, hidden: !n.hidden } : n,
              ),
            })
          }
        />
        {item && (
          <Card className="floating-panel mobile-inspector-tabs">
            <Button
              variant="ghost"
              size="sm"
              className={mobilePanel === "appearance" ? "active" : ""}
              onClick={() => setMobilePanel("appearance")}
            >
              Appearance
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={mobilePanel === "animation" ? "active" : ""}
              onClick={() => setMobilePanel("animation")}
            >
              Animation
            </Button>
          </Card>
        )}
        {item && (
          <Inspector
            section="appearance"
            item={item}
            update={update}
            onClose={() => setSelected(null)}
            onDuplicate={duplicate}
            onDelete={remove}
            onPreview={(start) => {
              const target = Math.round(
                (start ?? Math.min(0, ...item.animations.map((a) => a.start))) *
                  30,
              );
              frameRef.current = target;
              setFrame(target);
              engine.current?.player.requestSeek(target);
              setPlaying(true);
            }}
          />
        )}
        {item && (
          <Inspector
            section="animation"
            item={item}
            update={update}
            onClose={() => setSelected(null)}
            onDuplicate={duplicate}
            onDelete={remove}
            onPreview={(start) => {
              const target = Math.round(
                (start ?? Math.min(0, ...item.animations.map((a) => a.start))) *
                  30,
              );
              frameRef.current = target;
              setFrame(target);
              engine.current?.player.requestSeek(target);
              setPlaying(true);
            }}
          />
        )}
        {doc.items.length === 0 && (
          <div className="empty-canvas">
            <span className="empty-spark">✦</span>
            <h1>A little space for a big idea.</h1>
            <p>
              Add text, a shape, code, an equation, or a curve.
              <br />
              There’s room for whatever comes next.
            </p>
            <span className="empty-shortcuts">
              <kbd>1</kbd> Code <kbd>2</kbd> LaTeX <kbd>3</kbd> Curve
            </span>
          </div>
        )}
        {!item && doc.items.length > 0 && (
          <div className="canvas-heading">
            <span>ANIMILL</span>
            <span className="heading-divider" />A little idea, in motion.
          </div>
        )}
        <Card className="floating-panel view-bar">
          <IconButton
            label="Zoom out"
            disabled={camera.zoom <= 0.1}
            onClick={() => zoomTo(camera.zoom / 1.2)}
          >
            <Minus />
          </IconButton>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="zoom-value"
                aria-label="Zoom level"
              >
                {zoom}%<ChevronDown className="size-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" sideOffset={12}>
              {[25, 50, 75, 100, 150, 200].map((n) => (
                <DropdownMenuItem key={n} onClick={() => zoomTo(n / 100)}>
                  {n}%
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={fit}>
                <Maximize2 />
                Fit all objects
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <IconButton
            label="Zoom in"
            disabled={camera.zoom >= 3}
            onClick={() => zoomTo(camera.zoom * 1.2)}
          >
            <Plus />
          </IconButton>
          <Separator orientation="vertical" className="!h-5 mx-1" />
          <IconButton label="Fit all objects (F)" onClick={fit}>
            <Maximize2 />
          </IconButton>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="editor-icon"
                aria-label="Canvas settings"
              >
                <Settings2 />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              side="top"
              align="start"
              sideOffset={14}
              className="w-60 p-4"
            >
              <div className="popover-heading !p-0 !mb-4">Canvas settings</div>
              <Label className="flex justify-between text-xs">
                Dot grid
                <Switch
                  aria-label="Dot grid"
                  checked={grid}
                  onCheckedChange={setGrid}
                />
              </Label>
              <Separator className="my-4" />
              <Label className="property-field">
                <span>Background</span>
                <div className="flex items-center gap-3">
                  <ColorPicker
                    label="Canvas background"
                    value={doc.background}
                    onChange={(background) => commit({ ...doc, background })}
                  />
                  <span className="font-mono text-xs text-muted-foreground">
                    {doc.background.toUpperCase()}
                  </span>
                </div>
              </Label>
              <p className="property-hint mt-4">
                An infinite canvas. No edges, no slides.
              </p>
            </PopoverContent>
          </Popover>
        </Card>
        <Timeline
          doc={doc}
          frame={frame}
          playing={playing}
          loop={loop}
          expanded={timelineExpanded}
          setExpanded={setTimelineExpanded}
          onPlay={togglePlay}
          onSeek={seek}
          onLoop={setLoop}
          onDuration={(duration) => commit({ ...doc, duration })}
          selected={selected}
          onSelect={focusObject}
        />
        <div className="canvas-hints">
          <span>
            Scroll to pan <span>·</span> ⌘ / Ctrl + scroll to zoom
          </span>
          <Card className="floating-panel help-button">
            <IconButton
              label="Help and shortcuts"
              onClick={() => setHelp(true)}
            >
              <HelpCircle />
            </IconButton>
          </Card>
        </div>
        {error && (
          <Card className="floating-panel render-error" role="alert">
            <div>
              <strong>Something needs a small fix</strong>
              <p>{error}</p>
            </div>
            <Button variant="outline" size="sm" onClick={undo}>
              Undo change
            </Button>
            <IconButton label="Dismiss error" onClick={() => setError("")}>
              <X />
            </IconButton>
          </Card>
        )}
        <Dialog open={help} onOpenChange={setHelp}>
          <DialogContent className="help-modal">
            <DialogHeader>
              <span className="brand-mark mb-3">
                <Spline />
              </span>
              <DialogTitle>A little idea, in motion.</DialogTitle>
              <DialogDescription>
                Add code, a LaTeX formula, or a Bézier curve. Place it anywhere
                on the infinite canvas, add timed effects, and press play.
              </DialogDescription>
            </DialogHeader>
            {[
              ["1 / 2 / 3 / 4 / 5", "Code / LaTeX / curve / text / shape"],
              ["V / H", "Select / pan tool"],
              ["Space + drag", "Pan the canvas"],
              ["Tap Space", "Play or pause"],
              ["⌘ / Ctrl + scroll", "Zoom around the pointer"],
              ["F", "Fit all objects"],
              ["Delete", "Remove selected object"],
              ["⌘ / Ctrl + Z", "Undo"],
              ["⌘ / Ctrl + Shift + Z", "Redo"],
            ].map(([key, label]) => (
              <div className="shortcut" key={key}>
                <span>{label}</span>
                <kbd>{key}</kbd>
              </div>
            ))}
            <p className="property-hint">
              Projects save in this browser. Export a project file to keep a
              backup. PNG export captures your current view. Code is displayed
              as text, never executed.
            </p>
            <Button onClick={() => setHelp(false)}>Let’s make something</Button>
          </DialogContent>
        </Dialog>
        <ExportDialog
          format={exportFormat}
          onClose={() => setExportFormat(null)}
          doc={doc}
          viewport={viewport}
          camera={camera}
          selectedIds={selectedIds}
          download={download}
        />
        <Toaster position="top-center" />
      </div>
    </TooltipProvider>
  );
}
