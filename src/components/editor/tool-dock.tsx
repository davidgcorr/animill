import {
  Code2,
  Hand,
  Layers,
  MousePointer2,
  Spline,
  SquareFunction,
  Eye,
  EyeOff,
  Type,
  Shapes,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { IconButton } from "./icon-button";
import { itemLabel, type Item, type Kind, type ShapeKind } from "@/model";
import { useState } from "react";
import { ShapeChoices } from "./icon-choices";
export const kindIcons = {
  code: Code2,
  latex: SquareFunction,
  bezier: Spline,
  text: Type,
  shape: Shapes,
};
const labels: Record<Kind, string> = {
  code: "Add code",
  latex: "Add LaTeX",
  bezier: "Add Bézier curve",
  text: "Add text",
  shape: "Add shape",
};
export function ToolDock({
  tool,
  setTool,
  onAdd,
  items,
  selected,
  onSelect,
  onHide,
  onAddShape,
}: {
  tool: "select" | "hand";
  setTool: (t: "select" | "hand") => void;
  onAdd: (k: Kind) => void;
  onAddShape: (shape: ShapeKind) => void;
  items: Item[];
  selected: string | null;
  onSelect: (id: string) => void;
  onHide: (i: Item) => void;
}) {
  const [shapesOpen, setShapesOpen] = useState(false);
  return (
    <Card
      className="floating-panel creation-toolbar"
      role="toolbar"
      aria-label="Creation tools"
    >
      <IconButton
        label="Select (V)"
        active={tool === "select"}
        onClick={() => setTool("select")}
      >
        <MousePointer2 />
      </IconButton>
      <IconButton
        label="Pan canvas"
        active={tool === "hand"}
        onClick={() => setTool("hand")}
      >
        <Hand />
      </IconButton>
      <Separator orientation="vertical" className="!h-4 mx-1" />
      {(["code", "latex", "bezier", "text"] as Kind[]).map((kind) => {
        const Icon = kindIcons[kind];
        return (
          <IconButton
            key={kind}
            label={labels[kind]}
            onClick={() => onAdd(kind)}
          >
            <Icon />
          </IconButton>
        );
      })}
      <Popover open={shapesOpen} onOpenChange={setShapesOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            className="editor-icon shape-menu-trigger"
            aria-label="Add shape"
            title="Add shape"
          >
            <Shapes />
            <ChevronDown className="picker-chevron" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          aria-hidden={!shapesOpen}
          side="bottom"
          align="center"
          sideOffset={12}
          className="icon-choice-popover"
        >
          <div className="icon-choice-heading">Shapes</div>
          <ShapeChoices
            create
            onAddBezier={() => {
              onAdd("bezier");
              setShapesOpen(false);
            }}
            onChange={(shape) => {
              onAddShape(shape);
              setShapesOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
      <Separator orientation="vertical" className="!h-4 mx-1" />
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="editor-icon"
            aria-label="Objects"
          >
            <Layers />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          side="bottom"
          align="end"
          sideOffset={12}
          className="objects-popover w-64 p-2"
        >
          <div className="popover-heading">
            Objects<span>{items.length}</span>
          </div>
          {items.length === 0 ? (
            <p className="p-3 text-xs text-muted-foreground">
              Your canvas is ready. Add an idea.
            </p>
          ) : (
            [...items].reverse().map((i) => {
              const Icon = kindIcons[i.kind];
              return (
                <div
                  key={i.id}
                  className={
                    "object-row " + (selected === i.id ? "active" : "")
                  }
                >
                  <Button
                    variant="ghost"
                    className="object-select"
                    onClick={() => onSelect(i.id)}
                  >
                    <Icon className="size-4" />
                    <span>{itemLabel(i)}</span>
                  </Button>
                  <IconButton
                    label={i.hidden ? "Show object" : "Hide object"}
                    onClick={() => onHide(i)}
                  >
                    {i.hidden ? <EyeOff /> : <Eye />}
                  </IconButton>
                </div>
              );
            })
          )}
        </PopoverContent>
      </Popover>
    </Card>
  );
}
