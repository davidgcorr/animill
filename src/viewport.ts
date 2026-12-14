import { shapeVertices, isOpenShape } from "./shapes";
import { liteAdaptor } from "mathjax-full/js/adaptors/liteAdaptor";
import { RegisterHTMLHandler } from "mathjax-full/js/handlers/html";
import { TeX } from "mathjax-full/js/input/tex";
import { AllPackages } from "mathjax-full/js/input/tex/AllPackages";
import { mathjax } from "mathjax-full/js/mathjax";
import { SVG as MathJaxSVG } from "mathjax-full/js/output/svg";
import { fonts, type Item, type Point } from "./model";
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
let jaxDocument: ReturnType<typeof mathjax.document> | null = null;
let jaxAdaptor: ReturnType<typeof liteAdaptor> | null = null;
let latexHost: HTMLDivElement | null = null;
let textContext: CanvasRenderingContext2D | null = null;
const latexSizeCache = new Map<string, { width: number; height: number }>();

function measureLatex(tex: string, fontSize: number) {
  const key = `${fontSize}::${tex}`;
  const cached = latexSizeCache.get(key);
  if (cached) return cached;
  try {
    if (!jaxDocument || !jaxAdaptor) {
      jaxAdaptor = liteAdaptor();
      RegisterHTMLHandler(jaxAdaptor);
      jaxDocument = mathjax.document("", {
        InputJax: new TeX({ packages: AllPackages }),
        OutputJax: new MathJaxSVG({ fontCache: "local" }),
      });
    }
    const cleanTex = (tex || "\\quad").replace(/\{\{|\}\}/g, "");
    const svg = jaxAdaptor.innerHTML(jaxDocument.convert(cleanTex, {}));
    if (!latexHost) {
      latexHost = document.createElement("div");
      latexHost.style.cssText =
        "position:fixed;left:-99999px;top:-99999px;visibility:hidden;pointer-events:none;";
      document.body.appendChild(latexHost);
    }
    latexHost.style.fontSize = `${fontSize}px`;
    latexHost.innerHTML = svg;
    const svgRoot = latexHost.querySelector("svg");
    if (!svgRoot) throw new Error("Invalid LaTeX SVG");
    const size = {
      width: Math.max(16, svgRoot.width.baseVal.value),
      height: Math.max(16, svgRoot.height.baseVal.value),
    };
    if (latexSizeCache.size > 200) latexSizeCache.clear();
    latexSizeCache.set(key, size);
    return size;
  } catch {
    return {
      width: Math.max(80, Math.min(1400, tex.length * fontSize * 0.43)),
      height: fontSize * 2,
    };
  }
}

export function naturalBounds(i: Item) {
  if (i.kind === "shape") {
    const points = shapeVertices(i),
      xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    const padding = isOpenShape(i.shape)
      ? Math.max(
          i.strokeWidth / 2,
          i.shape === "arrow" ? Math.max(12, i.strokeWidth * 4) / 2 : 0,
        )
      : 0;
    const left = Math.min(...xs),
      top = Math.min(...ys);
    return {
      x: left - padding,
      y: top - padding,
      width: Math.max(1, Math.max(...xs) - left) + 2 * padding,
      height: Math.max(1, Math.max(...ys) - top) + 2 * padding,
    };
  }
  if (i.kind === "text") {
    textContext ??= document.createElement("canvas").getContext("2d");
    const lines = i.content.split("\n");
    const family = fonts[i.fontFamily]?.family ?? "sans-serif";
    if (textContext)
      textContext.font = `${i.fontWeight} ${i.fontSize}px ${family}`;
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
  if (i.kind === "latex") {
    const { width, height } = measureLatex(i.content, i.fontSize);
    return { x: -width / 2, y: -height / 2, width, height };
  }
  const width =
    Math.max(1, ...i.content.split("\n").map((l) => l.length)) *
      i.fontSize *
      0.61 +
    60;
  const height = i.content.split("\n").length * i.fontSize * 1.5 + 60;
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
export function itemsBoundingBox(items: Item[], padding = 0) {
  const visible = items.filter((i) => !i.hidden);
  if (!visible.length) return null;
  const bounds = visible.map((i) => {
    const b = itemBounds(i);
    return { ...b, x: b.x + i.x, y: b.y + i.y };
  });
  const left = Math.min(...bounds.map((b) => b.x)) - padding,
    right = Math.max(...bounds.map((b) => b.x + b.width)) + padding,
    top = Math.min(...bounds.map((b) => b.y)) - padding,
    bottom = Math.max(...bounds.map((b) => b.y + b.height)) + padding;
  return {
    x: left,
    y: top,
    width: Math.max(16, right - left),
    height: Math.max(16, bottom - top),
  };
}
export function fitCamera(items: Item[], v: Viewport): Camera {
  const box = itemsBoundingBox(items);
  if (!box) return { x: 0, y: 0, zoom: 1 };
  const zoom = Math.max(
    0.1,
    Math.min(1.2, (v.width - 200) / box.width, (v.height - 260) / box.height),
  );
  return {
    x: -(box.x + box.width / 2) * zoom,
    y: -(box.y + box.height / 2) * zoom,
    zoom,
  };
}
