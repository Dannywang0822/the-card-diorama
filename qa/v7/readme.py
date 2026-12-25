s=open('README.md').read()
s=s.replace("v3 holds 10 famous courses (180 holes)","It holds 10 famous courses (180 holes)")
a=s.index('## v3'); b=s.index('## Play')
s=s[:a]+'''## v7
- TapTap Play: https://play.taptap.com/g/t2drry-unveil-18 (no wish linked).
- Trimmed to 10 courses / 180 holes: TPC Sawgrass, Pebble Beach, Augusta National, Cypress Point, St Andrews Old, Royal County Down, Hirono, Clearwater Bay, Royal Melbourne West, Cape Kidnappers. The 48 removed slugs are listed in `data/api-coverage.json`.
- Fixed putts of hundreds of yards: only the hole's own green counts, a putt is at most 40 m (44 yd), and the close-up is placed where the ball really lies. Off the green you play a chip or approach.
- Course files are plain JSON (no `DecompressionStream`), and the phone rendering budget is smaller.

'''+s[b:]
s=s.replace("Double-click `index.html` (works from `file://`), or run `python3 -m http.server 8790` in this folder and open http://127.0.0.1:8790/","Run `python3 -m http.server 8790` in this folder and open http://127.0.0.1:8790/ (course files are fetched, so `file://` does not work)")
s=s.replace("(three.js and hole data are inlined)","`data/courses/*.json` (three.js and the course index are inlined)")
open('README.md','w').write(s)
