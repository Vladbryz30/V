# Crease vision

A goalie reaction and shot-reading trainer. Plain HTML, CSS and JavaScript with no build step: open `index.html`.
Hosted over HTTPS it installs as an app and works offline.

- **Drills:** live shots, blade read, traffic and tips, picture then save, quick hands, puck tracking, shoulder check
- **Blade lab:** move the blade face and see where the puck goes
- **Film room:** recent NHL goals on a rink map with NHL.com clips, plus a release test on your own video (it stays on the device)
- **Visualize:** guided sessions
- **Progress:** save percentage by zone, stored in the browser

Refresh the NHL plays with `python3 tools/fetch_plays.py LAST_GAME_ID [GAMES] [PLAYS]`.

The NHL feed has shot location and type but no blade position or net placement. Blade cues in the drills are
simulated and exaggerated. In the film room you log what you see in the clip.

`view3d.js` renders the arena with three.js (r160, MIT, in `vendor/`). When animation is slow it lowers resolution and
turns off reflections. The 2D view in `scene.js` is only for devices without working WebGL.

After changing any file, run `python3 tools/build_sw.py` so installed copies pick up the update.
