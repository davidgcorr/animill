import type { Item, Point, ShapeKind } from "./model";
export const shapeKinds: ShapeKind[] = [
  "rectangle",
  "triangle",
  "circle",
  "ellipse",
  "diamond",
  "pentagon",
  "hexagon",
  "star",
  "polygon",
  "line",
  "arrow",
];
export const shapeLabels: Record<ShapeKind, string> = {
  rectangle: "Rectangle",
  triangle: "Triangle",
  circle: "Circle",
  ellipse: "Ellipse",
  diamond: "Diamond",
  pentagon: "Pentagon",
  hexagon: "Hexagon",
  star: "Star",
  polygon: "Polygon",
  line: "Line",
  arrow: "Arrow",
};
export function isOpenShape(shape: ShapeKind) {
  return shape === "line" || shape === "arrow";
}
export function normalizedVertices(
  item: Pick<Item, "shape" | "vertices">,
): Point[] {
  if (item.vertices) return item.vertices;
  if (isOpenShape(item.shape))
    return [
      [-0.5, 0],
      [0.5, 0],
    ];
  if (item.shape === "rectangle")
    return [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ];
  if (item.shape === "triangle")
    return [
      [0, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ];
  if (item.shape === "diamond")
    return [
      [0, -0.5],
      [0.5, 0],
      [0, 0.5],
      [-0.5, 0],
    ];
  const count =
    item.shape === "circle" || item.shape === "ellipse"
      ? 32
      : item.shape === "hexagon"
        ? 6
        : item.shape === "star"
          ? 10
          : 5;
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 - Math.PI / 2,
      radius = item.shape === "star" && index % 2 ? 0.23 : 0.5;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius] as Point;
  });
}
export function shapeVertices(item: Item): Point[] {
  return normalizedVertices(item).map(([x, y]) => [
    x * item.width,
    y * item.height,
  ]);
}
export function shapePreset(shape: ShapeKind): Partial<Item> {
  return {
    shape,
    vertices: null,
    ...(isOpenShape(shape)
      ? {
          width: 240,
          height: 140,
          background: "transparent",
          radius: 0,
          strokeWidth: 3,
        }
      : {}),
    ...(isOpenShape(shape)
      ? {}
      : shape === "circle"
        ? { height: 220, width: 220 }
        : shape === "rectangle" || shape === "ellipse"
          ? { width: 220, height: 140 }
          : { width: 200, height: 200 }),
  };
}
