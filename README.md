# 掀雾一杆 · UNVEIL 18

A museum-style 3D golf diorama. It holds 10 famous courses (180 holes), every one with OpenStreetMap outlines on all 18 holes, in a walnut model box. Lift one out, read the open hole from the tee, play the shot, putt out and stamp a wax seal. Since v13 there is no glass or acrylic hood over the model. Chinese (default) and English.
(Working title before the rename: "THE CARD · World Diorama Blind Golf".)

## v7
- TapTap Play: https://play.taptap.com/g/t2drry-unveil-18 (no wish linked).
- Trimmed to 10 courses / 180 holes: TPC Sawgrass, Pebble Beach, Augusta National, Cypress Point, St Andrews Old, Royal County Down, Hirono, Clearwater Bay, Royal Melbourne West, Cape Kidnappers. The 48 removed slugs are listed in `data/api-coverage.json`.
- Fixed putts of hundreds of yards: only the hole's own green counts, a putt is at most 40 m (44 yd), and the close-up is placed where the ball really lies. Off the green you play a chip or approach.
- Course files are plain JSON (no `DecompressionStream`), and the phone rendering budget is smaller.

## Play
- Run `python3 -m http.server 8790` in this folder and open http://127.0.0.1:8790/ (course files are fetched, so `file://` does not work)
- `?lang=en` opens in English. Needs WebGL. No network is used while playing; only the "Real Aerial" links leave the page.
- Runtime files: `index.html`, `style.css`, `app.bundle.js` `data/courses/*.json` (three.js and the course index are inlined).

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
