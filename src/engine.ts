import {
  Code,
  CubicBezier,
  Latex,
  LezerHighlighter,
  Node,
  Rect,
  makeScene2D,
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
import { schemes, type Document, type Item, type ColorScheme } from "./model";
import { sampleAnimations } from "./animation";
import { naturalBounds } from "./viewport";
import type { Camera, Viewport } from "./viewport";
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
  const log = (entry: LogPayload) => {
    if (entry.level === LogLevel.Error && !disposed)
      onError(String(entry.message));
  };
  project.logger.onLogged.subscribe(log);
  return {
    player,
    canvas: stage.finalBuffer,
    setCamera(next: Camera) {
      camera = next;
      if (world) {
        world.position([camera.x, camera.y]);
        world.scale(camera.zoom);
        player.requestRender();
      }
    },
    updateItem(item: Item) {
      const node = nodes.get(item.id);
      if (!node) return;
      node.position([item.x, item.y]);
      node.scale(item.scale);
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
function makeNode(i: Item): Node {
  const props = { x: i.x, y: i.y, scale: i.scale };
  if (i.kind === "bezier")
    return new CubicBezier({
      ...props,
      p0: i.points[0],
      p1: i.points[1],
      p2: i.points[2],
      p3: i.points[3],
      stroke: i.color,
      lineWidth: i.lineWidth,
      lineCap: "round",
    });
  if (i.kind === "latex")
    return new Latex({
      ...props,
      tex: i.content,
      fill: i.color,
      fontSize: i.fontSize,
    });
  const bounds = naturalBounds(i);
  const card = new Rect({
    ...props,
    width: bounds.width,
    height: bounds.height,
    fill: i.background,
    stroke: i.stroke,
    lineWidth: i.strokeWidth,
    radius: 10,
  });
  card.add(
    new Code({
      code: i.content,
      fontSize: i.fontSize,
      fontFamily: "monospace",
      lineHeight: i.fontSize * 1.5,
      fill: i.color,
      highlighter: highlighter(i.colorScheme),
      offset: [-1, -1],
      x: bounds.x + 30,
      y: bounds.y + 30,
    }),
  );
  return card;
}
function applyFrame(node: Node, item: Item, time: number) {
  const state = sampleAnimations(item, time);
  node.opacity(state.opacity);
  node.position([item.x, item.y + state.offsetY]);
  node.scale(item.scale * state.scale);
  if (node instanceof CubicBezier) node.end(state.reveal);
  if (item.kind === "code") {
    const code = node.children()[0] as Code;
    if (code.parsed() !== state.code) code.code(state.code);
  }
}
export type Engine = ReturnType<typeof createEngine>;
