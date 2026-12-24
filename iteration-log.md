# 掀雾一杆 · UNVEIL 18 iteration log
All times Asia/Shanghai (UTC+8).

## v1 — 2026-12-24 15:41
First build (working title "THE CARD · World Diorama Blind Golf", renamed the same afternoon).
- Real data for four holes (Sawgrass 17, Pebble Beach 7, Hirono 15, St Andrews 17); OSM baked once from Overpass mirrors.
- Walnut model box, procedural felt / sand / water / strata materials, origami trees, frosted fog hood, brass plaque and compass, great-circle arcs, wax seals, collector scorecard PNG, procedural audio, zh/en.
- Fixed during QA: Pebble land painted over by a canvas compositing step (now per-pixel); blank ghost-button labels; tap targets in About; hidden km labels; render-on-demand and adaptive quality for slow devices; hole triangles 101k to 58k.

### Verified (headless Chrome, SwiftShader software WebGL)
- No JS errors or external requests; no horizontal overflow at 320, 375, 390, 1280; no Chinese in the English DOM or canvas text.
- 4x CPU throttle, 375x667: first paint about 0.1-1 s (title card), 3D about 3-4 s; drawer input loop 54 fps; stage idle 26 fps input / 10 fps 3D; orbiting 14 fps. Software-rendering figures; real phone GPU not yet measured.

### Open items for v2
- Measure on a real phone; bake static shadows / simplify terrain while orbiting.
- Drawer dioramas are small on phones and tags cover part of each; flags and relief read weakly under the hoods.
- Perfect-timing input is very forgiving (-1 on every hole); tune difficulty and add daily wind.
- Green detail and putting are thin (one tap); add a close-up putting view.
- St Andrews #17 has no fairway polygon assigned to the hole; shared fairways are drawn as context.
- TapTap Play SDK not integrated.
