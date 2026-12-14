export type Kind = "code" | "latex" | "bezier" | "text" | "shape";
export type ShapeKind =
  | "rectangle"
  | "ellipse"
  | "triangle"
  | "circle"
  | "diamond"
  | "pentagon"
  | "hexagon"
  | "star"
  | "polygon"
  | "line"
  | "arrow";
export type Point = [number, number];
export type AnimationType =
  | "fadeIn"
  | "riseIn"
  | "typeIn"
  | "typeOut"
  | "drawIn"
  | "selfBuild"
  | "fadeOut"
  | "pulse";
export type FontFamily =
  "inter" | "space-grotesk" | "playfair" | "jetbrains-mono" | "caveat";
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
  shape: ShapeKind;
  vertices: Point[] | null;
  width: number;
  height: number;
  radius: number;
  fontFamily: FontFamily;
  fontWeight: 400 | 500 | 600 | 700;
  textAlign: "left" | "center" | "right";
}
export interface Document {
  version: 3;
  name: string;
  duration: number;
  background: string;
  items: Item[];
}
export const colors = [
  "#171717",
  "#525252",
  "#737373",
  "#a3a3a3",
  "#d4d4d4",
  "#ffffff",
];
export const schemes = {
  paper: {
    label: "Paper",
    background: "#fafafa",
    stroke: "#e5e5e5",
    text: "#171717",
    keyword: "#171717",
    string: "#525252",
    number: "#404040",
    comment: "#a3a3a3",
    variable: "#404040",
    type: "#525252",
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
    comment: "#a3a3a3",
    variable: "#34343e",
    type: "#34343e",
  },
};
export const fonts: Record<
  FontFamily,
  { label: string; family: string; tag?: string }
> = {
  inter: { label: "Inter", family: '"Inter", sans-serif' },
  "space-grotesk": {
    label: "Space Grotesk",
    family: '"Space Grotesk", sans-serif',
  },
  playfair: {
    label: "Playfair Display",
    family: '"Playfair Display", serif',
  },
  "jetbrains-mono": {
    label: "JetBrains Mono",
    family: '"JetBrains Mono", monospace',
  },
  caveat: {
    label: "Caveat",
    family: '"Caveat", cursive',
    tag: "Handwritten",
  },
};
export const animationLabels: Record<AnimationType, string> = {
  fadeIn: "Fade in",
  riseIn: "Rise in",
  typeIn: "Type in",
  typeOut: "Type out",
  drawIn: "Draw in",
  selfBuild: "Self-build",
  fadeOut: "Fade out",
  pulse: "Pulse",
};
export function animationTypes(kind: Kind): AnimationType[] {
  return [
    "fadeIn",
    "riseIn",
    ...(["code", "latex", "text"].includes(kind)
      ? (["typeIn", "typeOut"] as const)
      : kind === "bezier"
        ? (["drawIn"] as const)
        : kind === "shape"
          ? (["selfBuild"] as const)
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
      : i.kind === "text"
        ? "Text"
        : i.kind === "shape"
          ? i.shape[0].toUpperCase() + i.shape.slice(1)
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
          : kind === "text"
            ? "A little idea, in motion."
            : "",
    x: 0,
    y: 0,
    scale: 1,
    color: "#171717",
    fontSize: kind === "code" ? 27 : 36,
    points: [
      [-230, 60],
      [-90, -160],
      [100, 160],
      [230, -60],
    ],
    lineWidth: 5,
    hidden: false,
    background: kind === "shape" ? "#f5f5f5" : schemes.paper.background,
    stroke: kind === "shape" ? "#171717" : schemes.paper.stroke,
    strokeWidth: kind === "shape" ? 1.5 : 1,
    colorScheme: "paper",
    shape: "rectangle",
    vertices: null,
    width: 220,
    height: 140,
    radius: 12,
    fontFamily: kind === "code" ? "jetbrains-mono" : "inter",
    fontWeight: 400,
    textAlign: "left",
    animations: [
      newAnimation(
        ["code", "text", "latex"].includes(kind)
          ? "typeIn"
          : kind === "bezier"
            ? "drawIn"
            : "fadeIn",
      ),
    ],
  };
}
export const initial: Document = {
  version: 3,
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
const validColor = (value: unknown) =>
  value === "transparent" ||
  (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value));
const finite = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
export function validateDocument(value: unknown): Document {
  const raw = value as Record<string, unknown>;
  if (
    !raw ||
    ![1, 2, 3].includes(raw.version as number) ||
    typeof raw.name !== "string" ||
    !finite(raw.duration) ||
    raw.duration < 1 ||
    raw.duration > 60 ||
    !validColor(raw.background) ||
    !Array.isArray(raw.items) ||
    raw.items.length > 100
  )
    throw Error("Choose a valid Animill project file.");
  const d = {
    ...raw,
    version: 3,
    items: raw.items.map((entry: Record<string, unknown>) => {
      const additions = {
        shape: "rectangle",
        vertices: null,
        width: 220,
        height: 140,
        radius: 12,
        fontFamily: entry.kind === "code" ? "jetbrains-mono" : "inter",
        fontWeight: 400,
        textAlign: "left",
      };
      if (raw.version === 3)
        return { vertices: null, fontFamily: additions.fontFamily, ...entry };
      if (raw.version === 2) return { ...additions, ...entry };
      if (
        !entry ||
        !["fade", "rise", "draw"].includes(entry.animation as string)
      )
        throw Error("This project contains invalid component settings.");
      const { name: _name, start, duration, animation, ...rest } = entry;
      return {
        ...additions,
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
      !["code", "latex", "bezier", "text", "shape"].includes(i.kind) ||
      typeof i.content !== "string" ||
      i.content.length > 20000 ||
      !validColor(i.color) ||
      !validColor(i.background) ||
      !validColor(i.stroke) ||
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
      ![
        "rectangle",
        "ellipse",
        "triangle",
        "circle",
        "diamond",
        "pentagon",
        "hexagon",
        "star",
        "polygon",
        "line",
        "arrow",
      ].includes(i.shape) ||
      (i.vertices !== null &&
        (!Array.isArray(i.vertices) ||
          i.vertices.length < (["line", "arrow"].includes(i.shape) ? 2 : 3) ||
          i.vertices.length > 128 ||
          !i.vertices.every(
            (p) =>
              Array.isArray(p) &&
              p.length === 2 &&
              p.every((n) => finite(n) && Math.abs(n) <= 100),
          ))) ||
      !Object.hasOwn(fonts, i.fontFamily) ||
      ![400, 500, 600, 700].includes(i.fontWeight) ||
      !["left", "center", "right"].includes(i.textAlign) ||
      ![i.width, i.height, i.radius].every(finite) ||
      i.width < 8 ||
      i.width > 2400 ||
      i.height < 8 ||
      i.height > 2400 ||
      i.radius < 0 ||
      i.radius > 120 ||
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
