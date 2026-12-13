# Animill

A small, client-side animation editor built with React, TypeScript, Vite, and Motion Canvas. No account or application server required.

## Run

```sh
npm install
npm run dev
```

Open the local address printed by Vite. Start with the example, or use the menu next to the project title to create a blank project.

## Create

- Add **code**, **LaTeX**, or a **cubic Bézier curve** from the left toolbar.
- Select and drag objects on the canvas. Drag a selected curve’s four handles to edit its geometry.
- Edit content, colors, positions, sizes, entrance effects, and timing in the inspector.
- Play, pause, loop, and scrub a scene of up to 60 seconds.
- Undo and redo edits. Duplicate, hide, or delete objects.
- Projects automatically save to browser local storage. Export/import JSON to move or back up a project; save a PNG of the current frame from the project menu.

Shortcuts: **1 / 2 / 3** add components, **Space** plays or pauses, **Delete** removes the selected object, **Escape** deselects, **Cmd/Ctrl+Z** undoes, and **Cmd/Ctrl+Shift+Z** redoes.

## Architecture

React owns a serializable project document. `src/engine.ts` turns that document into native Motion Canvas `Code`, `Latex`, and `CubicBezier` nodes and generator animations. Motion Canvas `Player` handles playback and seeking; `Stage` renders the animation into a canvas. A separate SVG overlay handles selection, dragging, and curve controls. There is no dynamic code evaluation: snippets are displayed as text.

The preview is 1280 × 720 at 30 fps. The first version supports entrance animations and one scene per project. Video export, code execution, arbitrary keyframes, and collaborative editing are outside this version. The export button saves an editable project, not a video. MathJax ships in the client bundle for LaTeX; Google Fonts are optional (system fonts are used when offline).

## Checks

```sh
npm run build
npx playwright install chromium
npm test
```

To test with an installed Chrome, use `PLAYWRIGHT_CHANNEL=chrome npm test`. To test an already running server, also set `PLAYWRIGHT_BASE_URL=http://127.0.0.1:5173`.

Deploy the generated `dist/` folder to any static host after `npm run build`.
