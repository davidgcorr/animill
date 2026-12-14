import { useState } from "react";
import {
  ChevronDown,
  Square,
  RectangleHorizontal,
  Triangle,
  Circle,
  Diamond,
  Pentagon,
  Hexagon,
  Star,
  Octagon,
  Activity,
  Sunrise,
  Sunset,
  MoveUp,
  TextCursor,
  Delete,
  PenLine,
  Blocks,
  Minus,
  ArrowRight,
  Spline,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { shapeKinds, shapeLabels } from "@/shapes";
import {
  animationLabels,
  animationTypes,
  type ShapeKind,
  type AnimationType,
  type Kind,
} from "@/model";
export const shapeIcons = {
  rectangle: RectangleHorizontal,
  triangle: Triangle,
  circle: Circle,
  ellipse: Circle,
  diamond: Diamond,
  pentagon: Pentagon,
  hexagon: Hexagon,
  star: Star,
  polygon: Octagon,
  line: Minus,
  arrow: ArrowRight,
};
const animationIcons: Record<AnimationType, typeof Square> = {
  fadeIn: Sunrise,
  fadeOut: Sunset,
  riseIn: MoveUp,
  typeIn: TextCursor,
  typeOut: Delete,
  drawIn: PenLine,
  selfBuild: Blocks,
  pulse: Activity,
};
export function ShapeChoices({
  value,
  onChange,
  create = false,
  onAddBezier,
}: {
  value?: ShapeKind;
  onChange: (shape: ShapeKind) => void;
  create?: boolean;
  onAddBezier?: () => void;
}) {
  return (
    <div
      className={create ? "icon-choice-grid" : "icon-choice-row"}
      role="group"
      aria-label={create ? "Create a shape" : "Shape presets"}
    >
      {shapeKinds.map((shape) => {
        const Icon = shapeIcons[shape];
        return (
          <Tooltip key={shape}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`${create ? "Create" : "Choose"} ${shapeLabels[shape].toLowerCase()}`}
                title={shapeLabels[shape]}
                aria-pressed={value === shape}
                className={"icon-choice " + (value === shape ? "chosen" : "")}
                onClick={() => onChange(shape)}
              >
                <Icon className={shape === "ellipse" ? "ellipse-icon" : ""} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{shapeLabels[shape]}</TooltipContent>
          </Tooltip>
        );
      })}
      {create && onAddBezier && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="icon-choice"
              aria-label="Create Bézier curve"
              title="Bézier curve"
              onClick={onAddBezier}
            >
              <Spline />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Bézier curve</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}
export function AnimationPicker({
  kind,
  value,
  onChange,
  label,
}: {
  kind: Kind;
  value: AnimationType;
  onChange: (type: AnimationType) => void;
  label: string;
}) {
  const [open, setOpen] = useState(false),
    Icon = animationIcons[value];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          className="animation-type-trigger"
          aria-label={label}
          title={animationLabels[value]}
        >
          <Icon />
          <span>{animationLabels[value]}</span>
          <ChevronDown className="picker-chevron" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-hidden={!open}
        className="icon-choice-popover"
        side="left"
        align="start"
        sideOffset={10}
      >
        <div className="icon-choice-heading">Animation</div>
        <AnimationChoices
          kind={kind}
          value={value}
          onChange={(type) => {
            onChange(type);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

export function AnimationChoices({
  kind,
  value,
  onChange,
}: {
  kind: Kind;
  value?: AnimationType;
  onChange: (type: AnimationType) => void;
}) {
  return (
    <div className="icon-choice-row" role="group" aria-label="Animation types">
      {animationTypes(kind).map((type) => {
        const TypeIcon = animationIcons[type];
        return (
          <Tooltip key={type}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={animationLabels[type]}
                title={animationLabels[type]}
                aria-pressed={type === value}
                className={"icon-choice " + (type === value ? "chosen" : "")}
                onClick={() => {
                  onChange(type);
                }}
              >
                <TypeIcon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{animationLabels[type]}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
