import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
export function ColorPicker({
  label,
  value,
  onChange,
  transparentLabel,
}: {
  label: string;
  value: string;
  onChange: (color: string) => void;
  transparentLabel?: string;
}) {
  const opaque = useRef(value === "transparent" ? "#171717" : value);
  if (value !== "transparent") opaque.current = value;
  return (
    <span className="color-picker-pair">
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={
          transparentLabel ?? `Set ${label.toLowerCase()} transparent`
        }
        title="Transparent"
        aria-pressed={value === "transparent"}
        className={
          "transparent-swatch " + (value === "transparent" ? "chosen" : "")
        }
        onClick={() => onChange("transparent")}
      />
      <Input
        className="color-picker"
        type="color"
        aria-label={label}
        value={value === "transparent" ? opaque.current : value}
        onClick={() => {
          if (value === "transparent") onChange(opaque.current);
        }}
        onChange={(event) => onChange(event.target.value)}
      />
    </span>
  );
}
