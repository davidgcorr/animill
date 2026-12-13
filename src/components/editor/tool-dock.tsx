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
import { itemLabel, type Item, type Kind } from "@/model";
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
}: {
  tool: "select" | "hand";
  setTool: (t: "select" | "hand") => void;
  onAdd: (k: Kind) => void;
  items: Item[];
  selected: string | null;
  onSelect: (id: string) => void;
  onHide: (i: Item) => void;
}) {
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
      {(["code", "latex", "bezier", "text", "shape"] as Kind[]).map((kind) => {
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
