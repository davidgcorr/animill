import { useRef, useState } from "react";
import type React from "react";
import { shapeVertices, isOpenShape } from "@/shapes";
import type { Item, Point } from "@/model";
export function ShapeHandles({
  item,
  zoom,
  onVertex,
  onInsert,
}: {
  item: Item;
  zoom: number;
  onVertex: (e: React.PointerEvent, index: number) => void;
  onInsert: (e: React.PointerEvent, edge: number, point: Point) => void;
}) {
  const group = useRef<SVGGElement>(null),
    [ghost, setGhost] = useState<{ edge: number; point: Point } | null>(null);
  const points = shapeVertices(item),
    screenScale = item.scale * zoom;
  const edges = isOpenShape(item.shape) ? points.slice(0, -1) : points;
  function hover(e: React.PointerEvent) {
    if (
      e.buttons ||
      points.length >= 128 ||
      (e.target as Element).closest("[data-vertex]")
    ) {
      setGhost(null);
      return;
    }
    const matrix = group.current?.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    );
    let nearest: { edge: number; point: Point; distance: number } | null = null;
    edges.forEach((a, index) => {
      const b = points[(index + 1) % points.length],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        length = dx * dx + dy * dy;
      if (!length) return;
      const t = Math.max(
          0,
          Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / length),
        ),
        point: Point = [a[0] + t * dx, a[1] + t * dy],
        distance = Math.hypot(p.x - point[0], p.y - point[1]);
      if (!nearest || distance < nearest.distance)
        nearest = { edge: index, point, distance };
    });
    if (nearest) {
      const match = nearest as { edge: number; point: Point; distance: number };
      const edgeEnd = points[(match.edge + 1) % points.length],
        edgeStart = points[match.edge];
      const clearance = Math.min(
        11,
        Math.hypot(edgeEnd[0] - edgeStart[0], edgeEnd[1] - edgeStart[1]) *
          screenScale *
          0.22,
      );
      const nearVertex = points.some(
        (vertex) =>
          Math.hypot(vertex[0] - match.point[0], vertex[1] - match.point[1]) *
            screenScale <
          clearance,
      );
      setGhost(
        match.distance * screenScale <= 10 && !nearVertex ? match : null,
      );
    }
  }
  return (
    <g
      className="shape-handles"
      transform={`scale(${item.scale})`}
      ref={group}
      onPointerMove={hover}
      onPointerLeave={() => setGhost(null)}
    >
      {edges.map((a, index) => {
        const b = points[(index + 1) % points.length];
        return (
          <line
            key={`edge-${index}`}
            className="shape-edge-hit"
            x1={a[0]}
            y1={a[1]}
            x2={b[0]}
            y2={b[1]}
            strokeWidth={18 / screenScale}
            data-edge={index}
            onPointerDown={(e) => e.stopPropagation()}
          />
        );
      })}
      {points.map((p, index) => (
        <circle
          key={index}
          data-vertex={index}
          aria-label={`Shape vertex ${index + 1}`}
          className="shape-vertex"
          cx={p[0]}
          cy={p[1]}
          r={3.5 / screenScale}
          vectorEffect="non-scaling-stroke"
          onPointerDown={(e) => onVertex(e, index)}
        />
      ))}
      {ghost && (
        <g
          className="vertex-insert"
          aria-label="Add vertex"
          transform={`translate(${ghost.point[0]},${ghost.point[1]})`}
          onPointerDown={(e) => {
            onInsert(e, ghost.edge, ghost.point);
            setGhost(null);
          }}
        >
          <circle r={7 / screenScale} className="vertex-insert-hit" />
          <circle
            r={5 / screenScale}
            className="vertex-insert-dot"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={`M ${-2.5 / screenScale} 0 H ${2.5 / screenScale} M 0 ${-2.5 / screenScale} V ${2.5 / screenScale}`}
            vectorEffect="non-scaling-stroke"
          />
        </g>
      )}
    </g>
  );
}
