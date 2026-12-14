# Animill

A client-side animation editor built with React, TypeScript, Vite, shadcn/ui, and Motion Canvas. No account or application server required.

## Run

```sh
npm install
npm run dev
```

Open the local address printed by Vite. Start with the example, or use the project menu to create a blank project.

## Create

- Add **code**, **LaTeX**, **Bézier curves**, **text**, and **shapes** from the floating top toolbar. Open Objects to select or hide layers.
- Edit content and appearance in the **left** inspector. Code supports background, stroke, text color, and syntax color schemes. Text supports weight and alignment. The shape tool opens an icon submenu with rectangles, triangles, circles, ellipses, diamonds, pentagons, hexagons, stars, polygons, lines, arrows, and Bézier curves. Shape presets and animation types use icon rows in the inspector. Stroke width and corner radius pair sliders with numeric inputs. Every color picker has a checkerboard transparent swatch beside it.
- Add and customize multiple timed effects in the **right** inspector: fade in/out, rise, pulse, type in/out for code, text, and LaTeX, and curve draw-in. Each effect has independent timing, a preview, and its own timeline clip. On phones, switch between the two inspectors with the Appearance and Animation tabs.
- Pan by scrolling, dragging the background, using the hand tool, or holding Space while dragging. Ctrl/Cmd + scroll zooms around the pointer; **F** fits all objects.
- Drag objects to move them; drag any corner to resize proportionally while keeping the opposite corner anchored. Circular Bézier handles edit the curve geometry. Selected shapes expose draggable vertices; hover an edge to see a faint insertion point and click to add it. Custom vertices support undo/redo, saving, and all exports. Reset vertices restores the preset outline.
- Play, pause, loop, and scrub an animation of up to 60 seconds. Expand the bottom transport to see individual animation tracks.
- Undo/redo, duplicate, hide, or delete objects. Projects automatically save to browser local storage. Import/export JSON to move or back up editable projects.

Shortcuts: **1 / 2 / 3 / 4 / 5** add code / LaTeX / curve / text / shape, **V / H** select the pointer or hand tool, tapping **Space** plays or pauses, **Delete** removes the selection, **Escape** deselects, and **Cmd/Ctrl+Z** / **Cmd/Ctrl+Shift+Z** undo / redo.

## Export

Use the icon buttons at the top right:

- **Project** saves editable JSON; **PNG** captures the current view.
- **GIF** creates a looping animated GIF.
- **Video** creates a WebM video; MP4 is also available when the browser supports H.264 encoding. Unsupported codecs show a message so you can select another format.

Choose fit-all framing (16:9) or the current view, a width of 640 or 1280 pixels, and 10, 15, or 30 fps. Rendering shows progress and can be canceled. Editor controls and the canvas grid are excluded. Export captures the whole animation from start to finish, independently of the preview playhead.

PNG, GIF, and iframe exports preserve transparent canvas backgrounds; GIF uses one-bit transparency. Video exports use a white backdrop for transparent canvases.

Exports run locally. GIF uses gifenc; video uses Mediabunny and the browser’s WebCodecs API. Each frame has an explicit timestamp, so rendering speed does not affect playback duration. The final frame includes the completed animation state. Export encoders load only when needed.

## Architecture

React owns a serializable project document. `src/engine.ts` creates native Motion Canvas `Code`, `Latex`, `Txt`, `CubicBezier`, `Rect` and `Line` nodes. Motion Canvas `Player` handles preview playback and seeking; `Stage` renders the canvas. A separate SVG overlay handles selection, dragging, proportional resizing, and curve controls. `src/viewport.ts` maps between world and screen coordinates. Camera changes do not rebuild the animation.

`src/animation.ts` samples effects from absolute time inside a Motion Canvas tween. Code and text reveal Unicode characters progressively in a stable layout. LaTeX reveals vector glyphs from the fully parsed formula, preserving fractions, commands, and layout throughout typing. Effects on different channels combine; a later-starting effect takes over an earlier effect on the same channel. `src/export.ts` uses the same sampler and native scene renderer to produce export frames. Exports never move the editor playhead.

Project schema v3 stores text and shape settings alongside animation arrays and appearance properties. Existing v1/v2 project files and browser saves migrate automatically.

The black-and-white UI uses shadcn components in `src/components/ui`, configured by `components.json`, with Radix primitives and Tailwind CSS v4. Editor panels live in `src/components/editor`. There is no dynamic code evaluation: code snippets are displayed as text.

The preview fills the infinite viewport at 30 fps and uses screen pixel density up to 2×. Arbitrary keyframes, audio, code execution, and collaborative editing are outside this version. MathJax ships in the client bundle for LaTeX. Google Fonts are optional; system fonts work offline.

## Checks

```sh
npm run build
npx playwright install chromium
npm test
```

For an installed Chrome, use `PLAYWRIGHT_CHANNEL=chrome npm test`. To test an existing server, also set `PLAYWRIGHT_BASE_URL=http://127.0.0.1:5173`.

Browser tests cover rendering, playback, resizing, typing and backward seeking, appearance, multi-effect timing, migration, importing/exporting, responsive panels, and cancellation. Export tests decode GIF frames and play exported video to validate dimensions, animation changes, and duration.

Deploy the generated `dist/` folder to any static host after `npm run build`.
