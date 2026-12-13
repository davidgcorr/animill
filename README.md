# Animill

A small, client-side animation editor built with React, TypeScript, Vite, shadcn/ui, and Motion Canvas. No account or application server required.

## Run

```sh
npm install
npm run dev
```

Open the local address printed by Vite. Start with the example, or use the menu next to the project title to create a blank project.

## Create

- Add **code**, **LaTeX**, or a **cubic Bézier curve** from the floating icon dock. Expand it for labels and shortcuts; open Objects to select or hide layers.
- Pan the infinite canvas by scrolling, dragging its background, using the hand tool, or holding Space while dragging. Ctrl/Cmd + scroll zooms around the pointer; **F** fits all objects.
- Select and drag objects to move them. Drag any corner to resize proportionally; the opposite corner stays anchored. Drag a selected curve’s circular handles to edit its geometry.
- Edit content and appearance in the floating inspector. Code supports background, stroke color/width, text color, and Paper, Midnight, Solarized, or Plain syntax color schemes.
- Add multiple timed effects to each object: fade in/out, rise, pulse, code type in/out, or curve draw in. Preview and remove effects individually. New effects extend the scene duration when needed, up to 60 seconds. Each effect gets its own timeline clip.
- Play, pause, loop, and scrub an animation of up to 60 seconds. Expand the bottom transport to see individual animation tracks.
- Undo and redo edits. Duplicate, hide, or delete objects.
- Projects automatically save to browser local storage. Export/import JSON to move or back up a project; use the icon buttons to save a PNG of the current view or export an editable project.

Shortcuts: **1 / 2 / 3** add components, **V / H** select the pointer or hand tool, tapping **Space** plays or pauses, **Delete** removes the selected object, **Escape** deselects, **Cmd/Ctrl+Z** undoes, and **Cmd/Ctrl+Shift+Z** redoes.

## Architecture

React owns a serializable project document. `src/engine.ts` turns that document into native Motion Canvas `Code`, `Latex`, and `CubicBezier` nodes and generator animations. Motion Canvas `Player` handles playback and seeking; `Stage` renders the animation into a canvas. A separate SVG overlay handles selection, dragging, proportional resizing, and curve controls. `src/viewport.ts` maps between world and screen coordinates. A camera transforms a Motion Canvas root node, so objects can live anywhere beyond the visible viewport. Dragging and resizing update native nodes immediately; camera changes do not rebuild the animation.

`src/animation.ts` samples each object’s effects from absolute time inside a Motion Canvas tween. Type-in reveals Unicode characters progressively in a card of constant size. Seeking backward, replaying, and looping produce the same state. Effects on different channels combine; a later-starting effect takes over an earlier effect on the same channel. Project schema v2 stores per-object animation arrays and appearance settings; existing v1 files and browser saves migrate automatically.

The UI uses official shadcn components in `src/components/ui`, configured by `components.json`, with Radix primitives and Tailwind CSS v4. Editor panels live in `src/components/editor`. The dock, inspector, and timeline all float above the canvas. There is no dynamic code evaluation: snippets are displayed as text.

The renderer fills the viewport at 30 fps and uses the screen’s pixel density (up to 2×). There is no slide or fixed canvas boundary. The editor supports multiple effects on each object in one animation per project. Video export, code execution, arbitrary keyframes, and collaborative editing are outside this version. The project export icon saves editable JSON; the image export icon captures the current viewport as a PNG, without the editor controls or grid. MathJax ships in the client bundle for LaTeX; Google Fonts are optional (system fonts are used when offline).

## Checks

```sh
npm run build
npx playwright install chromium
npm test
```

To test with an installed Chrome, use `PLAYWRIGHT_CHANNEL=chrome npm test`. To test an already running server, also set `PLAYWRIGHT_BASE_URL=http://127.0.0.1:5173`.

Deploy the generated `dist/` folder to any static host after `npm run build`.
