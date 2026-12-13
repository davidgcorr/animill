export type Kind = "code" | "latex" | "bezier";
export type Point = [number, number];
export type AnimationType =
  "fadeIn" | "riseIn" | "typeIn" | "typeOut" | "drawIn" | "fadeOut" | "pulse";
export type ColorScheme = "paper" | "midnight" | "solarized" | "plain";
export interface Animation {
  id: string;
  type: AnimationType;
  start: number;
  duration: number;
}
export interface Item {
  id: string;
  kind: Kind;
  content: string;
  x: number;
  y: number;
  scale: number;
  color: string;
  fontSize: number;
  points: Point[];
  lineWidth: number;
  hidden: boolean;
  background: string;
  stroke: string;
  strokeWidth: number;
  colorScheme: ColorScheme;
  animations: Animation[];
}
export interface Document {
  version: 2;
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
export const schemes = {
  paper: {
    label: "Paper",
    background: "#f7f8fc",
    stroke: "#e8eaf1",
    text: "#202735",
    keyword: "#8052b2",
    string: "#44835d",
    number: "#bd792f",
    comment: "#9596a3",
    variable: "#3d657b",
    type: "#9e6d37",
  },
  midnight: {
    label: "Midnight",
    background: "#202331",
    stroke: "#35394d",
    text: "#e6e8f2",
    keyword: "#c4a0f4",
    string: "#a4cc92",
    number: "#efbc85",
    comment: "#8b91a9",
    variable: "#91c8e8",
    type: "#e9c88c",
  },
  solarized: {
    label: "Solarized",
    background: "#fdf6e3",
    stroke: "#e8dfc7",
    text: "#586e75",
    keyword: "#859900",
    string: "#2aa198",
    number: "#d33682",
    comment: "#93a1a1",
    variable: "#268bd2",
    type: "#b58900",
  },
  plain: {
    label: "Plain",
    background: "#ffffff",
    stroke: "#e5e7eb",
    text: "#34343e",
    keyword: "#34343e",
    string: "#34343e",
    number: "#34343e",
    comment: "#9596a3",
    variable: "#34343e",
    type: "#34343e",
  },
};
export const animationLabels: Record<AnimationType, string> = {
  fadeIn: "Fade in",
  riseIn: "Rise in",
  typeIn: "Type in",
  typeOut: "Type out",
  drawIn: "Draw in",
  fadeOut: "Fade out",
  pulse: "Pulse",
};
export function animationTypes(kind: Kind): AnimationType[] {
  return [
    "fadeIn",
    "riseIn",
    ...(kind === "code"
      ? (["typeIn", "typeOut"] as const)
      : kind === "bezier"
        ? (["drawIn"] as const)
        : []),
    "fadeOut",
    "pulse",
  ];
}
export function newAnimation(
  type: AnimationType,
  start = 0,
  duration = 1.2,
): Animation {
  return { id: crypto.randomUUID(), type, start, duration };
}
export function itemLabel(i: Item) {
  return i.kind === "code"
    ? "Code"
    : i.kind === "latex"
      ? "LaTeX"
      : "Bézier curve";
}
export function animationEnd(i: Item) {
  return Math.max(0, ...i.animations.map((a) => a.start + a.duration));
}
export function newItem(kind: Kind): Item {
  return {
    id: crypto.randomUUID(),
    kind,
    content:
      kind === "code"
        ? "const create = (idea) => {\n  return idea.animate();\n};"
        : kind === "latex"
          ? "B(t) = (1-t)P_0 + tP_1"
          : "",
    x: 0,
    y: 0,
    scale: 1,
    color: kind === "bezier" ? "#6366f1" : "#202735",
    fontSize: kind === "code" ? 27 : 36,
    points: [
      [-230, 60],
      [-90, -160],
      [100, 160],
      [230, -60],
    ],
    lineWidth: 5,
    hidden: false,
    background: schemes.paper.background,
    stroke: schemes.paper.stroke,
    strokeWidth: 1,
    colorScheme: "paper",
    animations: [
      newAnimation(
        kind === "code" ? "typeIn" : kind === "bezier" ? "drawIn" : "riseIn",
      ),
    ],
  };
}
export const initial: Document = {
  version: 2,
  name: "A little curve of inspiration",
  duration: 6,
  background: "#ffffff",
  items: [
    {
      ...newItem("code"),
      x: -280,
      y: -125,
      content:
        'const idea = new Curve();\n\nidea.animate({\n  possibilities: Infinity,\n  ease: "a little magic"\n});',
      animations: [newAnimation("typeIn", 0.2, 2)],
    },
    {
      ...newItem("latex"),
      x: 240,
      y: -130,
      fontSize: 38,
      animations: [newAnimation("riseIn", 1, 1.2)],
    },
    {
      ...newItem("bezier"),
      x: 80,
      y: 160,
      points: [
        [-380, 70],
        [-140, -180],
        [130, 190],
        [380, -70],
      ],
      animations: [newAnimation("drawIn", 1.8, 1.5)],
    },
  ],
};
export function loadDocument(): Document {
  try {
    const saved = localStorage.getItem("animill-project");
    if (saved) return validateDocument(JSON.parse(saved));
  } catch {
    /* Invalid or unavailable storage starts with the example. */
  }
  return initial;
}
const hex = (v: unknown) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const finite = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
export function validateDocument(value: unknown): Document {
  const raw = value as Record<string, unknown>;
  if (
    !raw ||
    ![1, 2].includes(raw.version as number) ||
    typeof raw.name !== "string" ||
    !finite(raw.duration) ||
    raw.duration < 1 ||
    raw.duration > 60 ||
    !hex(raw.background) ||
    !Array.isArray(raw.items) ||
    raw.items.length > 100
  )
    throw Error("Choose a valid Animill project file.");
  const d = {
    ...raw,
    version: 2,
    items: raw.items.map((entry: Record<string, unknown>) => {
      if (raw.version === 2) return entry;
      if (
        !entry ||
        !["fade", "rise", "draw"].includes(entry.animation as string)
      )
        throw Error("This project contains invalid component settings.");
      const { name: _name, start, duration, animation, ...rest } = entry;
      return {
        ...rest,
        scale: 1,
        background: schemes.paper.background,
        stroke: schemes.paper.stroke,
        strokeWidth: 1,
        colorScheme: "paper",
        animations: [
          {
            id: crypto.randomUUID(),
            type:
              animation === "fade"
                ? "fadeIn"
                : animation === "rise"
                  ? "riseIn"
                  : entry.kind === "code"
                    ? "typeIn"
                    : entry.kind === "bezier"
                      ? "drawIn"
                      : "fadeIn",
            start,
            duration,
          },
        ],
      };
    }),
  } as unknown as Document;
  const ids = new Set<string>();
  for (const i of d.items) {
    if (
      !i ||
      typeof i.id !== "string" ||
      ids.has(i.id) ||
      !["code", "latex", "bezier"].includes(i.kind) ||
      typeof i.content !== "string" ||
      i.content.length > 20000 ||
      !hex(i.color) ||
      !hex(i.background) ||
      !hex(i.stroke) ||
      !Object.hasOwn(schemes, i.colorScheme) ||
      typeof i.hidden !== "boolean" ||
      ![i.x, i.y, i.fontSize, i.lineWidth, i.scale, i.strokeWidth].every(
        finite,
      ) ||
      i.fontSize < 8 ||
      i.fontSize > 120 ||
      i.scale < 0.1 ||
      i.scale > 8 ||
      i.lineWidth < 1 ||
      i.lineWidth > 30 ||
      i.strokeWidth < 0 ||
      i.strokeWidth > 12 ||
      !Array.isArray(i.points) ||
      i.points.length !== 4 ||
      !i.points.every(
        (p) =>
          Array.isArray(p) &&
          p.length === 2 &&
          p.every((n) => finite(n) && Math.abs(n) < 10000),
      ) ||
      !Array.isArray(i.animations) ||
      i.animations.length > 50
    )
      throw Error("This project contains invalid component settings.");
    ids.add(i.id);
    const animationIds = new Set<string>();
    for (const a of i.animations) {
      if (
        !a ||
        typeof a.id !== "string" ||
        animationIds.has(a.id) ||
        !animationTypes(i.kind).includes(a.type) ||
        !finite(a.start) ||
        !finite(a.duration) ||
        a.start < 0 ||
        a.duration < 0.1 ||
        a.start + a.duration > d.duration + 0.000001
      )
        throw Error("This project contains invalid animation settings.");
      animationIds.add(a.id);
    }
  }
  return d;
}
