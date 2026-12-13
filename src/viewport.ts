import type { Item, Point } from "./model";
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}
export interface Viewport {
  width: number;
  height: number;
}
export function screenToWorld(p: Point, c: Camera, v: Viewport): Point {
  return [
    (p[0] - v.width / 2 - c.x) / c.zoom,
    (p[1] - v.height / 2 - c.y) / c.zoom,
  ];
}
export function zoomAt(c: Camera, zoom: number, p: Point, v: Viewport): Camera {
  const next = Math.max(0.1, Math.min(3, zoom));
  const world = screenToWorld(p, c, v);
  return {
    zoom: next,
    x: p[0] - v.width / 2 - world[0] * next,
    y: p[1] - v.height / 2 - world[1] * next,
  };
}
let textContext: CanvasRenderingContext2D | null = null;
export function naturalBounds(i: Item) {
  if (i.kind === "shape")
    return {
      x: -i.width / 2,
      y: -i.height / 2,
      width: i.width,
      height: i.height,
    };
  if (i.kind === "text") {
    textContext ??= document.createElement("canvas").getContext("2d");
    const lines = i.content.split("\n");
    if (textContext)
      textContext.font = `${i.fontWeight} ${i.fontSize}px sans-serif`;
    const width = Math.max(
      16,
      ...lines.map(
        (line) =>
          textContext?.measureText(line).width ??
          line.length * i.fontSize * 0.6,
      ),
    );
    const height = Math.max(i.fontSize * 1.4, lines.length * i.fontSize * 1.4);
    return { x: -width / 2, y: -height / 2, width, height };
  }
  if (i.kind === "bezier") {
    const xs = i.points.map((p) => p[0]),
      ys = i.points.map((p) => p[1]);
    return {
      x: Math.min(...xs) - 12,
      y: Math.min(...ys) - 12,
      width: Math.max(...xs) - Math.min(...xs) + 24,
      height: Math.max(...ys) - Math.min(...ys) + 24,
    };
  }
  const width =
    i.kind === "code"
      ? Math.max(1, ...i.content.split("\n").map((l) => l.length)) *
          i.fontSize *
          0.61 +
        60
      : Math.max(80, Math.min(1400, i.content.length * i.fontSize * 0.43));
  const height =
    i.kind === "code"
      ? i.content.split("\n").length * i.fontSize * 1.5 + 60
      : i.fontSize * 2;
  return { x: -width / 2, y: -height / 2, width, height };
}
export function itemBounds(i: Item) {
  const b = naturalBounds(i);
  return {
    x: b.x * i.scale,
    y: b.y * i.scale,
    width: b.width * i.scale,
    height: b.height * i.scale,
  };
}
export function resizeItem(i: Item, corner: number, delta: Point): Item {
  const b = itemBounds(i),
    corners: Point[] = [
      [b.x, b.y],
      [b.x + b.width, b.y],
      [b.x, b.y + b.height],
      [b.x + b.width, b.y + b.height],
    ];
  const moving = corners[corner],
    anchor = corners[3 - corner];
  const dx = moving[0] - anchor[0],
    dy = moving[1] - anchor[1];
  const factor =
    (dx * (dx + delta[0]) + dy * (dy + delta[1])) / (dx * dx + dy * dy);
  const scale = Math.max(0.1, Math.min(8, i.scale * factor)),
    ratio = scale / i.scale;
  return {
    ...i,
    scale,
    x: i.x + anchor[0] * (1 - ratio),
    y: i.y + anchor[1] * (1 - ratio),
  };
}
export function fitCamera(items: Item[], v: Viewport): Camera {
  const visible = items.filter((i) => !i.hidden);
  if (!visible.length) return { x: 0, y: 0, zoom: 1 };
  const bounds = visible.map((i) => {
    const b = itemBounds(i);
    return { ...b, x: b.x + i.x, y: b.y + i.y };
  });
  const left = Math.min(...bounds.map((b) => b.x)),
    right = Math.max(...bounds.map((b) => b.x + b.width)),
    top = Math.min(...bounds.map((b) => b.y)),
    bottom = Math.max(...bounds.map((b) => b.y + b.height));
  const zoom = Math.max(
    0.1,
    Math.min(
      1.2,
      (v.width - 200) / (right - left),
      (v.height - 260) / (bottom - top),
    ),
  );
  return {
    x: (-(left + right) / 2) * zoom,
    y: (-(top + bottom) / 2) * zoom,
    zoom,
  };
}
