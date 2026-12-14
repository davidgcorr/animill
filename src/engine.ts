import { shapeVertices, isOpenShape } from "./shapes";
import {
  Code,
  Curve,
  Line,
  Shape,
  Txt,
  CubicBezier,
  Latex,
  LezerHighlighter,
  Node,
  Rect,
  makeScene2D,
  Scene2D,
} from "@motion-canvas/2d";
import {
  Logger,
  LogLevel,
  type LogPayload,
  Player,
  ProjectMetadata,
  Stage,
  Vector2,
  createSettingsMetadata,
  tween,
  type FullSceneDescription,
  type Project,
} from "@motion-canvas/core";
import { parser } from "@lezer/javascript";
import { HighlightStyle } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import {
  fonts,
  schemes,
  type Document,
  type Item,
  type ColorScheme,
} from "./model";
import { sampleAnimations } from "./animation";
import { naturalBounds } from "./viewport";
import type { Camera, Viewport } from "./viewport";
export async function ensureSceneFonts(doc: Document) {
  if (!document.fonts) return;
  const requests = new Map<string, string>();
  for (const item of doc.items) {
    if (item.hidden || !["text", "code"].includes(item.kind)) continue;
    const face = `${item.fontWeight} ${item.fontSize}px ${fonts[item.fontFamily]?.family ?? "sans-serif"}`;
    requests.set(face, (requests.get(face) ?? "") + item.content.slice(0, 160));
  }
  await Promise.allSettled(
    [...requests].map(([face, text]) =>
      document.fonts.load(face, text || "ABCabc123"),
    ),
  );
}
const highlighters = new Map<ColorScheme, LezerHighlighter>();
function highlighter(scheme: ColorScheme) {
  if (scheme === "plain") return null;
  if (!highlighters.has(scheme)) {
    const c = schemes[scheme];
    highlighters.set(
      scheme,
      new LezerHighlighter(
        parser,
        HighlightStyle.define([
          { tag: tags.keyword, color: c.keyword },
          { tag: tags.string, color: c.string },
          { tag: tags.number, color: c.number },
          { tag: tags.comment, color: c.comment },
          { tag: tags.variableName, color: c.variable },
          { tag: tags.propertyName, color: c.variable },
          { tag: tags.typeName, color: c.type },
          { tag: tags.operator, color: c.text },
        ]),
      ),
    );
  }
  return highlighters.get(scheme)!;
}
function sceneProject(doc: Document, initialCamera: Camera) {
  let camera = initialCamera;
  let world: Node | undefined;
  const nodes = new Map<string, Node>();
  const description = makeScene2D(function* (view) {
    nodes.clear();
    const root = new Node({ x: camera.x, y: camera.y, scale: camera.zoom });
    world = root;
    view.add(root);
    const visible = doc.items.filter((i) => !i.hidden);
    for (const item of visible) {
      const node = makeNode(item);
      root.add(node);
      nodes.set(item.id, node);
      applyFrame(node, item, 0);
    }
    yield* tween(doc.duration, (progress) => {
      for (const item of visible)
        applyFrame(nodes.get(item.id)!, item, progress * doc.duration);
    });
  });
  const project: Project = {
    get meta() {
      return metadata;
    },
    name: "animill",
    // Player supplies playback, logging, size, and timing services at runtime.
    // Building this description in the browser avoids a server-side ?scene loader.
    scenes: [{ ...description, name: "Scene 1" } as FullSceneDescription],
    plugins: [],
    logger: new Logger(),
    settings: createSettingsMetadata(),
    variables: {},
    experimentalFeatures: false,
    versions: { core: "3.17.2", two: "3.17.2", ui: null, vitePlugin: null },
  };
  const metadata = new ProjectMetadata(project);
  return {
    project,
    nodes,
    getWorld: () => world,
    setCamera: (next: Camera) => {
      camera = next;
    },
  };
}

