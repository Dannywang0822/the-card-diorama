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

## v3 — 2026-12-24 18:57 UTC+8
Requested by Danny: (17:1x) bottom of the screen was covered on his phone, add demo mode, picture looked soft; (t20u) every hole of 金沙湖 had the same layout; (t22u) delete the courses missing OpenStreetMap data and republish.
- Phone safe areas: TapTap build reserves floors for the host top bar (~100 px) and bottom action pill (~96 px), updated live from host `safe` messages (smoke3 saw 140 px / 130 px applied), without doubling insets. Short-screen (375x667) compression, right safe-rail title background seam, short-screen seal card buttons and 320 px long-name truncation were fixed; hole title is single line.
- Sharpness: higher-resolution terrain/green/water/putting textures, anisotropic filtering, adaptive render scale (2x and above on capable devices), etched frost hood.
- Demo mode: `"ai": true`, `takeover: "fresh"`, demo maxMs 22000 end restart. In the feed the game aims, swings, slides the hood open, putts and stamps the seal, then moves to the next hole; a tap starts a fresh round on that hole; pause stops rendering.
- Data pruning (Danny: delete courses missing OSM data): removed 21 courses that had any schematic (`q=0`) hole: ballybunion-golf-club, black-mountain-golf-course-th, cabo-del-sol, chongqing-poly-golf-club-phoenix, emirates-golf-club, genzon-golf-club, hong-kong-golf-club-new-course, jinsha-lake-golf-club, kasumigaseki-country-club, kiawah-island-golf-resort-the-ocean-course, lake-malaren-golf-club, lu-hui-tou-golf-course, mission-hills-golf-club-shenzhen-world-cup, muirfield, nine-bridges-cc, north-berwick, royal-birkdale-gc, shanqin-bay-golf-course, tomson-shanghai-pudong-golf-club, tpc-blue-monster, yalong-bay-golf-club. Kept 58 courses / 1,044 holes (OSM full 985, partial 59, schematic 0); China incl. Hong Kong 3 courses / 54 holes. v2 data kept in `versions/v2-20261224-1659/`.
- Audit `qa/audit-taptap.json` (soft tier, 320/375/390/412/1280/844x390 zh+en, plus 375/390 safe-area and 375/390/412 feed-overlay cases): 396 states, 6,682 controls — clipped 0, overlaps 0, textOverlaps 0, occluded 0, small 0, smallFont 0, hOverflow 0, truncated 0, cjk 0, errors 0, external 0, topBar 0, chrome 0.
- `qa/v3/smoke3.mjs` (mini host): demo unveiled TPC Sawgrass #17, demo seal not saved, cycled to Pebble Beach #7, paused renders 0, restart ok, live safe area 140px/130px, takeover fresh, seal 小鸟, tabs 招牌 14 / 全部 58 / 中国 3 / 亚洲 11 / 欧洲 15 / 美洲 27 / 大洋洲 4, China course 实测矢量 18/18, reload kept progress; errors [], external []. `qa/smoke.mjs`: errors [].
- `qa/perf.mjs` (4x CPU, SwiftShader, 375x667@2x): v2 ready 319 ms, enter 3868 ms, hole idle raf 32.8 / renders 14.7, flight raf 14.1, putting idle raf 60 / renders 15, pixelRatio 1.5. v3 full ready 436 ms, enter 3203 ms, hole idle raf 55.3 / renders 15, flight raf 30 / renders 30, putting raf 60 / renders 15, pixelRatio 1 (software renderer). v3 soft tier ready 342 ms, enter 3231 ms, hole idle raf 56.1, flight raf 29.6, putting raf 60.
- `taptap-play quality` on the published snapshot 2867a74993c7fdcf3499 (18:57 UTC+8, local software rendering): coldMs 3118 / 3029 ms (limit 1000, marked "review sends back"), inputMs 231 / 162 (limit 200, one sample), gapMs 276 / 189 (limit 250, one sample), warmMs 42 / 102 (limit 100, one sample), demo first visible change 1.8 s (demo.slow-hook), longest frame gap 1167 ms (perf.freeze), ready up to 5427 ms.
- Published snapshot `2867a74993c7fdcf3499`: check passed, live, render 3d, rules [], no wish. Package 67 files, 4,021,904 bytes (3.8 MiB); first screen ~0.3 MiB (330,951 bytes).
- `recommend apply --snapshot 2867a74993c7fdcf3499`: queued (position 1) at 18:57 UTC+8, review started 18:57, **approved** 19:01 UTC+8 — "技术与规范已通过，自动进入小流量试水，将由真实玩家表现决定主推". `recommended: true`; community URL now https://play.taptap.com/g/t2drry-unveil-18.
- Archive: `versions/v3-20261224-1857/`.

## v4 — 2026-12-24 22:40 UTC+8
Requested by Danny (2026-12-24 19:05 & 19:07 UTC+8): home world map continent/coastline outlines + major city names, plus full TapTap Play achievement system (`xd-play.js` + in-game wax-seal badges & toast).
- **World map coastlines & bilingual cities (`src/world.js`, `src/app.js`, `style.css`)**:
  - Baked lightweight offline continent/island outlines (with Caspian Sea cutout) into `src/world.js` — zero external network requests.
  - Added deep-pine land fill (`rgba(143,176,138,.17)`), hairline brass coast (`rgba(197,162,93,.42)`), hollow brass city anchors, and crisp >=11 px DOM bilingual city labels (`旧金山/纽约/伦敦/迪拜/上海/东京/新加坡/悉尼` & `San Francisco/New York/London/Dubai/Shanghai/Tokyo/Singapore/Sydney`, tiered by viewport width with collision-free placement).
- **Achievement system (`src/achieve.js`, `taptap-play/game.json`, `taptap-play/locales/{zh-CN,en}.json`)**:
  - Declared 10 platform achievements in `game.json` + localized `_achievements` in `locales/zh-CN.json` and `locales/en.json`: `first-veil`, `birdie-seal`, `eagle-crest`, `silk-green`, `champ-nerve`, `globe-trotter`, `collector-five`, `collector-18`, `long-haul`, `china-heritage`.
  - Wired `xd-play.js` (`api: 2`) platform handshake, cross-device unlock sync, `session.begin/event/end` reporting (guarded off during AI demo mode), and `shell.open({ tab: 'achievements' })` button.
  - Added museum-grade wax-seal achievement drawer (`#achsheet`), home header seal badge (`#achb`), and animated vermilion wax-seal unlock toast (`#achtoast`).
- **QA & bug fixes before publish**:
  - Fixed `placeAchToast()` safe-area calculation: `--st` is a CSS `max(...)` expression whose `parseFloat` returned `NaN` (0), placing the toast behind the TapTap Play host top bar; switched to reading resolved bounds from `#playAnchor.getBoundingClientRect()`.
  - Fixed stale toast lingering across screen transitions by calling `hideAchToast()` in `home()`, `openCourse()`, `backToCourse()`, and `nextHole()` (cleared all 53 `textOverlaps` on `course-after` / `home-after`).
  - Fixed `errors.runtime` Permissions-Policy violation from `navigator.clipboard.writeText` inside sandboxed iframes by falling back cleanly when `window.self !== window.top`.
- **Verification**:
  - `qa/audit-taptap.json`: **462 states, 6,942 controls** across 320/375/390/412/1280/844x390 (zh+en), safe-area, and feed-overlay viewports — **every counter 0** (clipped 0, overlaps 0, textOverlaps 0, occluded 0, small 0, smallFont 0, hOverflow 0, truncated 0, cjk 0, errors 0, external 0, topBar 0, chrome 0).
  - `qa/v4/platform.mjs` (mock TapTap Play host): human mode connected/synced, unlocked & reported 4 achievements, opened platform tab, 0 errors; AI demo mode unlocked 0 achievements, showed 0 toasts, 0 store messages, 0 errors.
  - Visual screenshot review confirmed crisp world map, clean achievement sheet, and properly positioned bilingual unlock toast below the host top bar.
- **TapTap Play publish**:
  - `taptap-play check`: passed (67 files, 3.9 MiB / 64 MiB, 10 platform achievements, ~0.3 MiB initial transfer).
  - Published snapshot `8466f6a86fa84c2861af` → **`check: "passed"`**, **`render: "3d"`**, **`rules: []`**, **NO wish linked**.
  - Submitted `recommend apply --snapshot 8466f6a86fa84c2861af`: queued (update review in progress for `8466f6a86fa84c2861af`; public community build live at `/p/t2drry-unveil-18`).
- Archive: `versions/v4-20261224-2240/`.

