---
name: browser-verify-tips
description: "How to verify the 3D simulate page in the desktop app's browser pane (hidden-pane frames, camera debug hook, explore mode)"
metadata:
  node_type: memory
  type: reference
  originSessionId: f1daccc2-66f8-4f23-b4ad-0079c26d8623
  modified: 2026-11-20T03:56:54.655Z
---

Things learned while checking `/simulate/<slug>` in the browser pane (dev server on localhost:3000):

- **Hidden pane:** when the pane is hidden, requestAnimationFrame barely runs. The canvas looks black and async loaders stall, and a frame only happens when you take a screenshot. Take several screenshots in a row, and read the last one, since screenshots lag one step.
- **Explore mode:** the page starts in a mode without CameraRig. Click the "ซูมเข้า" button (find its ref with `find`) to switch to explore, then run `window.scrollTo(0,0)`.
- **Moving the camera:** add a temporary line in CameraRig's effect, `window.__dbgcam = { camera, controls, invalidate }` with a `// TEMP-DEBUG` tag. Then set `controls.target` and `camera.position` from JS. Remove the line before finishing.
- **Errors:** old RangeError console entries from Batches.geometry are stale HMR leftovers. If WebGL loses context after HMR, reload the page.
- **Coordinates:** city coords are metres (x east, y north); three.js coords are (x, h, −y).
- **Frame rate is not measurable in the pane:** even when shown, the pane caps near 10–12 fps. A page with no canvas got 11 fps on 2026-11-21. The machine's GPU is Intel UHD 620. For real fps, ask the user to open `?perf=1` (the perf lab panel) in their own browser and paste the copied table.
- **Clicking by ref is unreliable over the canvas:** clicks land at the wrong spot. Take a screenshot and click by coordinate, or call `el.click()` from JS.
- **Forms not interactive in the pane:** with the pane hidden, the page part under `loading.tsx` only hydrates after a screenshot; before that forms do a full-page submit. Take a screenshot first, then test.
- **Playing a 3D drill to the end in a hidden pane:** the story clock runs on requestAnimationFrame, so it stalls. From JS, replace `requestAnimationFrame` with a `setTimeout` that passes a growing time (slow it to 3 s for callbacks whose source lacks `setSec`), replace `cancelAnimationFrame` with `clearTimeout` too (otherwise old clocks keep running and the drill freezes), then click through the choices on an interval.