export function createEngine(
  doc: Document,
  host: HTMLElement,
  frame: number,
  onFrame: (frame: number) => void,
  onError: (message: string) => void,
  viewport: Viewport,
  initialCamera: Camera,
  onReady: () => void,
) {
  const {
    project,
    nodes,
    getWorld,
    setCamera: rememberCamera,
  } = sceneProject(doc, initialCamera);

  const stage = new Stage();
  const size = new Vector2(viewport.width, viewport.height);
  const resolutionScale = Math.min(window.devicePixelRatio || 1, 2);
  stage.configure({ size, resolutionScale, background: null });
  host.replaceChildren(stage.finalBuffer);
  const player = new Player(
    project,
    { size, resolutionScale, fps: 30, range: [0, doc.duration] },
    { loop: false },
    frame,
  );
  let disposed = false;
  let firstRendered = false;
  const render = async () => {
    try {
      if (!disposed) {
        await stage.render(
          player.playback.currentScene,
          player.playback.previousScene,
        );
        if (!disposed && !firstRendered) {
          firstRendered = true;
          onReady();
        }
      }
    } catch (error) {
      if (!disposed)
        onError(
          error instanceof Error
            ? error.message
            : "Unable to render this scene.",
        );
    }
  };
  player.onRender.subscribe(render);
  player.onFrameChanged.subscribe(onFrame, false);
  void document.fonts?.ready.then(() => {
    if (!disposed) player.requestRender();
  });
  const log = (entry: LogPayload) => {
    if (entry.level === LogLevel.Error && !disposed)
      onError(String(entry.message));
  };
  project.logger.onLogged.subscribe(log);
  return {
    player,
    canvas: stage.finalBuffer,
    setCamera(next: Camera) {
      rememberCamera(next);
      const world = getWorld();
      if (world) {
        world.position([next.x, next.y]);
        world.scale(next.zoom);
        player.requestRender();
      }
    },
    updateItem(item: Item) {
      const node = nodes.get(item.id);
      if (!node) return;
      node.position([item.x, item.y]);
      node.scale(item.scale);
      if (item.kind === "shape" && node instanceof Line) {
        node.points(shapeVertices(item));
        node.radius(item.radius);
      }
      if (node instanceof CubicBezier) {
        node.p0(item.points[0]);
        node.p1(item.points[1]);
        node.p2(item.points[2]);
        node.p3(item.points[3]);
      }
      player.requestRender();
    },
    snapshot() {
      const canvas = document.createElement("canvas");
      canvas.width = stage.finalBuffer.width;
      canvas.height = stage.finalBuffer.height;
      const context = canvas.getContext("2d")!;
      context.fillStyle = doc.background;
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(stage.finalBuffer, 0, 0);
      return canvas;
    },
    dispose() {
      disposed = true;
      player.deactivate();
      player.onRender.unsubscribe(render);
      player.onFrameChanged.unsubscribe(onFrame);
      project.logger.onLogged.unsubscribe(log);
    },
  };
}
export async function createFrameRenderer(
  doc: Document,
  viewport: Viewport,
  camera: Camera,
  fps: number,
  signal: AbortSignal,
) {
  await ensureSceneFonts(doc);
  signal.throwIfAborted();
  const { project, nodes } = sceneProject(doc, camera);
  const stage = new Stage(),
    size = new Vector2(viewport.width, viewport.height);
  stage.configure({ size, resolutionScale: 1, background: doc.background });
  const player = new Player(
    project,
    { size, resolutionScale: 1, fps, range: [0, doc.duration] },
    { loop: false },
    0,
  );
  player.deactivate();
  let failure: Error | undefined;
  const cleanup = () => {
    player.deactivate();
    (player.playback.currentScene as Scene2D).getView().dispose();
    project.logger.onLogged.unsubscribe(log);
    nodes.clear();
  };
  const log = (entry: LogPayload) => {
    if (entry.level === LogLevel.Error) failure = new Error(entry.message);
  };
  project.logger.onLogged.subscribe(log);
  try {
    signal.throwIfAborted();
    await player.playback.currentScene.reset();
    signal.throwIfAborted();
    if (failure) throw failure;
  } catch (error) {
    cleanup();
    throw error;
  }
  return {
    canvas: stage.finalBuffer,
    async render(time: number) {
      signal.throwIfAborted();
      for (const item of doc.items.filter((i) => !i.hidden))
        applyFrame(nodes.get(item.id)!, item, time);
      await stage.render(player.playback.currentScene, null);
      if (failure) throw failure;
      signal.throwIfAborted();
      return stage.finalBuffer;
    },
    dispose() {
      cleanup();
    },
  };
}
const sceneColor = (color: string) =>
  color === "transparent" ? "rgba(0, 0, 0, 0)" : color;
