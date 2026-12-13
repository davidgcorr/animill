import { easeInOutCubic } from "@motion-canvas/core";
import type { Item } from "./model";
/** Sample every channel from absolute time, so seeking and overlapping effects are deterministic.
 * Later-starting effects on the same channel take over; effects on different channels combine. */
export function sampleAnimations(item: Item, time: number) {
  const ordered = item.animations
    .map((a, index) => ({ ...a, index }))
    .sort((a, b) => a.start - b.start || a.index - b.index);
  const firstEntrance = ordered.find(
    (a) => a.type === "fadeIn" || a.type === "riseIn",
  );
  let opacity = firstEntrance && time < firstEntrance.start ? 0 : 1,
    offsetY = 0,
    reveal = ordered.some(
      (a) => a.type === "drawIn" || a.type === "selfBuild",
    )
      ? 0
      : 1,
    fillReveal = ordered.some((a) => a.type === "selfBuild") ? 0 : 1,
    scale = 1;
  const characters = Array.from(item.content);
  let visible = characters.length;
  const firstTyping = ordered.find(
    (a) => a.type === "typeIn" || a.type === "typeOut",
  );
  let typing = firstTyping?.type === "typeIn" ? 0 : 1;
  if (firstTyping?.type === "typeIn") visible = 0;
  for (const a of ordered) {
    if (time < a.start) continue;
    const progress = Math.max(0, Math.min(1, (time - a.start) / a.duration)),
      eased = easeInOutCubic(progress);
    switch (a.type) {
      case "fadeIn":
        opacity = eased;
        break;
      case "riseIn":
        opacity = eased;
        offsetY = 35 * item.scale * (1 - eased);
        break;
      case "fadeOut":
        opacity = 1 - eased;
        break;
      case "drawIn":
        reveal = eased;
        break;
      case "selfBuild":
        reveal = easeInOutCubic(Math.min(1, progress / 0.65));
        fillReveal = easeInOutCubic(Math.max(0, Math.min(1, (progress - 0.5) / 0.5)));
        break;
      case "typeIn":
        typing = progress;
        visible = Math.floor(characters.length * progress + 1e-8);
        break;
      case "typeOut":
        typing = 1 - progress;
        visible = Math.ceil(characters.length * (1 - progress) - 1e-8);
        break;
      case "pulse":
        scale = 1 + 0.12 * Math.sin(Math.PI * progress);
        break;
    }
  }
  // Slice Unicode code points to keep emoji and other surrogate pairs intact.
  const code = characters.slice(0, visible).join("");
  return { opacity, offsetY, reveal, fillReveal, scale, code, typing };
}
