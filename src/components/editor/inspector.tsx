import { useState } from "react";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Copy, Play, Plus, Spline, Trash2, X } from "lucide-react";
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
import { isOpenShape } from "@/shapes";
import { IconButton } from "./icon-button";
import { ColorPicker } from "./color-picker";
import {
  ShapeChoices,
  AnimationPicker,
  AnimationChoices,
} from "./icon-choices";
import {
  colors,
  fonts,
  schemes,
  animationEnd,
  animationTypes,
  animationLabels,
  newAnimation,
  itemLabel,
  type FontFamily,
  type Item,
  type Animation,
  type ColorScheme,
} from "@/model";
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
        value={+value.toFixed(2)}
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
export function SliderField({
  label,
  value,
  min = 0,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="property-field slider-number-field">
      <div className="slider-number-heading">
        <span>{label}</span>
        <Input
          aria-label={label}
          type="number"
          min={min}
          max={max}
          step={step}
          value={+value.toFixed(2)}
          onChange={(e) => {
            if (e.target.value === "") return;
            const number = Number(e.target.value);
            if (Number.isFinite(number))
              onChange(Math.max(min, Math.min(max, number)));
          }}
        />
      </div>
      <Slider
        aria-label={`${label} slider`}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([number]) => onChange(number)}
      />
    </div>
  );
}
function hexToHsl(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [0, 0, 0.5];
  const r = parseInt(clean.slice(0, 2), 16) / 255,
    g = parseInt(clean.slice(2, 4), 16) / 255,
    b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min,
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToHex(h: number, s: number, l: number): string {
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s,
    p = 2 * l - q;
  const toHex = (v: number) =>
    Math.round(Math.max(0, Math.min(255, v * 255)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(hue2rgb(p, q, h + 1 / 3))}${toHex(hue2rgb(p, q, h))}${toHex(hue2rgb(p, q, h - 1 / 3))}`;
}
function nearbyPalette(hex: string): string[] {
  const [h, s] = hexToHsl(hex);
  if (s < 0.06) return colors;
  return [0.18, 0.32, 0.48, 0.64, 0.8, 0.93].map((l) => hslToHex(h, s, l));
}
function ColorField({
  label,
  pickerLabel,
  value,
  onChange,
}: {
  label: string;
  pickerLabel?: string;
  value: string;
  onChange: (c: string) => void;
}) {
  const palette = nearbyPalette(value);
  return (
    <Label className="property-field">
      <span>{label}</span>
      <div className="color-swatches">
        {palette.map((c) => (
          <Button
            variant="ghost"
            size="icon-xs"
            key={c}
            aria-label={`Set ${label.toLowerCase()} ${c}`}
            className={
              value.toLowerCase() === c.toLowerCase()
                ? "color-swatch chosen"
                : "color-swatch"
            }
            style={{ backgroundColor: c }}
            onClick={() => onChange(c)}
          />
        ))}
        <ColorPicker
          label={pickerLabel ?? label}
          transparentLabel={`Set ${label.toLowerCase()} transparent`}
          value={value}
          onChange={onChange}
        />
      </div>
    </Label>
  );
}
export function Inspector({
  item,
  section,
  update,
  onClose,
  onDuplicate,
  onDelete,
  onPreview,
}: {
  item: Item;
  section: "appearance" | "animation";
  update: (p: Partial<Item>) => void;
  onClose: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onPreview: (start?: number) => void;
}) {
  const [addingAnimation, setAddingAnimation] = useState(false);
  function updateAnimation(id: string, patch: Partial<Animation>) {
    update({
      animations: item.animations.map((a) =>
        a.id === id ? { ...a, ...patch } : a,
      ),
    });
  }
  return (
    <Card
      className={"floating-panel inspector " + section + "-inspector"}
      aria-label={
        section === "appearance" ? "Object properties" : "Animation properties"
      }
    >
      <div className="inspector-header">
        <div className="flex items-center gap-2">
          <span className="property-dot" />
          <span>
            {section === "appearance" ? itemLabel(item) : "Animation"}
          </span>
        </div>
        <IconButton
          label={
            section === "appearance" ? "Deselect" : "Close animation properties"
          }
          onClick={onClose}
        >
          <X />
        </IconButton>
      </div>
      <div className="inspector-content">
        {section === "appearance" && (
          <>
            {["code", "latex", "text"].includes(item.kind) && (
              <Label className="property-field">
                <span>
                  {item.kind === "code"
                    ? "Code · JavaScript"
                    : item.kind === "text"
                      ? "Text content"
                      : "LaTeX expression"}
                </span>
                <Textarea
                  aria-label={
                    item.kind === "code"
                      ? "Code · JavaScript"
                      : item.kind === "text"
                        ? "Text content"
                        : "LaTeX expression"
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
            {item.kind === "shape" ? (
              <>
                <div className="property-field">
                  <span>Shape</span>
                  <ShapeChoices
                    value={item.shape}
                    onChange={(shape) =>
                      update({
                        shape,
                        vertices: null,
                        ...(shape === "circle" ? { height: item.width } : {}),
                      })
                    }
                  />
                  {item.vertices && (
                    <Button
                      variant="ghost"
                      size="xs"
                      className="reset-vertices"
                      onClick={() => update({ vertices: null })}
                    >
                      Reset vertices
                    </Button>
                  )}
                </div>
                {!isOpenShape(item.shape) && (
                  <>
                    {" "}
                    <ColorField
                      label="Fill"
                      value={item.background}
                      onChange={(background) => update({ background })}
                    />
                  </>
                )}
                <ColorField
                  label="Stroke"
                  value={item.stroke}
                  onChange={(stroke) => update({ stroke })}
                />
                <SliderField
                  label="Stroke width"
                  min={0}
                  max={12}
                  step={0.5}
                  value={item.strokeWidth}
                  onChange={(strokeWidth) => update({ strokeWidth })}
                />
                <div className="property-row">
                  <NumberField
                    label="Width"
                    min={8}
                    max={2400}
                    value={item.width}
                    onChange={(width) => update({ width })}
                  />
                  <NumberField
                    label="Height"
                    min={8}
                    max={2400}
                    value={item.height}
                    onChange={(height) => update({ height })}
                  />
                </div>
                {(item.vertices ||
                  !["circle", "ellipse"].includes(item.shape)) && (
                  <SliderField
                    label="Corner radius"
                    min={0}
                    max={120}
                    value={item.radius}
                    onChange={(radius) => update({ radius })}
                  />
                )}
              </>
            ) : item.kind === "code" ? (
              <>
                <Label className="property-field">
                  <span>Color scheme</span>
                  <Select
                    value={item.colorScheme}
                    onValueChange={(value) => {
                      const colorScheme = value as ColorScheme,
                        c = schemes[colorScheme];
                      update({
                        colorScheme,
                        background: c.background,
                        stroke: c.stroke,
                        color: c.text,
                      });
                    }}
                  >
                    <SelectTrigger aria-label="Color scheme">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(schemes).map(([key, c]) => (
                        <SelectItem key={key} value={key}>
                          <span
                            className="scheme-dot"
                            style={{
                              background: c.background,
                              borderColor: c.stroke,
                            }}
                          />
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Label>
                <ColorField
                  label="Background"
                  value={item.background}
                  onChange={(background) => update({ background })}
                />
                <ColorField
                  label="Stroke"
                  value={item.stroke}
                  onChange={(stroke) => update({ stroke })}
                />
                <ColorField
                  label="Text color"
                  value={item.color}
                  onChange={(color) => update({ color })}
                />
                <SliderField
                  label="Stroke width"
                  value={item.strokeWidth}
                  min={0}
                  max={12}
                  step={0.5}
                  onChange={(strokeWidth) => update({ strokeWidth })}
                />
              </>
            ) : (
              <ColorField
                label={item.kind === "bezier" ? "Stroke" : "Color"}
                pickerLabel="Custom color"
                value={item.color}
                onChange={(color) => update({ color })}
              />
            )}
            {(item.kind === "text" || item.kind === "code") && (
              <Label className="property-field">
                <span>Font</span>
                <Select
                  value={item.fontFamily}
                  onValueChange={(fontFamily) =>
                    update({ fontFamily: fontFamily as FontFamily })
                  }
                >
                  <SelectTrigger aria-label="Font family">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(fonts).map(([key, f]) => (
                      <SelectItem key={key} value={key}>
                        <span style={{ fontFamily: f.family }}>{f.label}</span>
                        {f.tag && (
                          <span className="ml-1.5 text-[10px] text-muted-foreground">
                            · {f.tag}
                          </span>
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Label>
            )}
            {item.kind === "text" && (
              <div className="property-row">
                <Label className="property-field">
                  <span>Weight</span>
                  <Select
                    value={String(item.fontWeight)}
                    onValueChange={(value) =>
                      update({
                        fontWeight: Number(value) as Item["fontWeight"],
                      })
                    }
                  >
                    <SelectTrigger aria-label="Font weight">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[400, 500, 600, 700].map((weight) => (
                        <SelectItem key={weight} value={String(weight)}>
                          {weight === 400
                            ? "Regular"
                            : weight === 500
                              ? "Medium"
                              : weight === 600
                                ? "Semibold"
                                : "Bold"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Label>
                <Label className="property-field">
                  <span>Alignment</span>
                  <Select
                    value={item.textAlign}
                    onValueChange={(textAlign) =>
                      update({ textAlign: textAlign as Item["textAlign"] })
                    }
                  >
                    <SelectTrigger aria-label="Text alignment">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="left">Left</SelectItem>
                      <SelectItem value="center">Center</SelectItem>
                      <SelectItem value="right">Right</SelectItem>
                    </SelectContent>
                  </Select>
                </Label>
              </div>
            )}
            {item.kind === "bezier" ? (
              <>
                <SliderField
                  label="Stroke width"
                  value={item.lineWidth}
                  min={1}
                  max={30}
                  onChange={(lineWidth) => update({ lineWidth })}
                />
                <p className="property-hint">
                  <Spline size={13} />
                  Drag the curve handles to change its shape.
                </p>
              </>
            ) : item.kind !== "shape" ? (
              <Label className="property-field">
                <span>
                  Font size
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
            ) : null}
            <p className="property-hint resize-hint">
              {item.kind === "shape"
                ? "Drag vertices to reshape. Hover an edge to add a point."
                : "Drag any corner to resize. Drag the object to move."}
            </p>
          </>
        )}
        {section === "animation" && (
          <>
            <div className="animation-section-heading">
              <span>
                Animations{" "}
                <span className="animation-count">
                  {item.animations.length}
                </span>
              </span>
              <IconButton
                label="Preview all animations"
                onClick={() => onPreview()}
              >
                <Play />
              </IconButton>
            </div>
            <div className="animation-list">
              {item.animations.map((a, index) => (
                <div
                  key={a.id}
                  className="animation-card"
                  role="group"
                  aria-label={`Animation ${index + 1}`}
                >
                  <div className="animation-card-header">
                    <span className="animation-index">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <AnimationPicker
                      kind={item.kind}
                      value={a.type}
                      label={`Animation ${index + 1} type`}
                      onChange={(type) => updateAnimation(a.id, { type })}
                    />
                    <IconButton
                      label={`Preview animation ${index + 1}`}
                      onClick={() => onPreview(a.start)}
                    >
                      <Play />
                    </IconButton>
                    <IconButton
                      label={`Remove animation ${index + 1}`}
                      onClick={() =>
                        update({
                          animations: item.animations.filter(
                            (animation) => animation.id !== a.id,
                          ),
                        })
                      }
                    >
                      <X />
                    </IconButton>
                  </div>
                  <div className="property-row">
                    <NumberField
                      label="Start (s)"
                      value={a.start}
                      min={0}
                      max={60 - a.duration}
                      step={0.1}
                      onChange={(start) => updateAnimation(a.id, { start })}
                    />
                    <NumberField
                      label="Duration (s)"
                      value={a.duration}
                      min={0.1}
                      max={60 - a.start}
                      step={0.1}
                      onChange={(duration) =>
                        updateAnimation(a.id, { duration })
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
            {item.animations.length === 0 && (
              <p className="property-hint mb-3">
                No animations yet. Your object stays visible.
              </p>
            )}
            <Popover open={addingAnimation} onOpenChange={setAddingAnimation}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="add-animation"
                  disabled={item.animations.length >= 50}
                  aria-label="Add animation"
                >
                  <Plus className="size-3" />
                  Add animation
                </Button>
              </PopoverTrigger>
              <PopoverContent
                aria-hidden={!addingAnimation}
                side="left"
                align="end"
                className="icon-choice-popover"
              >
                <div className="icon-choice-heading">Add animation</div>
                <AnimationChoices
                  kind={item.kind}
                  onChange={(type) => {
                    const start = Math.min(
                      59.9,
                      Math.round((animationEnd(item) + 0.2) * 10) / 10,
                    );
                    update({
                      animations: [
                        ...item.animations,
                        newAnimation(
                          type,
                          start,
                          Math.min(1.2, +(60 - start).toFixed(2)),
                        ),
                      ],
                    });
                    setAddingAnimation(false);
                  }}
                />
              </PopoverContent>
            </Popover>
            <p className="property-hint animation-hint">
              Set a start time for each effect. Overlap effects to combine them.
            </p>
          </>
        )}
      </div>
      {section === "appearance" && (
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
      )}
    </Card>
  );
}
