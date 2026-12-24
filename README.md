# 掀雾一杆 · UNVEIL 18

A museum-style 3D golf diorama. v3 holds 58 famous courses (1,044 holes), every one with OpenStreetMap outlines on all 18 holes, in a walnut model box; each hole sits under a frosted hood. Lift one out, play the tee shot blind, watch the fog peel back, putt out and stamp a wax seal. Chinese (default) and English.
(Working title before the rename: "THE CARD · World Diorama Blind Golf".)

## v3
- TapTap Play: https://play.taptap.com/p/t2drry-unveil-18 (no wish linked).
- In the TapTap feed the game plays itself (aim, swing, hood slides open, putt, wax seal); a tap starts a fresh round on that hole.
- Phone safe areas are reserved for the host's top bar and bottom action pill; sharper terrain, water and putting textures.
- 21 courses that had any schematic (unmapped) hole were removed. Their slugs are listed in `data/api-coverage.json`.

## Play
- Double-click `index.html` (works from `file://`), or run `python3 -m http.server 8790` in this folder and open http://127.0.0.1:8790/
- `?lang=en` opens in English. Needs WebGL. No network is used while playing; only the "Real Aerial" links leave the page.
- Runtime files: `index.html`, `style.css`, `app.bundle.js` (three.js and hole data are inlined).

## Develop
`npm install && npm run build`, then `npm test` (screenshots, layout checks) and `node qa/stress.mjs` (bad-swing playthrough, FPS). Both need `/usr/bin/google-chrome`.
Data tools (`tools/fetch_osm.py`, then `tools/bake.py`, run from the project root) rebuild `data/holes_osm.json`. They need the local GolfCore extract at `/workspace/golfcore-game/courses_verified.json` and write raw Overpass dumps to `raw/` (git-ignored).

## Data and attribution
- Course facts (par, yards, stroke index, tee, coordinates, time zone): GolfCore (https://www.golfcore.org/). Aerial links are GolfCore's `app_url` with `&hole=N`.
- Elevation and typical wind: Open-Meteo (elevation: Copernicus GLO-90; archive daily values 2025-12 to 2026-11). Course notes: Wikipedia / Wikidata (CC BY-SA / CC0).
- Hole outlines: © OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright). `data/holes_osm.json` is a database derived from OpenStreetMap and is shared under the ODbL.
- three.js (MIT).
- Course names belong to their owners. This game is not affiliated with or endorsed by any of the courses.

## Not survey data
Bunker depth, green terraces, undulation, cliff and water levels, buildings' heights, trees, lighting, wind, lies, roll, shot dispersion, break and putting are stylised or simulated. Nothing is LiDAR-surveyed. Shot distances are scaled so tee-to-pin matches the GolfCore yardage.

## Yardage match (OSM `golf=hole` centreline vs GolfCore default tee)
| Hole | Tee | GolfCore yd | OSM yd | Difference | OSM way | Polygons on this hole (green / fairway / tee / bunker) |
|---|---|---|---|---|---|---|
| TPC Sawgrass Stadium #17 | Blue | 128 | 138 | +7.6% | 902255233 | 1 / 1 / 2 / 1 |
| Pebble Beach #7 | Gold | 98 | 106 | +8.6% | 697017033 | 1 / 1 / 3 / 6 |
| Hirono #15 | Champion | 508 | 508 | 0.0% | 815792373 | 1 / 2 / 2 / 8 |
| St Andrews Old #17 | Black Winter | 434 | 439 | +1.1% | 236999254 | 3 / 0 assigned / 3 / 7 |

Each model also draws the neighbouring OSM features inside its crop (counts are in `data/holes_osm.json`). Pebble Beach's sea is built from the OSM coastline.
