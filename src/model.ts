export type Kind = "code" | "latex" | "bezier";
export type Point = [number, number];
export interface Item {
  id: string;
  kind: Kind;
  name: string;
  content: string;
  x: number;
  y: number;
  color: string;
  fontSize: number;
  start: number;
  duration: number;
  animation: "fade" | "rise" | "draw";
  points: Point[];
  lineWidth: number;
  hidden: boolean;
}
export interface Document {
  version: 1;
  name: string;
  duration: number;
  background: string;
  items: Item[];
}
export const colors = [
  "#6366f1",
  "#202735",
  "#0f9f88",
  "#ed9d35",
  "#e66b8b",
  "#ffffff",
];
export function newItem(kind: Kind, index = 0): Item {
  return {
    id: crypto.randomUUID(),
    kind,
    name:
      kind === "code"
        ? "Code snippet"
        : kind === "latex"
          ? "An equation"
          : "Bézier curve",
    content:
      kind === "code"
        ? "const create = (idea) => {\n  return idea.animate();\n};"
        : kind === "latex"
          ? "B(t) = (1-t)^3 P_0 + 3(1-t)^2t P_1\n+ 3(1-t)t^2 P_2 + t^3 P_3"
          : "",
    x: 0,
    y: 0,
    color: kind === "bezier" ? "#6366f1" : "#202735",
    fontSize: kind === "code" ? 27 : 36,
    start: 0,
    duration: 1.2,
    animation: kind === "bezier" ? "draw" : "rise",
    points: [
      [-230, 60],
      [-90, -160],
      [100, 160],
      [230, -60],
    ],
    lineWidth: 5,
    hidden: false,
    ...(index ? { x: (index % 3) * 35, y: (index % 3) * 35 } : {}),
  };
}
export const initial: Document = {
  version: 1,
  name: "A little curve of inspiration",
  duration: 6,
  background: "#ffffff",
  items: [
    {
      ...newItem("code"),
      x: -280,
      y: -125,
      start: 0.2,
      content:
        'const idea = new Curve();\n\nidea.animate({\n  possibilities: Infinity,\n  ease: "a little magic"\n});',
    },
    {
      ...newItem("latex"),
      x: 240,
      y: -130,
      start: 1,
      content: "B(t) = (1-t)P_0 + tP_1",
      fontSize: 38,
    },
    {
      ...newItem("bezier"),
      x: 80,
      y: 160,
      start: 1.8,
      duration: 1.5,
      points: [
        [-380, 70],
        [-140, -180],
        [130, 190],
        [380, -70],
      ],
    },
  ],
};
export function loadDocument(): Document {
  try {
    const saved = localStorage.getItem("animill-project");
    if (saved) return validateDocument(JSON.parse(saved));
  } catch {
    /* Start with the example if saved data is unavailable. */
  }
  return initial;
}
export function validateDocument(value: unknown): Document {
  const d = value as Document;
  if (
    !d ||
    d.version !== 1 ||
    typeof d.name !== "string" ||
    !Number.isFinite(d.duration) ||
    d.duration < 1 ||
    d.duration > 60 ||
    !/^#[0-9a-f]{6}$/i.test(d.background) ||
    !Array.isArray(d.items) ||
    d.items.length > 100
  )
    throw Error("Choose a valid Animill project file.");
  const ids = new Set<string>();
  for (const i of d.items) {
    if (
      !i ||
      typeof i.id !== "string" ||
      ids.has(i.id) ||
      !["code", "latex", "bezier"].includes(i.kind) ||
      typeof i.name !== "string" ||
      typeof i.content !== "string" ||
      i.content.length > 20000 ||
      !/^#[0-9a-f]{6}$/i.test(i.color) ||
      !["fade", "rise", "draw"].includes(i.animation) ||
      typeof i.hidden !== "boolean" ||
      ![i.x, i.y, i.fontSize, i.start, i.duration, i.lineWidth].every(
        Number.isFinite,
      ) ||
      i.fontSize < 8 ||
      i.fontSize > 120 ||
      i.start < 0 ||
      i.duration < 0.1 ||
      i.start + i.duration > d.duration ||
      i.lineWidth < 1 ||
      i.lineWidth > 30 ||
      !Array.isArray(i.points) ||
      i.points.length !== 4 ||
      !i.points.every(
        (p) =>
          Array.isArray(p) &&
          p.length === 2 &&
          p.every((n) => Number.isFinite(n) && Math.abs(n) < 10000),
      )
    )
      throw Error("This project contains invalid component settings.");
    ids.add(i.id);
  }
  return d;
}
