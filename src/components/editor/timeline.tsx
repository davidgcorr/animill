import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Repeat2,
  SkipBack,
  SlidersHorizontal,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { IconButton } from "./icon-button";
import { NumberField } from "./inspector";
import { kindIcons } from "./tool-dock";
import {
  animationEnd,
  itemLabel,
  animationLabels,
  type Document,
} from "@/model";
export function Timeline({
  doc,
  frame,
  playing,
  loop,
  expanded,
  setExpanded,
  onPlay,
  onSeek,
  onLoop,
  onDuration,
  selected,
  onSelect,
}: {
  doc: Document;
  frame: number;
  playing: boolean;
  loop: boolean;
  expanded: boolean;
  setExpanded: (b: boolean) => void;
  onPlay: () => void;
  onSeek: (f: number) => void;
  onLoop: (b: boolean) => void;
  onDuration: (n: number) => void;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <Collapsible open={expanded} onOpenChange={setExpanded} asChild>
      <Card
        className={
          "floating-panel timeline-panel " + (expanded ? "expanded" : "")
        }
        aria-label="Animation playback"
      >
        <div className="playback-bar">
          <IconButton label="Back to start" onClick={() => onSeek(0)}>
            <SkipBack />
          </IconButton>
          <IconButton
            label={playing ? "Pause" : "Play"}
            active={playing}
            className="play-button"
            onClick={onPlay}
          >
            {playing ? (
              <Pause fill="currentColor" />
            ) : (
              <Play fill="currentColor" />
            )}
          </IconButton>
          <span className="timecode">
            {(frame / 30).toFixed(2)}
            <span>/ {doc.duration.toFixed(2)}s</span>
          </span>
          <Slider
            className="transport-slider"
            aria-label="Timeline playhead"
            min={0}
            max={doc.duration * 30 - 1}
            step={1}
            value={[frame]}
            onValueChange={([f]) => onSeek(f)}
          />
          <IconButton
            label="Toggle loop"
            active={loop}
            onClick={() => onLoop(!loop)}
          >
            <Repeat2 />
          </IconButton>
          <Separator orientation="vertical" className="!h-5 mx-1" />
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Playback settings"
                className="editor-icon"
              >
                <SlidersHorizontal />
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" className="w-60 p-4" sideOffset={14}>
              <div className="popover-heading !p-0 !mb-4">
                Playback settings
              </div>
              <NumberField
                label="Scene duration"
                min={Math.max(1, ...doc.items.map(animationEnd))}
                max={60}
                value={doc.duration}
                onChange={onDuration}
              />
              <Label className="flex justify-between text-xs mt-4">
                Loop animation
                <Switch checked={loop} onCheckedChange={onLoop} />
              </Label>
              <p className="property-hint mt-4">
                30 frames per second · up to 60 seconds
              </p>
            </PopoverContent>
          </Popover>
          <IconButton
            label={expanded ? "Collapse timeline" : "Expand timeline"}
            active={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <ChevronDown /> : <ChevronUp />}
          </IconButton>
        </div>
        <CollapsibleContent>
          <div className="tracks">
            <div className="track-labels">
              <div className="track-heading">OBJECTS</div>
              {doc.items.map((i) => {
                const Icon = kindIcons[i.kind];
                return (
                  <Button
                    variant="ghost"
                    key={i.id}
                    onClick={() => onSelect(i.id)}
                    className={
                      "track-name " + (selected === i.id ? "active" : "")
                    }
                    style={{
                      height: Math.max(31, i.animations.length * 24 + 8),
                    }}
                  >
                    <Icon className="size-3" />
                    <span>{itemLabel(i)}</span>
                  </Button>
                );
              })}
            </div>
            <div className="track-lanes">
              <div className="ruler">
                {Array.from({ length: 7 }, (_, i) => (
                  <span key={i}>{+((i * doc.duration) / 6).toFixed(1)}s</span>
                ))}
              </div>
              {doc.items.map((i) => (
                <div
                  key={i.id}
                  className="track-lane"
                  style={{ height: Math.max(31, i.animations.length * 24 + 8) }}
                >
                  {i.animations.map((a, index) => (
                    <Button
                      variant="ghost"
                      key={a.id}
                      title={`${itemLabel(i)} · ${animationLabels[a.type]}`}
                      onClick={() => onSelect(i.id)}
                      className={
                        "clip " +
                        i.kind +
                        (selected === i.id ? " selected-clip" : "")
                      }
                      style={{
                        left: `${(a.start / doc.duration) * 100}%`,
                        width: `${(a.duration / doc.duration) * 100}%`,
                        top: 5 + index * 24,
                        zIndex: index + 1,
                      }}
                    >
                      <span className="diamond" />
                      {animationLabels[a.type]}
                      <span className="diamond" />
                    </Button>
                  ))}
                </div>
              ))}
              <div
                className="playhead"
                style={{ left: `${(frame / (doc.duration * 30)) * 100}%` }}
              >
                <span />
              </div>
            </div>
          </div>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
