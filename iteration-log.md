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

## v1 TapTap Play Publish — 2026-12-24 15:46 UTC+8
- Created standalone game `u-wybuez4vmr` (`t2drry`, no wish linked) on TapTap Play.
- First snapshot `e91cd13ee887c8833407` rejected for `behavior.redirect` (two external `<a href="http...">` tags in `taptap-play/index.html`).
- Fixed in `taptap-play/index.html`: replaced external `<a>` tags with plain-text GolfCore/OSM attribution spans, turned `#aerial` / `#seal-aerial` into buttons with copy-URL toast + MutationObserver stripping `href`, and replaced `#png-dl` download link with save-hint span. Standalone root `index.html` retains full clickable links.
- Republished snapshot `f38ac079b25486571c54` → **`check: "passed"`**, **`status: "live"`**, **`render: "3d"`**, **`rules: []`**, live URL `https://play.taptap.com/p/t2drry-unveil-18`.
- Initial transfer ~315 KB / 4 MB limit; package ~1.0 MB / 64 MB limit.
- Held `recommend apply` for v2 after plaque framing, `window.name` store bridge, putting close-up, and tighter difficulty.

## v2 — 2026-12-24 16:59 UTC+8
Requested by Danny (16:43): full course map, pull as much API data as possible, raise difficulty, and fix blocked buttons once and for all.
- Expanded from 4 signature holes to 79 courses / 1,422 holes (13 China incl. Hong Kong courses), with region tabs (Signature / All / China / Asia / Europe / Americas / Oceania) and a course sheet per course (18-hole picker, architect, opening year, relief, typical wind, blurb).
- Data: GolfCore public keyless interface (scorecards, coordinates, time zones), OpenStreetMap Overpass outlines, Open-Meteo elevation (Copernicus GLO-90) and archive wind, Wikipedia/Wikidata blurbs. No private or paid API key was used. OSM full 1,118 / partial 85 / schematic 219 holes.
- Difficulty: Champ mode (faster tempo, narrower sweet spot, bigger misses, stronger gusts, no landing marker) vs Club mode; wind and elevation change the shot; close-up putting view with slope beads and pace meter.
- Layout: rebuilt as vertical flow layouts; drawer plaques no longer cover models; TapTap build defaults `--safe-top` to 52 px (and `Math.max(52, safe.top)` on host `safe` messages) so ♪ / ZH / About sit below the host top bar; short phones get shorter cards so every card fits the list viewport; landscape card names wrap instead of truncating; aerial chip widened to 48 px.
- Persistence: feed save via `window.name` feedStore + `store` message, localStorage only as try/catch fallback outside the feed.
- Card copy updated to 79 courses / 1,422 holes.
- Audit (252 states, 4,970 controls): all layout counters 0. v1 baseline had clipped 3, occluded 2, hOverflow 2, truncated 9.
- Published snapshot `5ab0e044b00aed9f85a3`: check passed, live, render 3d, rules [].
- Recommendation apply rejected: recommendation needs a self-playing demo (`ai: false`).