## v5 — 2026-12-25 00:45 UTC+8
Autonomous overnight retention & hit-game polish pass (v4 had 65 impressions, 8 players, ~35.4s avg play time, 0 likes, 0 recorded rounds, and no leaderboards).
- **1-Tap Quick Play Signature Hole Hero CTA (`#quickplay`)**: Added a brass-and-vermilion featured-hole banner right below the world map on Home, rotating daily across 12 verified real-OSM iconic holes (Augusta #12, Pebble Beach #7, TPC Sawgrass #17, St Andrews #17, Cypress Point #16, Mission Hills Haikou Blackstone #1, Hirono #15, Kawana Fuji #15, Carnoustie #18, Merion East #11, Oakmont #8, Riviera #10) with a 1-tap **"立即挥杆 / Play Now"** launch button and a **"↻"** shuffle button — cutting time-to-first-swing from 4 taps to 1 tap (<2 seconds).
- **TapTap Play Platform Leaderboards**: Declared 2 leaderboards in `taptap-play/game.json` (`golf-iq` — Best Golf IQ 0–200 pts, weekly & all-time; `par-streak` — Longest Par Streak, weekly & all-time), wired `xd-play.js` v2 `platform.session.begin({ board })` → `run.end({ score })` on hole finish, added `report('state')` on hole completion, and added a `#boardplat` button in the collector drawer when the host supports leaderboards.
- **Tactile Pure-Strike, Unveil & Birdie Juice**:
  - Pure sweet-spot strikes now trigger a golden spark burst at impact, a crisp 220ms subtle camera FOV micro-punch (-1.3°), and a layered warm brass harmonic chime (`Sound.play('pure')`).
  - Fog-Hood `unveil()` now plays a richer linen-whoosh + warm bell resonance (`Sound.play('unveil')`) with rising golden dust motes.
  - Birdie / Eagle / Ace hole-outs trigger a celebratory triad chord (`Sound.play('birdie')`) and vermilion-gold pin burst.
- **QA & Visual Verification (headless Chrome + SwiftShader WebGL)**:
  - Full Playwright audit (`qa/audit.mjs`): 462 states, 7,132 controls — caught `#qp-title` / `#qp-meta` ellipsis truncation on narrow phones, fixed by enabling natural text wrapping; all other counters 0 (clipped 0, overlaps 0, textOverlaps 0, occluded 0, small 0, smallFont 0, hOverflow 0, cjk 0, errors 0, external 0, topBar 0, chrome 0).
  - Focused v5 Playwright verification (`qa/v5-verify.mjs`) across 320x568 / 375x667 / 390x844 / 844x390 / 1280x800 in zh & en: 0 truncation, 0 small targets, 0 CJK leaks in EN, 0 console errors; verified shuffle, 1-tap launch, pure strike, and Fog-Hood unveil; inspected screenshots visually.
- **TapTap Play Publish**:
  - Snapshot `b53ff297cee100c7bf49` (67 files, 4,061,966 bytes, initial transfer ~344 KB, `check: "passed"`, `render: "3d"`, `rules: []`, **NO wish linked**).
  - Public community URL: `https://play.taptap.com/p/t2drry-unveil-18`; update review #2780 queued (position 1) for `https://play.taptap.com/g/t2drry-unveil-18` (v4 `8466f6a86fa84c2861af` remains live on `/g/` until approved).
  - Archive saved at `versions/v5-20261225-0045/`.

## v6 — 2026-12-25 05:07 UTC+8
- **Why**: TapTap Play update review #2780 for v5 (`b53ff297cee100c7bf49`) returned `changes_requested` with one GPU blocker (`trial.startup.gapMs`: 526 ms / 506 ms vs 250 ms limit, plus `initTasks` 572–590 ms) and three optimization notes (`catalog.dir_size` > 3 MiB, `trial.demo_state` static during demo, `trial.framing`).
- **What changed**:
  - **Main-thread startup & frame-gap elimination (`src/stage.js`, `scripts/build.mjs`, `src/textures.js`)**: Pre-warmed the WebGL2 canvas context prior to bundle load, removed the throwaway WebGL2 probe context, split `buildScene` / `open` / `uploadTextures` (`initTexture`) / `warmPrograms` (`compileAsync`) / `prebuildPutt` across macrotask yields, enabled `willReadFrequently` on 2D procedural texture canvases, and deferred `Sound.unlock()` off the touch/takeover paint path.
  - **Package compression & preload (`scripts/build.mjs`, `src/data.js`, `data/src/`)**: Moved readable JSON sources to `data/src/` and gzip-packed all 58 course files to `data/courses/<slug>.bin` (browser `DecompressionStream('gzip')`), plus added `<link rel="preload">` for `tpc-sawgrass.bin`. Total package shrunk from **3.9 MiB → 1.8 MiB**; initial transfer **344 KB → 275 KB**.
  - **Live demo state & 500 ms heartbeat (`src/app.js`, `src/demo.js`)**: Auto-demo now computes and reports live `score`, `round`, `level`, and `state` on every phase/stroke/unveil/hole transition (120 ms watcher + 500 ms heartbeat) and starts its first swing faster.
  - **East Asia locales (`taptap-play/locales/{zh-TW,ja,ko}.json`)**: Added Traditional Chinese, Japanese, and Korean metadata + achievement translations.
- **QA & Verification**:
  - `taptap-play quality` (local SwiftShader rehearsal): `review.startup.gapMs` **144–207 ms** (pass; down from 321/276 ms baseline), `heartbeat.gap` **pass** (down from 4.0 s), `warmMs` 96–150 ms, `inputMs` 198–410 ms, `takeoverMs` pass, `demo.scoreChanged: true`, 0 console/page/request errors.
  - `qa/audit.mjs` across 320×568 / 375×667 / 390×844 / 412×915 / 1280×720 / 844×390 (zh + en + safe-area) + visual screenshot review (`screenshots/v6/`): `clipped: 0`, `overlaps: 0`, `textOverlaps: 0`, `occluded: 0`, `small: 0`, `smallFont: 0`, `hOverflow: 0`, `truncated: 0`, `cjk: 0`, `external: 0`, `topBar: 0`.
- **TapTap Play Publish & Re-submission**:
  - Snapshot `d10767420cb0dc15be99` (71 files, 1,860,845 bytes, initial transfer ~275 KB, `check: "passed"`, `render: "3d"`, `rules: []`, **NO wish linked**).
  - Public community URL: `https://play.taptap.com/p/t2drry-unveil-18`; update review #2780 replaced and **queued (position 1)** for `https://play.taptap.com/g/t2drry-unveil-18`.
  - Archive saved at `versions/v6-20261225-0507/`.


## v7 (2026-12-25 08:20 UTC+8) — 10 courses / 180 holes, long-putt fix, health check
- Snapshot `038b348e865c3b448ac9` (check passed, render 3d, rules [], no wish). `/p/t2drry-unveil-18` = v7; `/g/` stays v6 until review #2819 (queued 08:21, reviewing 08:26) is approved.
- Request: system errors, lag, keep 10 courses / 180 holes, 200-yard putts.
- Kept: augusta-national-gc, cape-kidnappers-golf-course, cypress-point, hirono-golf-club, pebble-beach, royal-county-down-golf-course, royal-melbourne-golf-club, st-andrews-old-course, the-clearwater-bay-golf-country-club, tpc-sawgrass. All 18/18 OSM. Other courses remain in git history and versions/v6-20261225-0507/.
- Long putts, cause 1: neighbouring holes' OSM greens counted as this hole's green (168/180 holes; v6 up to 690 yd). Cause 2: putting scene pre-built at the tee was reused, ball stayed at tee. v6 repro Augusta #15: 506.3 m. Fix in src/rules.js, stage.js, terrain.js. qa/v7/putt-audit: max 43.7 yd (grid), 21 yd over 469 played shots, 0 off-green, 0 errors.
- Load error: v6 shows "沙盘载入失败" on WebViews without DecompressionStream (qa/v7/repro-v6-nodecompress.mjs); v7 ships plain JSON.
- Package: 71 files / 1,860,845 B -> 23 files / 1,371,286 B; course data 58 files / 969,834 B -> 10 files / 555,487 B.
- QA: audit 462 states / 5,371 controls, all counters 0; smoke3 errors [] external []; platform.mjs errors []; v5-verify ok; edge.mjs passed.
- perf.mjs (4x CPU, SwiftShader, 2 runs, v6 -> v7): hole idle raf 28.8/32.8 -> 49/47.7 fps (idle renders 12.5/14 -> 4.2 fps); flight 14.4/17.2 -> 16.4/14; putting renders 15 -> 6 fps; ready 679/1346 -> 766/734 ms; initial bytes 810,161 -> 872,522.
- quality rehearsal (v7 runs): coldMs 1926-2152 (limit 1000), inputMs 368-386 (limit 200) still flagged, same as v6 (2003-2041, 368-402); warmMs 93-94 in run 2 (392/206 in run 1); gapMs 154-213. Server check passed.
- stats before publish (7d): 66 impressions, 8 players, 283 s play, 0 comments.
- 08:26 UTC+8: review #2819 approved; /g/ now serves v7. GitHub release v7 (commit 7008f99).

## v8 (2026-12-25 10:40 UTC+8) — Daily 3-Hole World Tour, Club-first onboarding & tactile shot drama
- **Why**: 7-day TapTap stats showed 67 views, 9 plays, 9 players, 5 min total play (~33 s avg/play), 0 likes, 0 comments. New players were landing straight into Champ mode (fast 0.72 s swing bar, 3.5% sweet spot, no landing ring, no Plays-Like caddie readout) on an island green, and had no multi-hole session goal after Hole 1.
- **What changed**:
  - **Club-First Onboarding (`src/store.js`)**: Switched default difficulty for new players from `champ` to `club` so Shot 1 shows the golden landing ring, wind/elevation Plays-Like caddie distance, and fair tempo (existing players' saved mode is preserved; `Champ` remains 1-tap selectable).
  - **Daily 3-Hole World Tour (`src/app.js`, `src/stage.js`, `src/i18n.js`, `src/index.tpl.html`, `style.css`)**: Upgraded Home `#quickplay` into a 1-tap **Daily 3-Hole World Tour** (`今日三洞巡回`) rotating 3 distinct iconic real-OSM holes across 3 courses (with `↻` shuffle). Appends compact Tour progress to `#h-sub` (`巡回 1/3 · -1`), shows cumulative Tour status (`#seal-tour`) on the Wax Seal card, and updates `#nextb` to `下一站：<Course> #<N> →` (or `再来一轮三洞巡回` upon 3/3 completion).
  - **Tactile Shot Callouts & 3D Diorama Depth (`src/stage.js`, `style.css`)**: Added non-blocking museum-brass/vermilion floating callout pills (`#callout`) for Pure Strike, Pin High (≤ 4 yd), On Green, Water Splash, Bunker, and Birdie/Eagle/Ace; added dynamic altitude-scaled 3D ball ground shadow (`ballShadow`) on the diorama terrain; upgraded flight tracer luminance (`0xFFE7A3`, radius `0.06`) + landing ring pulse (`landRing`); boosted putting-green slope flow beads (`0xEEFFC2`, radius `0.056`) for effortless mobile break reading.
- **QA & Visual Verification (headless Chrome + SwiftShader WebGL)**:
  - `qa/audit.mjs`: 462 states, 5,349 controls — `clipped: 0, overlaps: 0, textOverlaps: 0, occluded: 0, small: 0, smallFont: 0, hOverflow: 0, truncated: 0, cjk: 0, errors: 0, external: 0, topBar: 0, chrome: 0`.
  - `qa/v7/putt-audit.mjs`: 180 holes, 430 shots, maxPuttYd 42 yd, `over55: 0, nan: 0, offGreenPutt: 0, stuck: [], errors: []`.
  - `qa/v5-verify.mjs`: `ok: true, issues: []`.
  - `qa/v8-verify.mjs` + visual screenshot review (`qa/v8/`): verified `club` default, 3-Hole Tour Home card (zh/en, 0 CJK leaks), pure-strike callout + ball shadow + tracer, brighter putting beads, and Tour 1/3 → Stop 2 Wax Seal progression; 0 console/page errors.
- **TapTap Play Publish**:
  - Snapshot `c089623cd88098f7b185` (23 files, 1.3 MiB, `check: "passed"`, `render: "3d"`, `rules: []`, **NO wish linked**).
  - Public community build live at `https://play.taptap.com/p/t2drry-unveil-18`; update review #2846 (queued) submitted for `https://play.taptap.com/g/t2drry-unveil-18`.
  - Archive saved at `versions/v8-20261225-1040/`.

## v9 (2026-12-25 12:36 UTC+8) — Gold sweet-spot meter, brass cup putting, Tour Medal scorecard & clean bilingual Tour labels
- **Why**: 7-day TapTap stats remained at 67 views, 9 plays, 9 players, 5 min total play (~33 s avg/play), 0 likes, 0 comments; >90 min elapsed since v8 (v8 approved on `/g/` at 10:45 UTC+8). Visual review of v8 screenshots also caught four polish gaps: broken English Tour short names (`St #17 → The #3 → Royal #5`), a dark-red sweet spot under a "gold sweet spot" label, stale approach callouts lingering over the putting line, and an unframed flat black putting cup.
- **What changed**:
  - **Clean Bilingual Course Short Names (`src/app.js`)**: Added curated `SHORT_EN` / `SHORT_ZH` names for all 10 courses so the Daily 3-Hole World Tour banner and next-stop CTA read cleanly in both languages (`St Andrews #17 → Clearwater #3 → Melbourne #5` / `圣安德鲁斯 #17 → 清水湾 #3 → 墨尔本 #5`).
  - **Gleaming Gold Sweet-Spot & Tactile Putting Target (`style.css`)**: Upgraded `.meter` to a deep forest-slate trough with brass inner border, `#sweet` to a gleaming brushed-gold band with an ivory center hairline (`::after`), and `#target` to a luminous gold-vermilion power pin so the meter visuals match the "gold sweet spot" cue at a glance.
  - **Close-Up Putting Green & Fog-Hood Unveil Polish (`src/stage.js`, `src/i18n.js`)**: Added a polished brass cup rim + ivory inner lip around the recessed cup, a grounded contact shadow under the putting ball, live 3D ball-shadow tracking in the diorama render loop, `hideCallout()` on entering/leaving the green (eliminating stale approach callouts over the putting line), tactile `LIP OUT!` / `擦洞而出！` and `VEIL LIFTED` / `雾罩已掀` callouts, and an extra golden shimmer burst along the sliding acrylic hood edge.
  - **3-Hole World Tour Medal & Mini-Scorecard (`src/app.js`, `src/stage.js`, `src/i18n.js`, `style.css`)**: Upgraded `#seal-tour` on the Wax Seal card to display per-stop score pills (`① -1  ② -1  ③ -1`) and award a Tour Medal rank upon 3/3 completion (`🏆 巡回金印` / `🏆 Tour Gold`, `🥈 巡回银印` / `🥈 Tour Silver`, `🥉 巡回完赛` / `🥉 Tour Finisher`).
- **QA & Visual Verification (headless Chrome + SwiftShader WebGL)**:
  - `qa/audit.mjs taptap-play`: 462 states, 5,381 controls — `clipped: 0, overlaps: 0, textOverlaps: 0, occluded: 0, small: 0, smallFont: 0, hOverflow: 0, truncated: 0, cjk: 0, errors: 0, external: 0, topBar: 0, chrome: 0`.
  - `qa/v9-verify.mjs` + visual screenshot review (`qa/v9/`): verified clean EN/ZH Tour names (`cjkEn: []`), gleaming gold sweet spot + diorama ball shadow, brass/ivory putting cup + grounded ball shadow + zero stale callout, and 3/3 Tour completion Gold Medal banner; 0 console/page errors.
  - `qa/v5-verify.mjs`: `ok: true, issues: []`.
- **TapTap Play Publish**:
  - Snapshot `fc02a55b1497fb68f5d2` (23 files, 1.3 MiB, `check: "passed"`, `status: "live"`, **NO wish linked**).
  - Live on `https://play.taptap.com/p/t2drry-unveil-18`; update review queued (position 1) for `https://play.taptap.com/g/t2drry-unveil-18` (v8 `c089623cd88098f7b185` remains live on `/g/` until approved).
  - Archive saved at `versions/v9-20261225-1236/`.

## v10 (2026-12-25 14:42 UTC+8) — Feed takeover joins the Daily 3-Hole World Tour, daily tour streak, readable 320×568 opening
- **Why**: 7-day TapTap stats stayed at 67 impressions, 9 takeovers, 9 players, 291 s play (~32.3 s avg/play), 0 likes, 0 comments, back 0. 1-day: 2 impressions, 1 play, 8 s. v9 (`fc02a55b1497fb68f5d2`) was approved (review #2924, 评审建议通过，自动放行, 12:40 UTC+8) and live on `/g/`. Headless inspection showed the feed path is the one players actually take: the demo plays a hole, a tap takes over, and takeover opened a single fresh hole with **no session goal**. The Daily 3-Hole World Tour only started from Home, which feed players never see. On 320×568 the TapTap safe-bottom floor (76 px) was applied twice to the control tray (`margin-bottom: var(--sb)` plus `padding-bottom: calc(5px + var(--sb))` under `max-height: 600px`), so the tray grew to 241 px and the Fog-Hood diorama shrank to a postage stamp.
- **What changed**:
  - **Takeover starts the Daily 3-Hole World Tour (`src/app.js`)**: a tap during the feed demo still starts a fresh round on the hole being watched, and that hole is now stop 1 of a 3-hole tour (`beginTourOn`). The header shows `巡回 1/3` / `Tour 1/3` in the first seconds, the Wax Seal card shows tour progress and `下一站：… →` / `Next: … →`, and finishing stop 3 awards the Tour Medal.
  - **Daily tour streak / next-day hook (`src/app.js`, `src/stage.js`, `src/i18n.js`)**: completing a 3-hole tour records the local day in `save.tourDays` (once per day; consecutive days extend the streak, a missed day resets it). The completion seal adds `连续 N 天 · 明日新三洞` / `N-day streak · new tour tomorrow`. Home `#qp-meta` shows `今日已完成 · 连续 N 天 · 明日新三洞` after today's tour, or `连续 N 天 · 今日巡回待完成` when yesterday's streak is still alive. `home()` now refreshes the tour card.
  - **320×568 opening (`style.css`)**: removed the second safe-bottom inset from the short-screen tray. Tray height 241 → 165 px; diorama gap 94 → 170 px (zh) and 76 → 152 px (en). The blind hood, aim line and landing ring are visible again.
  - **Header tour tag**: non-breaking space keeps `巡回 1/3` / `Tour 1/3` from splitting across lines.
  - Core loop unchanged: World Model Box collector drawer, real OSM/GolfCore Fog-Hood Blind Shot, Vermilion Wax Seal card. Still 10 courses / 180 holes. 10 achievements and 2 leaderboards unchanged. Names stay 掀雾一杆 / UNVEIL 18.
- **QA (headless Chrome, SwiftShader)**:
  - `qa/audit.mjs taptap-play`: 462 states, 5,379 controls — clipped 0, overlaps 0, textOverlaps 0, occluded 0, small 0, smallFont 0, hOverflow 0, truncated 0, cjk 0, errors 0, external 0, topBar 0, chrome 0.
  - `qa/v7/putt-audit.mjs`: 180 holes, 432 shots, max putt 43.7 yd (grid) / 35.9 yd (played), over55 0, offGreenPutt 0, stuck [], errors [].
  - `qa/v5-verify.mjs`: ok, issues [].
  - `qa/v9-verify.mjs`: cjkEn [], puttCallout false, tour completion done, 0 errors.
  - `qa/v10-tour.mjs`: `?mode=ai` demo → takeover subtitle `第 17 洞 · Par 3 · 128 码 · 俱乐部 · 巡回 1/3`; seals 1/3 and 2/3 offer the next stop; stop 3 seal `🏆 巡回金印 … 连续 1 天 · 明日新三洞`; Home zh `今日已完成 · 连续 1 天 · 明日新三洞`, en `Done today · 1-day streak · new tour tomorrow`, no CJK in English; reload keeps the streak. 0 console errors.
  - `qa/perf.mjs` (4x CPU, SwiftShader, 375×667@2x): ready 1225 ms, FCP 636 ms, hole idle raf 48.7 / renders 4.2 fps, flight raf 15.6 fps, putting idle raf 60.1 / renders 6 fps.
  - `taptap-play check`: passed, 23 files, 1,380,053 bytes, initial transfer ~276 KB. Warning only `i18n.suggested`.
  - `taptap-play quality`: local recommendation rehearsal still flags `review.startup.coldMs` 2096/1950 ms (limit 1000) and `review.startup.inputMs` 379/341 ms (limit 200), the same class of local flags noted since v6/v7; server check passed. Notes: ready.slow, demo.slow-hook, warmMs close to limit.
- **Publish**: snapshot `893d3fbe1ef24cf7ade9`, `publish --no-wish`, check passed, render 3d, rules []. Initially public on `https://play.taptap.com/p/t2drry-unveil-18` while `/g/` still served v9. `recommend apply --snapshot 893d3fbe1ef24cf7ade9` then queued update review **#2960** (14:44 UTC+8), **approved** 14:48:59 UTC+8 (评审建议通过，自动放行). v10 is live on `https://play.taptap.com/g/t2drry-unveil-18`. `status --json` has no wish field.
- Archive: `versions/v10-20261225-1441/`.

## v11 (2026-12-25 16:49 UTC+8) — faster feed-demo hook and earlier Fog-Hood unveil
- **Why**: 7-day stats unchanged (impressions 67, takeovers 9, players 9, viewers 25, playSec 291, ~32.3 s/play, likes 0, comments 0). ~93 min after v10. Local quality on v10 flagged `demo.slow-hook`: play area first changed visibly 1.8 s after ready. `src/demo.js` waited 150 ms, then swayed 600 ms, then moved the meter 400 ms before the swing, so the signature unveil landed late for a feed scroller.
- **What changed**:
  - **Immediate demo motion (`src/demo.js`)**: Removed the 150 ms idle wait. Aim sway and the tempo needle now start together on the first frames (`Promise.all`), and the swing follows after about 0.38 s.
  - **Earlier Fog-Hood unveil (`src/stage.js`)**: Demo flight still lasts 2600 ms, but the hood starts sliding at 16% of the flight instead of 34%. Player shots are unchanged. Demo camera drift is stronger and phase-shifted so the model is already moving on the opening frames. Demo aim sway is a bit wider (12°).
  - **Unchanged**: World Model Box collector drawer, OSM/GolfCore Fog-Hood Blind Shot, Vermilion Wax Seal card, takeover still starts a fresh Daily 3-Hole World Tour on the watched hole, bilingual names, 10 achievements, 2 leaderboards, plain-text GolfCore and OpenStreetMap credits, stylized non-LiDAR note.
  - `demoGreen` still runs only after the swing finishes, and only if the demo is back in `swing`. On all four demo holes the unveil flag precedes the putting cut.
- **QA**:
  - `qa/audit.mjs taptap-play`: 462 states, 5,432 controls — clipped 0, overlaps 0, textOverlaps 0, occluded 0, small 0, smallFont 0, hOverflow 0, truncated 0, cjk 0, errors 0, external 0.
  - `qa/v5-verify.mjs`: ok, issues []. `qa/v9-verify.mjs`: cjkEn [], 0 errors. `qa/v10-tour.mjs`: takeover subtitle `巡回 1/3`, streak persists, English home has no CJK, 0 errors.
  - `qa/v11-verify.mjs` (feed iframe, splash gone = ready): swing 274 / 345 / 452 ms; unveil flag 569 / 767 / 855 ms; putting cut 3519 / 3692 / 3721 ms at 320×568 zh, 375×667 en, 390×844 zh. Play-area pixel change vs the ready frame at 250 ms: 1.01%, 2.98%, 4.28%; at 1000 ms: 2.38%, 5.95%, 9.39%. Takeover at 700 ms: watched `tpc-sawgrass:17`, fresh swing, `巡回 1/3`, strokes 0. Later demo holes unveil before putt: Sawgrass #17 838→3649 ms, Pebble #7 12322→15881, St Andrews #17 24809→28496, Hirono #15 37408→41045. 0 console errors.
  - Full-size top-level demo frames (`qa/v11/topgrid-*.png`): hood closed at ready; visible change by 300 ms; hood open / island revealed by 700 ms at 320, 375 and 390; putting only after the unveiled flight.
  - `qa/perf.mjs` 4x CPU: ready 723 ms, FCP 716 ms, hole idle raf 49.5 / renders 4.3, flight raf 15.6, putting idle raf 60 / renders 6, pixelRatio 1. (An earlier run showed flight raf 11.6; the repeat matched v10's 15.6.)
  - `taptap-play check`: passed, 23 files, 1.3 MiB, snapshot `0eb8ec02feed70ca120e`. 10 achievements, 2 leaderboards.
  - `taptap-play quality`: local rehearsal still flags `review.startup.coldMs` 1992/1957 ms (limit 1000) and `review.startup.takeoverMs` 316/300 ms (limit 200). `inputMs` 273/199, one sample over 200. `demo.slow-hook` still reports firstMotionMs 1845, but the phone demo strip's first labeled frame at 0.8 s already shows the hood open and the ball in flight, and `firstStateChangeMs` is 413 (v10: 1265). Server check passed and review #2999 approved.
- **Publish**: `publish --no-wish`. Snapshot `0eb8ec02feed70ca120e` check passed, initially on `/p/` while `/g/` still served v10 `893d3fbe1ef24cf7ade9`. `recommend apply --snapshot 0eb8ec02feed70ca120e` queued update review **#2999** at 16:49 UTC+8. **Approved** 2026-12-25 16:53:52 UTC+8: 评审建议通过，自动放行. `status --json`: live `0eb8ec02feed70ca120e`, channel `g`, application #2999 approved, no wish field.
- Archive: `versions/v11-20261225-1647/`.
- GitHub: commit `90efd42` on `main`, tag `v11`, release https://github.com/Dannywang0822/the-card-diorama/releases/tag/v11.


## v12 (2026-12-25 18:55 UTC+8) — larger Fog-Hood diorama on short phones after feed takeover
- **Why**: 7-day stats still impressions 67, takeovers 9, players 9, viewers 25, back 0, playSec 291 (~32.3 s/play), likes 0, comments 0. More than 90 minutes after v11 went live (review #2999 approved 16:53 UTC+8). Headless Chrome inspection of the v11 local build showed the first-hole problem after takeover: on 320×568 the player tray expands (demo tray ~69 px → player tray ~165 px) and the Fog-Hood diorama shrinks into a small stamp. The brass plaque and the BLIND hood label became hard to read, so the first shot's setup and result were weak on short phones. 375 and 390 stayed readable.
- **What changed**:
  - **Short-phone framing (`src/stage.js`)**: After takeover, portrait viewports shorter than 640 px fit the model into the chip band and use the full gap height, while keeping the BLIND label below the wind chips and the brass plaque above the status pill. Demo framing and putting close-ups are unchanged. 375×667 and 390×844 are outside this branch.
  - **Compact short-phone chrome (`style.css`)**: On portrait screens up to 620 px tall, header padding and title size are reduced and the player tray padding/row gaps are tightened. Tap targets stay at least 44 px and the swing button stays 48 px.
  - **Measured**: 320×568 takeover gap 170 → 187 px, tray 165 → 156 px. Brass-plaque width on the takeover frame ~113.5 → 144 CSS px (demo plaque ~190–203). BLIND / 雾罩盲打 remains visible. Tour 1/3 stays in the subtitle.
  - **Unchanged**: World Model Box collector drawer, OSM/GolfCore Fog-Hood Blind Shot, Vermilion Wax Seal card, Daily 3-Hole World Tour, achievements, leaderboards, bilingual names.
- **QA**:
  - `qa/audit.mjs taptap-play`: 462 states, 5,408 controls — clipped 0, overlaps 0, textOverlaps 0, occluded 0, small 0, smallFont 0, hOverflow 0, truncated 0, cjk 0, errors 0, external 0, topBar 0, chrome 0.
  - `qa/v5-verify.mjs`: ok, issues []. `qa/v9-verify.mjs`: cjkEn [], 0 errors, tour medal intact. `qa/v10-tour.mjs`: takeover `巡回 1/3`, three stops, streak persists, English home has no CJK, 0 errors.
  - `qa/v11-verify.mjs`: demo swing 177 / 378 / 430 ms; unveil flag 598 / 744 / 862 ms; putting cut ~3.6 s. Takeover stays on `tpc-sawgrass:17`, `巡回 1/3`. 0 errors.
  - `qa/v12-verify.mjs`: ok. 320 en/zh takeover plaque 144 CSS px; gap 187. 375 takeover plaque 199.5; 390 takeover plaque 273. No horizontal overflow, tap targets and fonts ok, 0 console errors.
  - Visual review at 320/375/390, zh and en: short-phone takeover diorama is clearly larger than v11 and the hood label stays readable; 375/390 unchanged and clean. Putting close-up unchanged.
  - `qa/perf.mjs` 4x CPU, SwiftShader, 375×667@2x: ready 1296 ms, FCP 748 ms, hole idle raf 48.8 / renders 4.3, flight raf 14.8, putting idle raf 60 / renders 6, pixelRatio 1.
  - `taptap-play check`: passed, 23 files, 1.3 MiB, snapshot `d3041f05de9d71af3ed1`. 10 achievements, 2 leaderboards.
  - `taptap-play quality`: same local rehearsal flags as v11 — `review.startup.coldMs` 2063/2068 ms (limit 1000) and `review.startup.takeoverMs` 306/265 ms (limit 200). Does not block publishing. Review #3059 later approved.
- **Publish**: `publish --no-wish`. Snapshot `d3041f05de9d71af3ed1` check passed, initially on `/p/` while `/g/` still served v11 `0eb8ec02feed70ca120e`. `recommend apply --snapshot d3041f05de9d71af3ed1` queued update review **#3059** at 18:55 UTC+8. **Approved** 2026-12-25 19:01:41 UTC+8: 评审建议通过，自动放行. `status --json`: live `d3041f05de9d71af3ed1`, channel `g`, application #3059 approved, recommended true, no wish field.
- Archive: `versions/v12-20261225-1852/`.
- GitHub: commit `dcf0f90` on `main`, tag `v12`, release https://github.com/Dannywang0822/the-card-diorama/releases/tag/v12.

## v13 (2026-12-25 21:54 UTC+8) — glass/acrylic hood removed
- Danny hard rule at 21:30 UTC+8: no glass/acrylic hood, white-bordered box, or `雾罩盲打` / `BLIND` / `雾罩已掀` / `VEIL LIFTED` copy, and no replacement hard box.
- The 20:21 `the-card-2` run was interrupted. It left WIP putting-tray changes uncommitted and did not remove the hood. `qa/v13/inspect.log` shows the Playwright page/browser closed at 21:11 UTC+8.
- v13 removes `makeHood` and hood animation/callout, updates howto copy and the first-achievement display name, and replaces the cover with the open Sawgrass #17 diorama. Title unchanged. 10 courses / 180 holes and 10 achievements kept.
- Published snapshot `36356955e06d1f6b78c8`, `--no-wish`. Update review #3152 approved 21:59:58 UTC+8. Live on `/g/`.
- GitHub: commit `f59a345` on `main`, tag `v13`, release https://github.com/Dannywang0822/the-card-diorama/releases/tag/v13.

## v14 (2026-12-26 00:42 UTC+8) — Disallow Driver (1W) off the tee + effective lie/strategy yardage display
- **Why**: Fixed Danny's bug report (2026-12-25 22:11 UTC+8): "第二杆是不可以用一号木的" (No driver / `1W` on shot 2 or any non-tee lie). Also improved club yardage feedback so players see actual effective carry for the current lie & strategy.
- **What changed**:
  - **Tee-Only Driver Rule (`src/rules.js`, `src/stage.js`, `style.css`)**: Added pure helpers `clubAllowed(club, lie)` and `minClubIndex(list, lie)` in `src/rules.js`, strictly restricting `1W` to `S.lieNow === 'tee'` (shot 1 tee shot or OB re-tee). Enforced across `autoClub()`, `stepClub()`, `switchBag()`, `hud()`, `swing()`, and `debug.place()`.
  - **Clear Edge Feedback & Effective Yardage (`src/stage.js`, `style.css`)**: Dimmed `#club-prev` / `#club-next` via `.sq.at-edge` when at the allowed bag boundary (e.g. `3W` off-tee), and updated `#club-yd` to display `Math.round(swingYd(c, S.strat))` so players immediately see real carry distance across Safe / Layup / Attack / Recovery and rough / bunker / woods lies.
  - **Hard-rule check**: Confirmed zero glass/acrylic hood geometry or hood copy anywhere in `src/` or `taptap-play/locales/`.
- **QA & Visual Verification (headless Chrome + SwiftShader WebGL)**:
  - `qa/v14-verify.mjs`: Passed all unit assertions on `clubAllowed` / `minClubIndex` and 3 end-to-end Playwright cases (`375x667 zh` Augusta #13 Par 5, `390x844 en` Augusta #13 Par 5, `375x667 en` St Andrews #17 Par 4): verified `1W` on tee, shot 2 defaults to `3W` (Par 5) / `5i` (Par 4), stepping `#club-prev` 5× stops at `3W` with `.at-edge`, switching Classic↔Standard bag stops at `3W`, swinging shot 2 never uses `1W`, 0 console/page errors, 0 CJK leaks in `en`, 0 horizontal overflow. Visual inspection of `qa/v14/` screenshots confirmed clean unobstructed diorama and tray UI.
  - `qa/audit.mjs taptap-play`: 462 states, 5,349 controls — `clipped: 0, overlaps: 0, occluded: 0, small: 0, smallFont: 0, hOverflow: 0, truncated: 0, cjk: 0, errors: 0, external: 0, topBar: 0, chrome: 0`.
- **TapTap Play Publish**:
  - `taptap-play check` & `publish --no-wish`: snapshot `68891c9ba22af093b1a8` (23 files, 1.3 MiB, `check: "passed"`, **NO wish linked**).
  - Live on `https://play.taptap.com/p/t2drry-unveil-18`; `recommend apply --snapshot 68891c9ba22af093b1a8` queued (position 1) for `https://play.taptap.com/g/t2drry-unveil-18` (v13 `36356955e06d1f6b78c8` remains live on `/g/` until approved).
  - Archive saved at `versions/v14-20261226-0035/`.

## v15 (2026-12-26 02:35 UTC+8) — 3D wind-curved trajectory preview, landing-lie ring color & single-line elevation chip
- **Why**: Overnight polish pass (>90 min after v14 live on `/g/`; 7-day stats: 106 views, 16 plays, 12 min total = 45s/play, 0 likes). Visual inspection of v14 screenshots showed two high-leverage UX gaps: (1) the pre-shot aim dots were a flat straight line ignoring wind drift while the landing ring sat offset to the side; (2) the `#c-elev` chip wrapped `"yd"` onto a second line on shot 2 (`Downhill 2 m · plays like 179\nyd`), crowding the top edge of the walnut diorama.
- **What changed**:
  - **3D Parabolic Wind-Curved Aim Arc & Color-Coded Landing Ring (`src/stage.js`)**: In Club mode, `updateAim()` now plots an elevated 3D parabolic trajectory that launches along `S.aim` and curves smoothly with predicted wind drift into the landing ring (same `k*k` wind-bend curve as `swing()`). Both the landing ring and aim dots color-code dynamically by predicted landing lie (`green` gold `#FFE484`, `fairway/tee` ivory `#F7E8BC`, `bunker` sand-amber `#F2BA63`, `water/ob/building` vermilion `#EE5D4B`, `rough/wood` sage `#B8D4A8`), with a gentle breathing pulse on the ring. Championship mode retains the short 60 yd direction-only pointer with no landing ring.
  - **Live Landing-Zone Status Readout (`src/stage.js`, `src/i18n.js`)**: Nudging aim, tapping/dragging the diorama, stepping clubs, switching strategies, or toggling bags in Club mode now updates `#status` with the live predicted landing lie (`落点：果岭` / `Landing: Green`, `落点：水障碍!` / `Landing: Water!`), plus added `lie_ob` (`界外` / `OB`).
  - **Subtle Live Sunlit Wind Motes (`src/stage.js`)**: Enabled the existing wind-driven particle motes (`dust.visible = !QUALITY.soft`, subtle 0.34 opacity, 2px) so players feel real-time wind direction and speed across the unobstructed diorama (zero glass/acrylic hood).
  - **Single-Line Elevation Chip (`src/i18n.js`)**: Tightened `elevUp` / `elevDown` / `playsLike` (`↓2m · plays 187 yd` / `下坡2m · 约187码`) so `#c-elev` stays strictly single-line (44px) at 320 / 375 / 390 in both `zh` and `en`.
  - **TapTap Play `game.json` schema**: Added required `"devModel": "undisclosed"` field newly enforced by the TapTap Play publish API.
- **QA & Visual Verification (headless Chrome + SwiftShader WebGL)**:
  - `qa/v15-verify.mjs`: Passed all 4 viewport/locale cases (`320 en` Sawgrass #17, `375 zh` Sawgrass #17, `375 en` St Andrews #17 shots 1 & 2, `390 zh` Augusta #13) — verified 3D parabolic `aimApex` 0.87–1.60, live `aimLie` & `#status` landing readout, single-line `#c-elev` (44px) across all viewports, 0 CJK leaks in `en`, 0 horizontal overflow, 0 console/page errors. Visually verified all 4 screenshots in `qa/v15/`.
  - `qa/v14-verify.mjs`: Re-verified tee-only `1W` rule across 3 cases — `ok: true, errors: []`.
  - `qa/audit.mjs taptap-play`: 462 states, 5,412 controls — `clipped: 0, overlaps: 0, textOverlaps: 0, occluded: 0, small: 0, smallFont: 0, hOverflow: 0, truncated: 0, cjk: 0, errors: 0, external: 0, topBar: 0, chrome: 0`.
- **TapTap Play Publish**:
  - `taptap-play publish --no-wish`: snapshot `cc22659f3195c16ab4f8` (23 files, 1.3 MiB, `check: "passed"`, **NO wish linked**).
  - Live on `https://play.taptap.com/p/t2drry-unveil-18`; `recommend apply --snapshot cc22659f3195c16ab4f8` queued (position 1) for `https://play.taptap.com/g/t2drry-unveil-18` (v14 `68891c9ba22af093b1a8` remains live on `/g/` until approved).
  - Archive saved at `versions/v15-20261226-0233/`.
## v16 (2026-12-26 04:40 UTC+8) — Slope-adjusted putting pace & gold cup-line, cup-drop celebration, 2-bounce turf hop & multi-shot tracers
- **Why**: Overnight polish pass (~100 min after v15 approval #3232 at 02:41 UTC+8; 7-day stats: 108 views, 16 plays, 16 players, 12 min total = ~45s/play, 0 likes, 0 comments). Two high-leverage gameplay polish opportunities stood out: (1) on sloped greens, Club mode's `#target` pace tick used raw flat distance (`d / putMax()`), misleading players on uphill/downhill putts; (2) full shots ended with a flat linear ground slide and wiped the previous shot's tracer arc, making multi-shot Par 4/5 holes feel less tangible and readable.
- **What changed**:
  - **Slope-Adjusted Putting Pace Target & Gold Cup-Line Highlight (`src/stage.js`)**: Added `puttIdealU(aim)` in Club mode (10-step binary search + 14-sample holed-pace sweep on `simulate()`) so `#target` sits at the true slope-adjusted sweet spot (pro firm-cup speed ~0.45 m past cup, snapping to holed pace when aimed on line). When the current aim drops into the cup at ideal pace, the Club-mode break preview (`P.path`) lights up warm gold (`0xFFE484`) instead of cyan (`0x8fe3ff`). Championship mode preserves flat distance `d / putMax()`.
  - **Putting Cup-Drop Golden Celebration Burst & Callout (`src/stage.js`, `src/i18n.js`)**: Added a golden particle fountain (`puttBurst`, animated in `loop()` and disposed with `P.scene`) + `✦ 一推入洞！` / `✦ DRAINED!` callout when sinking a 1-putt or a putt ≥ 4 yd.
  - **Physical 2-Bounce Turf Hop & Persistent Multi-Shot Tracer History (`src/stage.js`)**: Replaced the flat linear ground roll with a damped 2-bounce turf hop (`Math.abs(Math.sin(...)) * exp(...)`) + subtle turf-bounce tick sound. Retained all shot arcs on the hole in `S.tracers` (prior shots dimmed to antique ivory `0xE8D8B0` opacity 0.42, latest shot bright gold `0xFFE7A3`) with brass landing dots (`S.shotDots`), all revealed on hole completion and cleanly disposed in `clearSession()`.
  - **Landing-Ring Pulse Fix (`src/stage.js`)**: Moved v15's landing-ring breathing pulse from the `if (S.putt)` branch into the diorama `else` branch of `loop()`.
  - **TapTap Play `[behavior.redirect]` Compliance (`scripts/build.mjs`, `src/data.js`, `src/app.js`)**: Stripped `golfcore.app` URLs from `taptap-play/data/courses_index.json` (and aliased `@courses` in TapTap builds + added `/golfcore\.app/i` to the forbidden-markup guard), guarded `hole.url`, and hid `aerial()` external link buttons in `__TAPTAP__` builds while keeping plain-text GolfCore & OpenStreetMap credits in About and full links on the standalone web build.
  - **Hard-rule check**: Confirmed zero glass/acrylic hood geometry or hood copy anywhere; GolfCore + OpenStreetMap credits intact; `1W` tee-only rule preserved.
- **QA & Visual Verification (headless Chrome + SwiftShader WebGL)**:
  - `qa/v16-verify.mjs`: Passed all assertions across `375x667 zh` (St Andrews #17 Par 4), `390x844 en` (Augusta #12 Par 3), and `320x568 en` (Sawgrass #17 Par 3) — verified 2 persistent multi-shot tracers (`tracerCount === 2`), `1W` disallowed off-tee, slope-adjusted `putt.ideal` + `onLine: true` + 1-putt hole-out & seal card, 0 CJK leaks in `en`, 0 horizontal overflow, 0 console/page errors. Visually inspected `qa/v16/` screenshots.
  - `qa/v14-verify.mjs` & `qa/v15-verify.mjs`: Both re-verified and passed (`errors: []`).
  - `qa/audit.mjs taptap-play`: 462 states, 5,413 controls — `clipped: 0, overlaps: 0, textOverlaps: 0, occluded: 0, small: 0, smallFont: 0, hOverflow: 0, truncated: 0, cjk: 0, errors: 0, external: 0, topBar: 0, chrome: 0`.
- **TapTap Play Publish**:
  - `taptap-play check` & `publish --no-wish`: snapshot `bf909c521fb5c96cccf9` (23 files, 1.3 MiB, `check: "passed"`, **NO wish linked**).
  - Live on `https://play.taptap.com/p/t2drry-unveil-18`; `recommend apply --snapshot bf909c521fb5c96cccf9` queued (position 1) for `https://play.taptap.com/g/t2drry-unveil-18` (v15 `cc22659f3195c16ab4f8` remains live on `/g/` until approved).
  - Archive saved at `versions/v16-20261226-0434/`.

## v17 (2026-12-26 06:39 UTC+8) — Putting curve Z-kink fix, cup-line lock-in feedback, chip clearance & museum-grade wax seal
- **Why**: Overnight polish pass (>90 min after v16 approved on `/g/`; 7-day stats: 109 views, 16 plays, 12 min total = 45s/play, 0 likes, 0 comments). Visual inspection of v16 screenshots caught a glaring Three.js r180 `BufferGeometry.setFromPoints` bug causing a jagged Z-shaped zigzag kink on the putting preview curve whenever aim changed, plus the putting walnut frame lifting 32px behind the Wind/Elevation chips on tall phones and the wax seal clipping during its 2.1x scale-in stamp on 320px phones.
- **What changed**:
  - **Fix Three.js r180 `setFromPoints` Buffer Reuse Kink (`src/stage.js`)**: Added `setLinePts(line, pts)` to dispose and recreate `BufferGeometry` cleanly for `P.path`, `P.line`, and `aimLine`, eliminating all stale-vertex Z-kinks and buffer-size warnings.
  - **Full Gold Cup-Line & Tactile Lock-In Feedback (`src/stage.js`, `src/audio.js`, `style.css`)**: In Club mode, when a putt is dialed onto the cup (`P.onLine`), the smooth molten-gold curve (`0xFFE88A`) now runs all the way into the hole (78% ice-cyan preview when off-line), `P.cupRim` illuminates gold and scales `1.12x`, a delicate brass-harmonic `lock` chime plays on transition, and `#swingb.on-line #target` + `#aimoff.on-line` glow warm gold.
  - **Putting Diorama Chip Clearance (`src/stage.js`)**: Disabled the 32px tall-phone `lift` inside `safeRect()` while `S.putt` is active so the walnut putting display frame sits cleanly below the Wind & Elevation chips.
  - **Museum-Grade Vermilion Wax Seal & Unclipped Stamp (`src/textures.js`, `style.css`)**: Added a warm upper-left specular wax crescent highlight and richer vermilion depth/emboss contrast in `drawSeal()`; refined `@keyframes stamp` (`scale(1.32) -> 0.96 -> 1`, `0.42s`) so the seal stamps decisively without clipping above `.card` on 320×568, and added a subtle brass sheen to `#seal #nextb`.
  - **Hard-rule check**: Confirmed zero glass/acrylic hood geometry or hood copy anywhere; `1W` tee-only rule preserved; GolfCore + OpenStreetMap credits & stylized non-LiDAR note intact.
- **QA & Visual Verification (headless Chrome + SwiftShader WebGL)**:
  - `qa/v17-verify.mjs`: Passed across `375x667 zh` (Sawgrass #17), `390x844 en` (Pebble Beach #7), and `320x568 en` (Sawgrass #17) — verified zero Z-kink after multi-direction aim nudges + `solvePutt()`, `#swingb.on-line` & `#aimoff.on-line` active then cleared on finish, 1-putt hole-out, unclipped wax seal (`sealTopInsideCard: true`), 0 CJK leaks in `en`, 0 overflow, 0 console/page errors. Visually inspected all 6 `qa/v17/` screenshots.
  - `qa/v14-verify.mjs` & `qa/v16-verify.mjs`: Both re-verified and passed (`errors: []`).
  - `qa/audit.mjs taptap-play`: 462 states, 5,184 controls — `clipped: 0, overlaps: 0, textOverlaps: 0, occluded: 0, small: 0, smallFont: 0, hOverflow: 0, truncated: 0, cjk: 0, errors: 0, external: 0, topBar: 0, chrome: 0`.
- **TapTap Play Publish**:
  - `taptap-play check` & `publish --no-wish`: snapshot `6942b6fb7b12c6e60cdc` (23 files, 1.3 MiB, `check: "passed"`, **NO wish linked**).
  - Live on `https://play.taptap.com/p/t2drry-unveil-18`; `recommend apply --snapshot 6942b6fb7b12c6e60cdc` queued (position 1) for `https://play.taptap.com/g/t2drry-unveil-18` (v16 `bf909c521fb5c96cccf9` remains live on `/g/` until approved).
  - Archive saved at `versions/v17-20261226-0638/`.

## v18 (2026-12-26 11:05 UTC+8) — Smooth ribbon tracer, EN splash & copy polish
- **Why**: 7-day stats: views 111 · plays 17 · players 17 · play time 12 min (~42 s/play) · likes 0 · comments 0. Polish the flight moment seen in the feed demo and tidy EN/zh copy. Resumed the interrupted 08:22 run.
- **Changes**:
  - Flight tracer: 6-sided tube (read as a sawtooth) replaced by a camera-facing gold ribbon; earlier ribbons re-face the camera when the next shot re-frames.
  - Staged shader reveal no longer brings the aim preview dots back during flight.
  - EN splash shows `UNVEIL 18` once (duplicate subtitle hidden).
  - HUD hole line wraps only at ` · ` (`巡回 1/3` stays together).
  - Shot result copy: `上一杆 …` / `Last …`.
- **Fixed during QA**: the WIP transparent/no-depth-test ribbon coincided with a local `heartbeat.gap` flag (2.7 s at desktop, two runs; not seen with the v17 bundle). Ribbon is now opaque and depth-tested like the old tube; the flag cleared.
- **QA**: `qa/v18-verify.mjs` (375 zh, 320 en, 390 en) and `qa/v14-verify.mjs` passed, no errors. `qa/audit.mjs taptap-play`: 462 states, 5,184 controls, all counters 0 (about 13.5 min per run; the earlier browser-closed exit at 265 states did not recur). Screenshots inspected.
- **Local quality (software rendering)**: flags `review.startup.coldMs` (1961/1802 ms, limit 1000) and `review.startup.takeoverMs`; consider-level: ready.slow, demo.slow-hook, warmMs, gapMs, inputMs.
- **TapTap Play**: snapshot `3872ff957a8b204a62d0` (23 files, 1.3 MiB, check passed, published `--no-wish`, no wish field). Live on `/p/`. Update review #3303 submitted 11:01 UTC+8, status `reviewing` at 11:05; `/g/` still serves v17 `6942b6fb7b12c6e60cdc`.
- **Archive**: `versions/v18-20261226-1105/`.
- **GitHub**: tag `v18` on `main`, release https://github.com/Dannywang0822/the-card-diorama/releases/tag/v18.



## v19 (2026-12-26 14:22 UTC+8) — Gate 0 `round` / `activity` Telemetry + Fast Takeover & Caddie
- **Previous release evaluation (v18)**: Approved 2026-12-26 11:06 UTC+8 (#3303); 7d impressions 116 (+5), viewers 47 (40.5% stop), takeovers 21 (44.7%), playSec 763 (36.3 s avg; 1d avg 9.7 s across 7 players), **rounds 0**, fails 2 (1d fails 0), likes 0, comments 0.
- **Target Gate**: **Gate 0 (Telemetry integrity — MUST ITERATE)**, bundled with the already-audited v19 Gate 2 fast takeover & club-mode caddie.
- **Hypothesis**: Emitting TapTap Play host `round` (Golf IQ score) on real human hole completion + `keydown`/`pointerdown` `activity` + `resultVisible` fixes the `rounds = 0` blind spot so TapTap Play records completed rounds; pairing it with instant `Stage.rematch` takeover and club-mode caddie/first-shot coach reduces <8 s short bounces and lifts average play time toward >=60 s.
- **Expected metric delta**: `rounds / players > 0` (from 0.00); 1-day avg play time moving from 9.7 s toward >=60 s; `fails = 0`.
- **Observation window end**: >= 24 h after #3381 approval (~2026-12-27 14:30 UTC+8) AND >= 30 new impressions (7d >= 146), OR >= 72 h elapsed (2026-12-29 14:30 UTC+8).
- **Changes**:
  - `src/app.js`: emit `send('round', { score: Math.max(0, Math.round(res.iq || 0)) })` in `onFinish` (human only, never in AI demo); emit `send('activity')` on both `pointerdown` and `keydown`; report `resultVisible: !$('#seal').hidden` in `snapshot()`; use `Stage.rematch(hole)` on takeover when already staged; promote quickplay card for first-time visitors.
  - `src/stage.js`, `style.css`, `src/i18n.js`, `scripts/build.mjs`: `Stage.rematch()` reusing terrain/textures/shaders; club-mode `caddie()` + `findShortGrass()` (respecting tee-only `1W`); first-shot coach pulse; `app.bundle.js` preload.
- **QA**:
  - `qa/v19-round-verify.mjs` (simulated TapTap Play host across 320×568 / 375×667 / 390×844 in zh-CN & en): 6/6 passed, 0 console/page errors, 0 horizontal overflow, 0 CJK leaks in en, 0 hood leaks, `#swingb` 268×56 px (>=44 px), tee-only `1W` verified (`1W` tee -> `3W` rough shot 2), AI demo sent 0 `round` / 0 `store`, human completion delivered `round` with finite non-negative score & `resultVisible: true` & `activity` on every viewport.
  - `qa/v19/audit.log`: 462 states, 5,172 controls, all counters 0.
  - `taptap-play check`: passed (23 files, 1.3 MiB, ~0.3 MiB initial transfer, 10 achievements, 2 leaderboards, NO wish).
  - `taptap-play quality`: `takeoverMs` down to 91 ms in software rendering; 0 new flags.
- **TapTap Play**: snapshot `465ea03c39b9154b2de5` published with `--no-wish`, `check: passed`, `render: 3d`, `rules: []`. Update review **#3381** queued (position 1) at 14:21 UTC+8; live on `/p/t2drry-unveil-18`.
- **Archive**: `versions/v19-20261226-1425/`.
- **GitHub**: tag `v19` on `main`, release https://github.com/Dannywang0822/the-card-diorama/releases/tag/v19.

## v20 (2026-12-27 ~16:20 UTC+8) — Gate 2: clean first-shot HUD after takeover
- **Previous release evaluation (v19)**: snapshot `465ea03c39b9154b2de5`, review #3381 approved 2026-12-26 14:26:53 UTC+8; evaluated 2026-12-27 ~16:20 UTC+8 (~25h 53m later). Not in review; candidate null; wish absent.
  - 7-day (16:20 UTC+8): impressions 152 (Δ+0 vs 14:17 run; Δ+36 since v19 approval, baseline 116) · viewers 59 (stop 38.8%) · takeovers 25 / players 22 (players/viewers 37.3%) · playSec 907 (avg 41.2 s/player) · rounds 11 (0.50/player) · back 1 · likes 0 · comments 0 · fails 2 (unchanged).
  - 1-day: impressions 27 · viewers 11 · takeovers 1 · players 1 · playSec 8 · rounds 0 · fails 0 · comments 0.
  - Player comments for this game: 0.
  - v19 hypothesis: Gate 0 succeeded — rounds went from 0 to 11 (0.50/player). Gate 2 depth did NOT improve: avg play 41.2 s < 60 s, and today's only player bounced at 8 s. Takeover players/viewers 37.3% < 40%, but priority order fixes Gate 2 before Gate 1 because Gate 0 is healthy.
  - Decision: **ITERATE once, one release, Gate 2 only.**
- **Target Gate**: **Gate 2** (first-session depth: 60–120 s+ play time, 1 s replay, leaderboards).
- **Hypothesis**: The first-shot screen after takeover is still cluttered (strategy row 稳攻/过渡/强攻, club stepper, aim rotates, bag button "6杆包", wind chip, elevation chip, status line). Hiding the nonessential strategy row (`.strats`), bag toggle (`#bagb`) and elevation chip (`#c-elev`) on the human player's first shot (strokes === 0, phase swing, not the AI demo) makes shot 1 obvious and completable within ~5 s, so fewer players bounce early and sessions go deeper. Cross-platform support: Drive Mad transfer note in `/workspace/cross-platform-hit-ideas.md` — cut nonessential first-screen params (elevation) and get the first action fast. No fog cover; terrain stays unobstructed.
- **Scope**: keep the diorama fully visible, aim left/right, club name (tee 1W stays understandable), swing meter/button and wind chip. Restore the full HUD after the first human strike (strokes > 0) or when putting starts. Later shots keep strategy/club/bag. Demo opening unchanged. No course-data change. No fog/mist/glass/acrylic/hood or hood copy.
- **Expected metric delta**: avg play time from 41.2 s toward >= 60 s; fewer < 8 s bounces; rounds/player stays >= 0.5.
- **Observation window end**: >= 24 h after this version's approval AND >= 30 new impressions, OR >= 72 h after approval.

- **Changes**: `src/stage.js` — `firstShotClean()` (human, swing phase, strokes === 0, not demo) hides `.strats`, `#bagb` and `#c-elev` on shot 1; restored after the first strike / when putting. `qa/audit.mjs` clicks the strategy chip only when visible.
- **QA**: `qa/v20-verify.mjs` (simulated host, 320×568 / 375×667 / 390×844, zh-CN & en): 6/6 ok, 0 errors — takeover clean, full HUD restored after strike, shot 2 full, next hole clean, demo keeps elevation chip, host `round` delivered, layout/text ok, tee-only `1W` (`1W` tee -> `3W` fairway shot 2), aim 44×44, swing ≥ 48 px tall. `qa/v20/audit.log`: 462 states, 4,884 controls, all counters 0. No hood/glass/acrylic.
- **taptap-play check**: passed (23 files, 1.3 MiB, ~0.3 MiB first screen, 10 achievements, 2 leaderboards). **quality** (software rendering): 1 resolved, 0 new, 8 still open (heartbeat.gap, coldMs, warmMs, takeoverMs 301/185 ms, inputMs — same as v19 local runs).
- **TapTap Play**: snapshot `c18534f846f7f1d2fad4` published `--no-wish` (check passed, game.json has no wish). Live on `/p/t2drry-unveil-18`; `/g/` still v19 `465ea03c39b9154b2de5`. Update review queued (position 1) at 2026-12-27 18:22 UTC+8.
- **Archive**: `versions/v20-20261227-1822/`.
- **GitHub**: tag `v20` on `main`, release https://github.com/Dannywang0822/the-card-diorama/releases/tag/v20.

## v21 (2026-12-30 20:25 UTC+8) — Gate 2: Instant Replay, Tour Prefetch & Seal Best/Leaderboard Hook
- **Previous hypothesis evaluation (v20, snapshot `c18534f846f7f1d2fad4`, approved 2026-12-27 18:27 UTC+8, 73.9 h elapsed, Δ+18 impressions since approval)**:
  - 7-day avg play time improved from **41.2 s -> 48.4 s** (+7.2 s, +17.5%) and `rounds/player` improved from **0.52 -> 0.64** (+23%); `back` rose 1 -> 2; `fails` flat at 3.
  - Still below the 60 s Gate 2 milestone (and `players/viewers` 34.7% < 40%). Observation window (>= 72 h) is complete, so v21 iterates on Gate 2.
- **Target gate**: Gate 2 (First-session depth & replay — post-hole continuation).
- **Hypothesis**: Players who finish hole 1 (`0.64 rounds/player`, `48.4 s/player`) drop off on the seal card because (a) tapping Replay (`#replayb`) tears down and rebuilds the 3D terrain via `Stage.open` instead of instant `Stage.rematch`, (b) the next tour stop's course JSON is only fetched after tapping Next, and (c) the seal card doesn't surface personal-best/Golf IQ comparison, par streak, or a 1-tap platform Leaderboard entry to motivate "beat your best / next hole". Making Replay instant (`Stage.rematch`), prefetching the next tour course on finish, and adding a compact best/streak benchmark + platform Leaderboard button on `#seal` will lift hole-2 continuation and replay rate.
- **Standing requirement**: Set `devModel` in `taptap-play/game.json` to `"Grok 4.7"` (chosen by Danny on 2026-12-30; TapTap Play no longer accepts `"undisclosed"`).
- **Expected metric delta**: avg play time 48.4 s -> >= 60 s; `rounds/player` 0.64 -> >= 0.85; `back` >= 2; 0 new `fails`.
- **Observation window end**: >= 24 h after v21 approval AND >= 30 new impressions, OR >= 72 h after approval.
- **Changes**:
  - `src/app.js`: `#replayb` now calls `Stage.rematch(makeHole(...))` directly (instant replay on stage without terrain rebuild or loading overlay, falling back to `play()` if needed); `onFinish` prefetches the next tour stop's course JSON (`loadCourse(ns)`), returns `prevBest`, `best`, `streak`, `bestStreak`, and `boards`; wired `#seal-board` to `Ach.openPlatformBoards('golf-iq')`.
  - `src/stage.js`, `src/index.tpl.html`, `src/i18n.js`, `style.css`: added compact `#seal-best` line (hole best strokes & Golf IQ / new-best IQ delta + par streak) and `#seal-board` button (visible when TapTap Play platform boards are available) on `#seal`.
  - `taptap-play/game.json`: set `devModel` to `"Grok 4.7"` (per Danny's 2026-12-30 choice); verified no `wish` field.
- **QA**: `qa/v21-verify.mjs` (simulated host, 320×568 / 375×667 / 390×844, zh-CN & en): 6/6 ok, 0 errors — `sealBestOk` 6/6 (no overflow, 0 CJK leaks in en), `instantReplayOk` 6/6 (`replayMs` 87–135 ms, `replayLoading: false`, clean first-shot HUD restored), host `round` + `activity` + `resultVisible` delivered, tee-only `1W` (`1W` tee -> `3W` fairway shot 2), all tap targets ≥ 44×44, no glass/acrylic hood.
- **taptap-play check**: passed (23 files, 1.38 MB, ~0.27 MB first screen, 10 achievements, 2 leaderboards). **quality** (software rendering): 0 resolved, 0 new, 8 still open (same as v19/v20 local runs).
- **TapTap Play**: snapshot `8860484cbdf9e5c05dde` published `--no-wish` (check passed in 19 s, `game.json` has no wish, `devModel: "Grok 4.7"`). Live on `/p/t2drry-unveil-18`; `/g/` stays v20 `c18534f846f7f1d2fad4` until review approves. Update review queued (position 7) at 2026-12-30 20:30 UTC+8.
- **Archive**: `versions/v21-20261230-2030/`.
- **GitHub**: tag `v21` on `main`, release https://github.com/Dannywang0822/the-card-diorama/releases/tag/v21.


## v22 (2027-01-02 22:30 UTC+8) — Gate 1: <3s Opening Demo Hook & Brighter Unobstructed Island-Green Cover
- **Previous hypothesis evaluation (v21, snapshot `8860484cbdf9e5c05dde`, approved 2026-12-30 20:34 UTC+8, ~73.8 h elapsed >= 72 h, Δ+29 impressions 197 -> 226)**:
  - **Gate 2 improved markedly**: 7-day avg play time jumped to **77.5 s/player** (310 s / 4 players, up from 48.4 s -> well past the 60 s milestone) and `rounds/player` reached **1.25/player** (5 rounds / 4 players, up from 0.64); `back` = 1 (7d) / 2 (30d); 0 new `fails` since v21 approval (flat at 3 cumulative / 1 7d).
  - **Bottleneck shifted clearly to Gate 1 (Stop-scroll & Takeover)**: 7-day stop rate `viewers/impressions` = **31.7%** (32/101; 30d 35.4%), 7-day takeover rate `players/viewers` = **12.5%** (4/32; `takeovers/viewers` 15.6%; 30d `players/viewers` 31.3% — well below the 40% target).
- **Target gate**: **Gate 1 (Stop-scroll & takeover)**.
- **Hypothesis**: The opening feed demo previously took ~4.3 s for the tee shot to fly (`2600 ms`), roll (`620 ms`), and settle (`700 ms`), with the green-landing gold sparkle suppressed during demo (`!S.demo`), while `taptap-play/cover.webp` (untouched since Dec 25) was dark with a small diorama and no ball-flight arc. Tightening the opening demo so a clean full swing + golden arc + green-landing sparkle near the flag finishes within **~2.5 s** (inside the 3 s stop-scroll window) and brightening `cover.webp` with a larger, sunlit, unobstructed TPC Sawgrass #17 island-green diorama + golden shot arc (no glass hood) will lift stop rate and takeover rate.
- **Expected metric delta**: 7d stop rate 31.7% -> >= 40%; 7d takeover rate `players/viewers` 12.5% -> >= 40% (30d 31.3% -> >= 38%); preserve Gate 2 avg play time >= 60 s and `rounds/player` >= 0.8; 0 new `fails`.
- **Observation window end**: >= 24 h after v22 approval AND >= 30 new impressions (cumulative impressions >= 256), OR >= 72 h after approval.
- **Changes**:
  - `src/demo.js`: tightened opening sway/meter beat (`sway(280)`, `meterTo(0.5, 260)`, post-strike `wait(120)`) so the swing launches at ~0.30 s.
  - `src/stage.js`: tightened demo shot flight (`2600 -> 1550 ms`), demo ground bounce/roll (`620 -> 450 ms`), and demo settle pause (`700 -> 420 ms`); enabled the golden green-landing sparkle burst during demo (`!holed && !note && lie === 'green'`, muted during demo) so the opening 3 s strip shows full swing -> golden arc -> island-green landing sparkle by ~2.5 s and close-up putting by ~3.9 s.
  - `taptap-play/cover.webp` (600×800, 54 KB, generated via `qa/make-cover-v22.mjs` from live Three.js render): brighter sunlit emerald-gold backdrop, larger unobstructed TPC Sawgrass #17 island-green diorama mid-flight with gleaming golden shot arc, crisp `掀雾一杆` / `UNVEIL 18` title and `GOLFCORE · OPENSTREETMAP` credit (no glass hood).
  - `taptap-play/game.json`: verified `devModel: "Grok 4.7"`, no `wish`, 10 achievements, 2 leaderboards.
- **QA**:
  - `qa/v21-verify.mjs` (simulated TapTap Play host, 320×568 / 375×667 / 390×844, zh-CN & en): 6/6 passed, 0 console/page errors, 0 horizontal overflow, 0 CJK leaks in en, >= 44×44 tap targets, tee-only `1W`, no glass hood, host `round` + `activity` + `resultVisible` delivered.
  - `taptap-play check`: passed (23 files, 1.3 MiB, ~0.3 MiB first screen, 10 achievements, 2 leaderboards, NO wish).
  - `taptap-play quality`: **1 resolved, 0 new, 7 still open** (down from 8 open); visually verified `phone-demo-strip.jpg` showing golden flight at 1.6 s, green landing beside flag at 2.5 s, close-up putting at 3.9 s.
- **TapTap Play**: snapshot `a47801167d5a212ab2af` published `--no-wish`, `Check: passed`. Live on `/p/t2drry-unveil-18`; `/g/` stays v21 `8860484cbdf9e5c05dde` until review approves. Update review queued (position 1) at 2027-01-02 22:30 UTC+8.
- **Archive**: `versions/v22-20270102-2230/`.
- **GitHub**: tag `v22` on `main`, release https://github.com/Dannywang0822/the-card-diorama/releases/tag/v22.
