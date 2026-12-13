import { Copy, Play, Spline, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { IconButton } from "./icon-button";
import { colors, type Item } from "@/model";
export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <Label className="property-field">
      <span>{label}</span>
      <Input
        aria-label={label}
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          if (e.target.value === "") return;
          let n = Number(e.target.value);
          if (!Number.isFinite(n)) return;
          if (min !== undefined) n = Math.max(min, n);
          if (max !== undefined) n = Math.min(max, n);
          onChange(n);
        }}
      />
    </Label>
  );
}
export function Inspector({
  item,
  duration,
  update,
  onClose,
  onDuplicate,
  onDelete,
  onPreview,
}: {
  item: Item;
  duration: number;
  update: (p: Partial<Item>) => void;
  onClose: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onPreview: () => void;
}) {
  return (
    <Card className="floating-panel inspector" aria-label="Object properties">
      <div className="inspector-header">
        <div className="flex items-center gap-2">
          <span className="property-dot" />
          <span>Object properties</span>
        </div>
        <IconButton label="Deselect" onClick={onClose}>
          <X />
        </IconButton>
      </div>
      <div className="inspector-content">
        <Label className="property-field">
          <span>Name</span>
          <Input
            aria-label="Name"
            value={item.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </Label>
        {item.kind !== "bezier" && (
          <Label className="property-field">
            <span>
              {item.kind === "code" ? "Code · JavaScript" : "LaTeX expression"}
            </span>
            <Textarea
              aria-label={
                item.kind === "code" ? "Code · JavaScript" : "LaTeX expression"
              }
              spellCheck={false}
              rows={item.kind === "code" ? 6 : 3}
              value={item.content}
              onChange={(e) => update({ content: e.target.value })}
            />
          </Label>
        )}
        <Separator />
        <div className="property-section-title">Appearance</div>
        <Label className="property-field">
          <span>{item.kind === "bezier" ? "Stroke" : "Color"}</span>
          <div className="color-swatches">
            {colors.map((c) => (
              <Button
                variant="ghost"
                size="icon-xs"
                key={c}
                aria-label={`Set color ${c}`}
                className={
                  item.color === c ? "color-swatch chosen" : "color-swatch"
                }
                style={{ backgroundColor: c }}
                onClick={() => update({ color: c })}
              />
            ))}
            <Input
              className="color-picker"
              type="color"
              aria-label="Custom color"
              value={item.color}
              onChange={(e) => update({ color: e.target.value })}
            />
          </div>
        </Label>
        <div className="property-row">
          <NumberField
            label="X position"
            value={item.x}
            onChange={(x) => update({ x })}
          />
          <NumberField
            label="Y position"
            value={item.y}
            onChange={(y) => update({ y })}
          />
        </div>
        {item.kind === "bezier" ? (
          <>
            <NumberField
              label="Stroke width"
              value={item.lineWidth}
              min={1}
              max={30}
              onChange={(lineWidth) => update({ lineWidth })}
            />
            <p className="property-hint">
              <Spline size={13} />
              Drag the four handles to shape your curve.
            </p>
          </>
        ) : (
          <Label className="property-field">
            <span>
              Font size{" "}
              <span className="float-right tabular-nums">
                {item.fontSize}px
              </span>
            </span>
            <Slider
              aria-label="Font size"
              min={8}
              max={120}
              step={1}
              value={[item.fontSize]}
              onValueChange={([fontSize]) => update({ fontSize })}
            />
          </Label>
        )}
        <Separator />
        <div className="property-section-title">Motion</div>
        <Label className="property-field">
          <span>Entrance</span>
          <Select
            value={item.animation}
            onValueChange={(animation) =>
              update({ animation: animation as Item["animation"] })
            }
          >
            <SelectTrigger aria-label="Entrance">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="rise">Rise in</SelectItem>
              <SelectItem value="fade">Fade in</SelectItem>
              {item.kind !== "latex" && (
                <SelectItem value="draw">
                  {item.kind === "code" ? "Type in" : "Draw in"}
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        </Label>
        <div className="property-row">
          <NumberField
            label="Start (s)"
            value={item.start}
            min={0}
            max={duration - item.duration}
            step={0.1}
            onChange={(start) => update({ start })}
          />
          <NumberField
            label="Duration (s)"
            value={item.duration}
            min={0.1}
            max={duration - item.start}
            step={0.1}
            onChange={(duration) => update({ duration })}
          />
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="w-full text-xs"
          onClick={onPreview}
        >
          <Play className="size-3" />
          Preview animation
        </Button>
      </div>
      <div className="inspector-footer">
        <IconButton label="Duplicate object" onClick={onDuplicate}>
          <Copy />
        </IconButton>
        <span>Changes save automatically</span>
        <IconButton
          label="Delete object"
          className="text-destructive"
          onClick={onDelete}
        >
          <Trash2 />
        </IconButton>
      </div>
    </Card>
  );
}
