s=open('README.md').read()
s=s.replace('v2 holds 58 famous courses (1,044 holes)','v3 holds 58 famous courses (1,044 holes), every one with OpenStreetMap outlines on all 18 holes,')
a=s.index('## v2 live'); b=s.index('## Play')
s=s[:a]+'''## v3
- TapTap Play: https://play.taptap.com/p/t2drry-unveil-18 (no wish linked).
- In the TapTap feed the game plays itself (aim, swing, hood slides open, putt, wax seal); a tap starts a fresh round on that hole.
- Phone safe areas are reserved for the host's top bar and bottom action pill; sharper terrain, water and putting textures.
- 21 courses that had any schematic (unmapped) hole were removed. Their slugs are listed in `data/api-coverage.json`.

'''+s[b:]
open('README.md','w').write(s)