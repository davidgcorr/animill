import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Hand,
  Layers,
  MousePointer2,
  Spline,
  SquareFunction,
  Eye,
  EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { IconButton } from "./icon-button";
import { itemLabel, type Item, type Kind } from "@/model";
export const kindIcons = { code: Code2, latex: SquareFunction, bezier: Spline };
export function ToolDock({
  expanded,
  setExpanded,
  tool,
  setTool,
  onAdd,
  items,
  selected,
  onSelect,
  onHide,
}: {
  expanded: boolean;
  setExpanded: (b: boolean) => void;
  tool: "select" | "hand";
  setTool: (t: "select" | "hand") => void;
  onAdd: (k: Kind) => void;
  items: Item[];
  selected: string | null;
  onSelect: (id: string) => void;
  onHide: (i: Item) => void;
}) {
  const toolButton = (
    label: string,
    Icon: typeof Hand,
    action: () => void,
    shortcut: string,
    active = false,
    tone = "",
  ) => (
    <Tooltip key={label}>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          aria-label={label}
          title={label}
          aria-pressed={active}
          className={"dock-tool " + (active ? "is-active " : "") + tone}
          onClick={action}
        >
          <Icon className="size-[18px]" />
          <CollapsibleContent className="dock-tool-label">
            <span>{label}</span>
            <kbd>{shortcut}</kbd>
          </CollapsibleContent>
        </Button>
      </TooltipTrigger>
      {!expanded && (
        <TooltipContent side="right" sideOffset={13}>
          {label}
          <kbd className="ml-3">{shortcut}</kbd>
        </TooltipContent>
      )}
    </Tooltip>
  );
  return (
    <Collapsible open={expanded} onOpenChange={setExpanded} asChild>
      <Card
        className={"floating-panel tool-dock " + (expanded ? "expanded" : "")}
        aria-label="Creation tools"
      >
        <div className="dock-top">
          <span className="dock-title">TOOLBOX</span>
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={expanded ? "Collapse tools" : "Expand tools"}
              className="editor-icon"
            >
              {expanded ? <ChevronLeft /> : <ChevronRight />}
            </Button>
          </CollapsibleTrigger>
        </div>
        <Separator />
        {toolButton(
          "Select",
          MousePointer2,
          () => setTool("select"),
          "V",
          tool === "select",
        )}
        {toolButton(
          "Pan canvas",
          Hand,
          () => setTool("hand"),
          "H",
          tool === "hand",
        )}
        <Separator />
        <div className="dock-section-label">CREATE</div>
        {(["code", "latex", "bezier"] as Kind[]).map((kind, index) =>
          toolButton(
            kind === "code"
              ? "Add code"
              : kind === "latex"
                ? "Add LaTeX"
                : "Add Bézier curve",
            kindIcons[kind],
            () => onAdd(kind),
            String(index + 1),
            false,
            kind,
          ),
        )}
        <Separator />
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              className="dock-tool"
              aria-label="Objects"
              title="Objects"
            >
              <Layers className="size-[18px]" />
              <CollapsibleContent className="dock-tool-label">
                <span>Objects</span>
                <span className="object-count">{items.length}</span>
              </CollapsibleContent>
            </Button>
          </PopoverTrigger>
          <PopoverContent
            side="right"
            align="end"
            sideOffset={13}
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
    </Collapsible>
  );
}