// An absent fill leaves the stroke independent, including during curve reveals.
const sceneFill = (color: string) => (color === "transparent" ? null : color);
function makeNode(i: Item): Node {
  const props = { x: i.x, y: i.y, scale: i.scale };
  if (i.kind === "text") {
    const b = naturalBounds(i),
      root = new Node(props);
    root.add(
      new Txt({
        text: i.content,
        fontFamily: fonts[i.fontFamily]?.family ?? "sans-serif",
        fontSize: i.fontSize,
        fontWeight: i.fontWeight,
        lineHeight: i.fontSize * 1.4,
        textAlign: i.textAlign,
        fill: sceneColor(i.color),
        width: b.width,
        height: b.height,
        offset: [-1, -1],
        x: b.x,
        y: b.y,
      }),
    );
    return root;
  }
  if (i.kind === "shape")
    return new Line({
      ...props,
      points: shapeVertices(i),
      closed: !isOpenShape(i.shape),
      endArrow: i.shape === "arrow",
      arrowSize: Math.max(12, i.strokeWidth * 4),
      lineCap: "round",
      fill: isOpenShape(i.shape) ? null : sceneFill(i.background),
      stroke: sceneColor(i.stroke),
      lineWidth: i.strokeWidth,
      radius: i.radius,
      lineJoin: "round",
    });
  if (i.kind === "bezier")
    return new CubicBezier({
      ...props,
      p0: i.points[0],
      p1: i.points[1],
      p2: i.points[2],
      p3: i.points[3],
      stroke: sceneColor(i.color),
      lineWidth: i.lineWidth,
      lineCap: "round",
    });
  if (i.kind === "latex")
    return new Latex({
      ...props,
      tex: i.content,
      fill: sceneColor(i.color),
      fontSize: i.fontSize,
    });
  const bounds = naturalBounds(i);
  const card = new Rect({
    ...props,
    width: bounds.width,
    height: bounds.height,
    fill: sceneFill(i.background),
    stroke: sceneColor(i.stroke),
    lineWidth: i.strokeWidth,
    radius: 10,
  });
  const code = new Code({
    code: i.content,
    opacity: i.color === "transparent" ? 0 : 1,
    fontSize: i.fontSize,
    fontFamily: fonts[i.fontFamily]?.family ?? "monospace",
    lineHeight: i.fontSize * 1.5,
    fill: sceneColor(i.color),
    highlighter: highlighter(i.colorScheme),
    offset: [-1, -1],
    x: bounds.x + 30,
    y: bounds.y + 30,
  });
  card.add(code);
  return card;
}
const glyphCache = new WeakMap<Latex, Node[]>();
function latexGlyphs(latex: Latex) {
  if (!glyphCache.has(latex)) {
    const result: Node[] = [];
    const visit = (node: Node) => {
      const children = node.children();
      if (children.length) children.forEach(visit);
      else result.push(node);
    };
    latex.wrapper.children().forEach(visit);
    glyphCache.set(latex, result);
  }
  return glyphCache.get(latex)!;
}
function withAlpha(hex: string, alpha: number) {
  if (hex === "transparent") return null;
  const a = Math.max(0, Math.min(1, alpha));
  if (a >= 0.999) return hex;
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16),
    g = parseInt(clean.slice(2, 4), 16),
    b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}
function applyFrame(node: Node, item: Item, time: number) {
  const state = sampleAnimations(item, time);
  node.opacity(state.opacity);
  node.position([item.x, item.y + state.offsetY]);
  node.scale(item.scale * state.scale);
  if (node instanceof Curve) node.end(state.reveal);
  if (item.kind === "shape" && node instanceof Shape) {
    node.fill(
      isOpenShape(item.shape)
        ? null
        : withAlpha(item.background, state.fillReveal),
    );
  }
  if (item.kind === "latex" && node instanceof Latex) {
    const leaves = latexGlyphs(node);
    const count = Math.floor(leaves.length * state.typing + 1e-8);
    leaves.forEach((glyph, index) => glyph.opacity(index < count ? 1 : 0));
  }
  if (item.kind === "text") {
    const text = node.children()[0] as Txt;
    if (text.text() !== state.code) text.text(state.code);
  }
  if (item.kind === "code") {
    const code = node.children()[0] as Code;
    if (code.parsed() !== state.code) code.code(state.code);
  }
}
export type Engine = ReturnType<typeof createEngine>;
