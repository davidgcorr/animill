import { useEffect, useRef, useState } from "react";
import type React from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Eye,
  EyeOff,
  HelpCircle,
  Maximize2,
  MousePointer2,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  SkipBack,
  Spline,
  SquareFunction,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { createEngine, type Engine } from "./engine";
import {
  colors,
  loadDocument,
  newItem,
  validateDocument,
  type Document,
  type Item,
  type Kind,
  type Point,
} from "./model";
const icons = { code: Code2, latex: SquareFunction, bezier: Spline };
export default function App() {
  const [doc, setDoc] = useState(loadDocument);
  const [selected, setSelected] = useState<string | null>(null);
  const [frame, setFrame] = useState(105);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [grid, setGrid] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [help, setHelp] = useState(false);
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(true);
  const host = useRef<HTMLDivElement>(null),
    stageBox = useRef<HTMLDivElement>(null),
    engine = useRef<Engine | null>(null),
    frameRef = useRef(frame),
    loopRef = useRef(loop),
    file = useRef<HTMLInputElement>(null),
    past = useRef<Document[]>([]),
    future = useRef<Document[]>([]),
    [historyVersion, setHistoryVersion] = useState(0);
  const item = doc.items.find((i) => i.id === selected);
  frameRef.current = frame;
  loopRef.current = loop;
  function commit(next: Document) {
    past.current = [...past.current.slice(-49), doc];
    future.current = [];
    setDoc(next);
    setSaved(false);
    setHistoryVersion((v) => v + 1);
    setPlaying(false);
  }
  function update(patch: Partial<Item>) {
    if (item)
      commit({
        ...doc,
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
      setHistoryVersion(historyVersion + 1);
      setPlaying(false);
    }
  }
  function redo() {
    const next = future.current.pop();
    if (next) {
      past.current.push(doc);
      setDoc(next);
      setHistoryVersion(historyVersion + 1);
      setPlaying(false);
    }
  }
  function add(kind: Kind) {
    const added = newItem(kind, doc.items.length);
    commit({ ...doc, items: [...doc.items, added] });
    setSelected(added.id);
    seek(Math.max(frame, 45));
  }
  function remove() {
    if (item) {
      commit({ ...doc, items: doc.items.filter((i) => i.id !== item.id) });
      setSelected(null);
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
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!host.current) return;
      setError("");
      try {
        const current = createEngine(
          doc,
          host.current,
          Math.min(frameRef.current, doc.duration * 30 - 1),
          setFrame,
          setError,
        );
        engine.current = current;
        current.player.toggleLoop(loopRef.current);
        current.player.onStateChanged.subscribe((s) => setPlaying(!s.paused));
      } catch (e) {
        setError(String(e));
      }
    }, 160);
    return () => {
      clearTimeout(timer);
      engine.current?.dispose();
      engine.current = null;
    };
  }, [doc]);
  useEffect(() => {
    engine.current?.player.togglePlayback(playing);
  }, [playing]);
  useEffect(() => {
    engine.current?.player.toggleLoop(loop);
  }, [loop, doc]);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem("animill-project", JSON.stringify(doc));
        setSaved(true);
      } catch {
        setNotice("Browser storage is full. Export your project to save it.");
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [doc]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 4000);
      return () => clearTimeout(t);
    }
  }, [notice]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (help) {
        if (e.key === "Escape") setHelp(false);
        return;
      }
      if ((e.target as HTMLElement).matches("input,textarea,select")) return;
      if (e.key === "?") setHelp(true);
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      }
      if (e.key === "Escape") setSelected(null);
      if (e.key === "Delete" || e.key === "Backspace") remove();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
      if (e.key === "1") add("code");
      if (e.key === "2") add("latex");
      if (e.key === "3") add("bezier");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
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
    setNotice("Project exported. Keep making things move.");
  }
  async function importProject(e: React.ChangeEvent<HTMLInputElement>) {
    try {
      const f = e.target.files?.[0];
      if (!f) return;
      if (f.size > 2e6) throw Error("Project files must be smaller than 2 MB.");
      const imported = validateDocument(JSON.parse(await f.text()));
      commit(imported);
      setSelected(null);
      seek(0);
      setNotice("Project imported.");
    } catch (e) {
      setNotice(
        e instanceof Error ? e.message : "Could not import this project.",
      );
    } finally {
      e.target.value = "";
    }
  }
  function pointFromEvent(e: React.PointerEvent): Point {
    const rect = stageBox.current!.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) / rect.width) * 1280 - 640,
      ((e.clientY - rect.top) / rect.height) * 720 - 360,
    ];
  }
  const drag = useRef<{
    id: string;
    start: Point;
    x: number;
    y: number;
    point?: number;
    before: Document;
  } | null>(null);
  function startDrag(e: React.PointerEvent, i: Item, point?: number) {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelected(i.id);
    setPlaying(false);
    drag.current = {
      id: i.id,
      start: pointFromEvent(e),
      x: i.x,
      y: i.y,
      point,
      before: doc,
    };
  }
  function moveDrag(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const p = pointFromEvent(e);
    setDoc((prev) => ({
      ...prev,
      items: prev.items.map((i) => {
        if (i.id !== d.id) return i;
        if (d.point !== undefined) {
          const points = [...i.points];
          points[d.point] = [Math.round(p[0] - i.x), Math.round(p[1] - i.y)];
          return { ...i, points };
        }
        return {
          ...i,
          x: Math.round(d.x + p[0] - d.start[0]),
          y: Math.round(d.y + p[1] - d.start[1]),
        };
      }),
    }));
  }
  function endDrag() {
    if (drag.current) {
      past.current.push(drag.current.before);
      future.current = [];
      drag.current = null;
      setHistoryVersion((v) => v + 1);
    }
  }
  const num = (
    label: string,
    value: number,
    onChange: (v: number) => void,
    min: number,
    max: number,
    step = 1,
  ) => (
    <label className="field">
      {label}
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
        }}
      />
    </label>
  );
  return (
    <div className="app">
      <header>
        <a className="brand" href="/" aria-label="Animill home">
          <span className="brand-mark">
            <Spline size={23} />
          </span>
          animill<span className="beta">BETA</span>
        </a>
        <div className="document-title">
          <input
            aria-label="Project name"
            value={doc.name}
            onChange={(e) => commit({ ...doc, name: e.target.value })}
          />
          <button
            className="icon-button"
            title="Project options"
            onClick={() => setMenu(!menu)}
          >
            <ChevronDown size={13} />
          </button>
          {menu && (
            <div className="project-menu">
              <button
                onClick={() => {
                  commit({ ...doc, name: "Untitled animation", items: [] });
                  setSelected(null);
                  seek(0);
                  setMenu(false);
                }}
              >
                <Plus size={14} />
                New blank project
              </button>
              <button
                onClick={() => {
                  file.current?.click();
                  setMenu(false);
                }}
              >
                <ArrowUpFromLine size={14} />
                Open project file
              </button>
              <button
                onClick={() => {
                  if (engine.current)
                    engine.current.canvas.toBlob((blob) => {
                      if (blob) download(blob, "animill-frame.png");
                    });
                  setMenu(false);
                }}
              >
                <ArrowDownToLine size={14} />
                Save current frame as PNG
              </button>
            </div>
          )}
        </div>
        <div className="header-right">
          <span className="save-state">
            <Check size={13} />
            {saved ? "Saved locally" : "Saving…"}
          </span>
          <button
            className="icon-button"
            title="Import project"
            onClick={() => file.current?.click()}
          >
            <ArrowUpFromLine size={17} />
          </button>
          <button className="export" onClick={exportProject}>
            <ArrowDownToLine size={15} />
            Export project
          </button>
        </div>
        <input
          hidden
          ref={file}
          type="file"
          accept=".json"
          onChange={importProject}
        />
      </header>
      <main>
        <aside className="left-panel">
          <div className="panel-heading">
            CREATE<span>A little idea, in motion.</span>
          </div>
          <div className="tools">
            {(["code", "latex", "bezier"] as Kind[]).map((kind, index) => {
              const Icon = icons[kind];
              return (
                <button
                  key={kind}
                  className="add-tool"
                  onClick={() => add(kind)}
                >
                  <span className={"tool-icon " + kind}>
                    <Icon size={20} />
                  </span>
                  <span>
                    {kind === "code"
                      ? "Code"
                      : kind === "latex"
                        ? "LaTeX"
                        : "Bézier curve"}
                    <small>
                      {kind === "code"
                        ? "Make your code tell a story"
                        : kind === "latex"
                          ? "Give your ideas a formula"
                          : "Connect the dots, beautifully"}
                    </small>
                  </span>
                  <kbd>{index + 1}</kbd>
                </button>
              );
            })}
          </div>
          <div className="layer-heading">
            SCENE<span>{doc.items.length} objects</span>
          </div>
          <div className="layers">
            {doc.items.length === 0 ? (
              <p className="empty-layers">
                Your canvas is ready.
                <br />
                Add something above.
              </p>
            ) : (
              [...doc.items].reverse().map((i) => {
                const Icon = icons[i.kind];
                return (
                  <div
                    className={"layer " + (selected === i.id ? "active" : "")}
                    key={i.id}
                  >
                    <button
                      className="layer-select"
                      onClick={() => setSelected(i.id)}
                    >
                      <Icon size={16} />
                      <span>{i.name}</span>
                    </button>
                    <button
                      className="icon-button"
                      title={i.hidden ? "Show object" : "Hide object"}
                      onClick={() =>
                        commit({
                          ...doc,
                          items: doc.items.map((n) =>
                            n.id === i.id ? { ...n, hidden: !n.hidden } : n,
                          ),
                        })
                      }
                    >
                      {i.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                );
              })
            )}
          </div>
          <div className="left-bottom">
            <span className="engine-dot" />
            Powered by Motion Canvas
            <button
              className="icon-button"
              title="Help and shortcuts"
              onClick={() => setHelp(true)}
            >
              <HelpCircle size={16} />
            </button>
          </div>
        </aside>
        <section className="workspace">
          <div className="workspace-top">
            <span>
              <span className="scene-dot" />
              Scene 01 <ChevronDown size={12} />
            </span>
            <span>
              1280 × 720 <span className="separator">/</span> 30 fps
            </span>
          </div>
          <div
            className={"canvas-area " + (grid ? "dotted" : "")}
            onClick={() => setSelected(null)}
          >
            <div className="canvas-caption">
              YOUR NEXT GREAT EXPLANATION STARTS HERE
            </div>
            <div className="artboard-wrap" style={{ width: `${zoom * 0.88}%` }}>
              <div
                className="artboard"
                ref={stageBox}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="motion-host" ref={host} />
                <svg
                  className="selection-overlay"
                  viewBox="0 0 1280 720"
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  onClick={() => setSelected(null)}
                >
                  {doc.items
                    .filter((i) => !i.hidden)
                    .map((i) => {
                      const w =
                        i.kind === "code"
                          ? Math.max(
                              ...i.content.split("\n").map((l) => l.length),
                            ) *
                              i.fontSize *
                              0.61 +
                            60
                          : i.kind === "latex"
                            ? Math.min(
                                800,
                                i.content.length * i.fontSize * 0.42,
                              )
                            : Math.max(...i.points.map((p) => p[0])) -
                              Math.min(...i.points.map((p) => p[0])) +
                              30;
                      const h =
                        i.kind === "code"
                          ? i.content.split("\n").length * i.fontSize * 1.5 + 50
                          : i.kind === "latex"
                            ? i.fontSize * 2
                            : Math.max(...i.points.map((p) => p[1])) -
                              Math.min(...i.points.map((p) => p[1])) +
                              30;
                      return (
                        <g
                          key={i.id}
                          transform={`translate(${i.x + 640},${i.y + 360})`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <rect
                            x={-w / 2}
                            y={-h / 2}
                            width={w}
                            height={h}
                            rx="5"
                            fill="transparent"
                            className={
                              selected === i.id
                                ? "object-hit selected"
                                : "object-hit"
                            }
                            onPointerDown={(e) => startDrag(e, i)}
                          />
                          {selected === i.id && i.kind === "bezier" && (
                            <g className="handles">
                              <line
                                x1={i.points[0][0]}
                                y1={i.points[0][1]}
                                x2={i.points[1][0]}
                                y2={i.points[1][1]}
                              />
                              <line
                                x1={i.points[2][0]}
                                y1={i.points[2][1]}
                                x2={i.points[3][0]}
                                y2={i.points[3][1]}
                              />
                              {i.points.map((p, j) => (
                                <circle
                                  key={j}
                                  cx={p[0]}
                                  cy={p[1]}
                                  r="7"
                                  onPointerDown={(e) => startDrag(e, i, j)}
                                />
                              ))}
                            </g>
                          )}
                        </g>
                      );
                    })}
                </svg>
                {error && (
                  <div className="render-error">
                    <strong>Something needs a small fix</strong>
                    <p>{error}</p>
                    <button onClick={undo}>Undo last change</button>
                  </div>
                )}
              </div>
              <div className="artboard-label">
                <span>Scene 01</span>
                <span>16:9</span>
              </div>
            </div>
            <div className="canvas-tip">
              <MousePointer2 size={13} />
              Select an object to make it yours<span>·</span>Space to play
            </div>
            <div className="canvas-controls">
              <div>
                <button
                  className="icon-button"
                  title="Undo (⌘Z)"
                  disabled={!past.current.length}
                  onClick={undo}
                >
                  <Undo2 size={17} />
                </button>
                <button
                  className="icon-button"
                  title="Redo (⌘⇧Z)"
                  disabled={!future.current.length}
                  onClick={redo}
                >
                  <Redo2 size={17} />
                </button>
              </div>
              <div>
                <button
                  className={"grid-button " + (grid ? "enabled" : "")}
                  title="Toggle grid"
                  onClick={() => setGrid(!grid)}
                >
                  ⠿
                </button>
                <button
                  className="zoom-button"
                  onClick={() =>
                    setZoom(zoom === 100 ? 75 : zoom === 75 ? 125 : 100)
                  }
                >
                  {zoom}%<ChevronDown size={12} />
                </button>
                <button
                  className="icon-button"
                  title="Fit canvas"
                  onClick={() => setZoom(100)}
                >
                  <Maximize2 size={15} />
                </button>
              </div>
            </div>
          </div>
          <div className="timeline">
            <div className="playback-bar">
              <div className="transport">
                <button
                  className="icon-button"
                  title="Back to start"
                  onClick={() => seek(0)}
                >
                  <SkipBack size={16} />
                </button>
                <button
                  className="play-button"
                  aria-label={playing ? "Pause" : "Play"}
                  onClick={togglePlay}
                >
                  {playing ? (
                    <Pause size={17} fill="currentColor" />
                  ) : (
                    <Play size={17} fill="currentColor" />
                  )}
                </button>
                <span className="timecode">
                  {(frame / 30).toFixed(2)}
                  <span>/ {doc.duration.toFixed(2)}s</span>
                </span>
              </div>
              <span className="timeline-title">
                A LITTLE MOTION GOES A LONG WAY
              </span>
              <div className="timeline-actions">
                <button
                  className={"icon-button " + (loop ? "on" : "")}
                  title="Toggle loop"
                  onClick={() => setLoop(!loop)}
                >
                  <RotateCcw size={15} />
                </button>
                <label>
                  Duration{" "}
                  <input
                    aria-label="Scene duration"
                    type="number"
                    min={Math.max(
                      1,
                      ...doc.items.map((i) => i.start + i.duration),
                    )}
                    max="60"
                    value={doc.duration}
                    onChange={(e) => {
                      const value = Number(e.target.value);
                      if (
                        value >=
                          Math.max(
                            1,
                            ...doc.items.map((i) => i.start + i.duration),
                          ) &&
                        value <= 60
                      )
                        commit({ ...doc, duration: value });
                    }}
                  />{" "}
                  s
                </label>
              </div>
            </div>
            <div className="tracks">
              <div className="track-labels">
                <div className="track-heading">OBJECTS</div>
                {doc.items.map((i) => {
                  const Icon = icons[i.kind];
                  return (
                    <button
                      key={i.id}
                      onClick={() => setSelected(i.id)}
                      className={selected === i.id ? "selected-track" : ""}
                    >
                      <Icon size={13} />
                      <span>{i.name}</span>
                    </button>
                  );
                })}
              </div>
              <div className="track-lanes">
                <div className="ruler">
                  {Array.from({ length: 7 }, (_, i) => (
                    <span key={i}>{+((i * doc.duration) / 6).toFixed(1)}s</span>
                  ))}
                </div>
                <input
                  className="timeline-scrubber"
                  aria-label="Timeline playhead"
                  type="range"
                  min="0"
                  max={doc.duration * 30 - 1}
                  value={frame}
                  onChange={(e) => seek(+e.target.value)}
                />
                {doc.items.map((i) => (
                  <div key={i.id} className="track-lane">
                    <button
                      title={`Select ${i.name}`}
                      onClick={() => setSelected(i.id)}
                      className={
                        "clip " +
                        i.kind +
                        (selected === i.id ? " selected-clip" : "")
                      }
                      style={{
                        left: `${(i.start / doc.duration) * 100}%`,
                        width: `${(i.duration / doc.duration) * 100}%`,
                      }}
                    >
                      <span className="diamond" />
                      {i.animation === "draw"
                        ? "Draw in"
                        : i.animation === "rise"
                          ? "Rise in"
                          : "Fade in"}
                      <span className="diamond" />
                    </button>
                  </div>
                ))}
                <div
                  className="playhead"
                  style={{ left: `${(frame / (doc.duration * 30)) * 100}%` }}
                >
                  <span />
                </div>
              </div>
            </div>
          </div>
        </section>
        <aside className="right-panel">
          {item ? (
            <>
              <div className="inspector-heading">
                <span>OBJECT PROPERTIES</span>
                <button
                  className="icon-button"
                  title="Deselect"
                  onClick={() => setSelected(null)}
                >
                  <X size={15} />
                </button>
              </div>
              <label className="field name-field">
                Name
                <input
                  value={item.name}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </label>
              {item.kind !== "bezier" && (
                <label className="field content-field">
                  {item.kind === "code"
                    ? "Code · JavaScript"
                    : "LaTeX expression"}
                  <textarea
                    spellCheck={false}
                    value={item.content}
                    rows={item.kind === "code" ? 8 : 4}
                    onChange={(e) => update({ content: e.target.value })}
                  />
                </label>
              )}
              <div className="section-label">APPEARANCE</div>
              <label className="field">
                {item.kind === "bezier" ? "Stroke" : "Color"}
                <div className="swatches">
                  {colors.map((c) => (
                    <button
                      key={c}
                      title={c}
                      aria-label={`Set color ${c}`}
                      onClick={() => update({ color: c })}
                      className={item.color === c ? "chosen" : ""}
                      style={{ background: c }}
                    />
                  ))}
                  <input
                    aria-label="Custom color"
                    type="color"
                    value={item.color}
                    onChange={(e) => update({ color: e.target.value })}
                  />
                </div>
              </label>
              <div className="field-row">
                {num("X position", item.x, (x) => update({ x }), -640, 640)}
                {num("Y position", item.y, (y) => update({ y }), -360, 360)}
              </div>
              {item.kind === "bezier" ? (
                <>
                  {num(
                    "Stroke width",
                    item.lineWidth,
                    (lineWidth) => update({ lineWidth }),
                    1,
                    30,
                  )}
                  <p className="hint">
                    Drag the curve’s handles on the canvas to change its shape.
                  </p>
                </>
              ) : (
                num(
                  "Font size",
                  item.fontSize,
                  (fontSize) => update({ fontSize }),
                  8,
                  120,
                )
              )}
              <div className="section-label">ANIMATION</div>
              <label className="field">
                Entrance
                <select
                  value={item.animation}
                  onChange={(e) =>
                    update({ animation: e.target.value as Item["animation"] })
                  }
                >
                  <option value="rise">Rise in</option>
                  <option value="fade">Fade in</option>
                  {item.kind !== "latex" && (
                    <option value="draw">
                      {item.kind === "code" ? "Type in" : "Draw in"}
                    </option>
                  )}
                </select>
              </label>
              <div className="field-row">
                {num(
                  "Start (s)",
                  item.start,
                  (start) => update({ start }),
                  0,
                  doc.duration - item.duration,
                  0.1,
                )}
                {num(
                  "Duration (s)",
                  item.duration,
                  (duration) => update({ duration }),
                  0.1,
                  doc.duration - item.start,
                  0.1,
                )}
              </div>
              <button
                className="preview-animation"
                onClick={() => {
                  engine.current?.player.requestSeek(
                    Math.round(item.start * 30),
                  );
                  setPlaying(true);
                }}
              >
                <Play size={13} />
                Preview animation
              </button>
              <div className="object-actions">
                <button
                  onClick={() => {
                    const copy = {
                      ...item,
                      id: crypto.randomUUID(),
                      name: item.name + " copy",
                      x: item.x + 30,
                      y: item.y + 30,
                    };
                    commit({ ...doc, items: [...doc.items, copy] });
                    setSelected(copy.id);
                  }}
                >
                  <Copy size={14} />
                  Duplicate
                </button>
                <button className="delete" onClick={remove}>
                  <Trash2 size={14} />
                  Delete
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="inspector-heading">
                <span>THE LITTLE DETAILS</span>
              </div>
              <div className="empty-inspector">
                <span className="empty-icon">
                  <MousePointer2 size={27} strokeWidth={1.4} />
                </span>
                <h2>Make it yours.</h2>
                <p>
                  Select an object on the canvas
                  <br />
                  to edit its style and motion.
                </p>
              </div>
              <div className="scene-settings">
                <div className="section-label">CANVAS</div>
                <label className="field">
                  Background
                  <div className="background-control">
                    <input
                      aria-label="Canvas background"
                      type="color"
                      value={doc.background}
                      onChange={(e) =>
                        commit({ ...doc, background: e.target.value })
                      }
                    />
                    <span>{doc.background.toUpperCase()}</span>
                  </div>
                </label>
                <div className="canvas-info">
                  <span>Resolution</span>
                  <span>1280 × 720</span>
                </div>
                <div className="canvas-info">
                  <span>Frame rate</span>
                  <span>30 fps</span>
                </div>
              </div>
              <div className="idea-card">
                <span>✦</span>
                <h3>Small canvas. Big possibilities.</h3>
                <p>
                  A few lines of code. An elegant equation. A curve with a
                  story.
                  <br />
                  What will you bring to life?
                </p>
                <button onClick={() => add("code")}>
                  Add your first idea
                  <Plus size={14} />
                </button>
              </div>
            </>
          )}
        </aside>
      </main>
      <footer>
        <span>
          <span className="footer-dot" />
          All you need is a little motion.
        </span>
        <span>
          Made for curious minds<span className="footer-star">✳</span>
          <button onClick={() => setHelp(true)}>
            Shortcuts <kbd>?</kbd>
          </button>
        </span>
      </footer>
      {notice && (
        <div className="toast" role="status">
          <Check size={16} />
          {notice}
        </div>
      )}
      {help && (
        <div className="modal-backdrop" onClick={() => setHelp(false)}>
          <div
            className="help-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Getting started"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close-modal icon-button"
              onClick={() => setHelp(false)}
            >
              <X size={19} />
            </button>
            <span className="brand-mark">
              <Spline size={25} />
            </span>
            <h2>A little idea, in motion.</h2>
            <p>
              Add code, a LaTeX formula, or a Bézier curve. Drag it into place,
              choose an entrance, and press play.
            </p>
            {[
              ["1 / 2 / 3", "Add code / LaTeX / curve"],
              ["Space", "Play or pause"],
              ["Delete", "Remove selected object"],
              ["⌘ / Ctrl + Z", "Undo"],
              ["⌘ / Ctrl + Shift + Z", "Redo"],
              ["Escape", "Deselect"],
            ].map(([k, v]) => (
              <div className="shortcut" key={k}>
                <span>{v}</span>
                <kbd>{k}</kbd>
              </div>
            ))}
            <p className="hint">
              Projects save in this browser. Export a project file to keep a
              backup or move to another device. Code is displayed as text; it is
              never executed.
            </p>
            <button className="export" onClick={() => setHelp(false)}>
              Let’s make something
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
