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
  all,
  delay,
  easeInOutCubic,
  Logger,
  LogLevel,
  type LogPayload,
  Player,
  ProjectMetadata,
  Stage,
  Vector2,
  createSettingsMetadata,
  waitFor,
  type FullSceneDescription,
  type Project,
} from "@motion-canvas/core";
import { parser } from "@lezer/javascript";
import { HighlightStyle } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import type { Document, Item } from "./model";
import type { Camera, Viewport } from "./viewport";
Code.defaultHighlighter = new LezerHighlighter(
  parser,
  HighlightStyle.define([
    { tag: tags.keyword, color: "#8052b2" },
    { tag: tags.string, color: "#44835d" },
    { tag: tags.number, color: "#bd792f" },
    { tag: tags.comment, color: "#9596a3" },
    { tag: tags.variableName, color: "#3d657b" },
    { tag: tags.propertyName, color: "#3d657b" },
    { tag: tags.typeName, color: "#9e6d37" },
    { tag: tags.operator, color: "#7b7290" },
  ]),
);
export function createEngine(
  doc: Document,
  host: HTMLElement,
  frame: number,
  onFrame: (frame: number) => void,
  onError: (message: string) => void,
  viewport: Viewport,
  initialCamera: Camera,
) {
  let camera = initialCamera;
  let world: Node | undefined;
  const nodes = new Map<string, Node>();
  const description = makeScene2D(function* (view) {
    nodes.clear();
    const root = new Node({ x: camera.x, y: camera.y, scale: camera.zoom });
    world = root;
    view.add(root);
    const animations = doc.items
      .filter((i) => !i.hidden)
      .map((item) => {
        const node = makeNode(item);
        root.add(node);
        nodes.set(item.id, node);
        return delay(item.start, animate(node, item));
      });
    yield* all(waitFor(doc.duration), ...animations);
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
  const render = async () => {
    try {
      if (!disposed)
        await stage.render(
          player.playback.currentScene,
          player.playback.previousScene,
        );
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
  const props = { x: i.x, y: i.y, opacity: i.animation === "draw" ? 1 : 0 };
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
      end: i.animation === "draw" ? 0 : 1,
    });
  if (i.kind === "latex")
    return new Latex({
      ...props,
      opacity: 0,
      tex: i.content,
      fill: i.color,
      fontSize: i.fontSize,
    });
  const card = new Rect({
    ...props,
    fill: "#f7f8fc",
    stroke: "#e8eaf1",
    lineWidth: 1,
    radius: 14,
    padding: 30,
    layout: true,
  });
  card.add(
    new Code({
      code: i.animation === "draw" ? "" : i.content,
      fontSize: i.fontSize,
      fontFamily: "monospace",
      fill: i.color,
    }),
  );
  return card;
}
function* animate(node: Node, i: Item) {
  if (i.animation === "draw" && node instanceof CubicBezier) {
    yield* node.end(1, i.duration, easeInOutCubic);
    return;
  }
  if (i.animation === "draw" && i.kind === "code") {
    yield* (node.children()[0] as Code).code(i.content, i.duration);
    return;
  }
  if (i.animation === "rise") {
    node.y(i.y + 35);
    yield* all(
      node.opacity(1, i.duration),
      node.y(i.y, i.duration, easeInOutCubic),
    );
  } else yield* node.opacity(1, i.duration);
}
export type Engine = ReturnType<typeof createEngine>;
