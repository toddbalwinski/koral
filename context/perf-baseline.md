# Performance baseline

Frame times for each game on `main` before the game-feel work (2026-11-04, `d936f1d`). Later changes to a
scene must stay at or within 5% of its average fps here, measured the same way.

## How it was measured

`npm run perf` (see `scripts/perf/`). It builds a small harness page with Vite (outside the app bundle),
opens it in headless Chrome with **4x CPU throttling** at 1366x768 (a common Chromebook screen), and plays
each game for **60 s** through the EventBus like a student: 1.5 s to read each question, 7 of 10 answers
right, the server's reply after 120 ms, and a new game 2.5 s after the end screen. Reef Runner has its
default 2 lives, so it restarts when they run out. The page is served from disk by request interception,
so no local port is opened.

- **avg fps**: frames / seconds over the 60 s.
- **worst (in play)**: the longest frame, leaving out the 1.5 s after a game (re)starts (Phaser boot and
  texture generation, which a student sees once, behind "Play again").
- **worst (all)**: the longest frame including restarts.
- **> 20 ms**: frames that missed 50 fps.

Two renderers, because headless Chrome on its own has no WebGL and Phaser falls back to Canvas:

- **WebGL (SwiftShader)**: software WebGL, the pessimistic stand-in for a weak integrated GPU and what
  headless Chrome uses on Linux CI. Its rasterizer runs on its own threads, so CPU throttling barely
  changes it; it shows fill-rate cost.
- **Canvas**: the 2D fallback; CPU-bound, so it shows the cost of game logic, tweens, and drawing calls.

Machine: Apple M2 Max (12 cores), Chrome stable, macOS. 4x throttling of this CPU is still faster than a
school Chromebook (Celeron N4020 class), so treat these as relative numbers for spotting regressions, and
confirm on real hardware before the final report.

## Results

Two 60 s passes on WebGL, one on Canvas; 4x CPU throttle; defaults (no timer, no speed bonus; Reef Runner
2 lives). Each game answered 21 questions per pass (Reef Runner 5, since its gates take 9-11 s to arrive).

| Game         | WebGL avg fps (pass 1 / 2) | WebGL worst in play | WebGL worst incl. restart | WebGL > 20 ms | Canvas avg fps | Canvas worst |
| ------------ | -------------------------- | ------------------- | ------------------------- | ------------- | -------------- | ------------ |
| Target Shoot | 59.3 / 58.2                | 83 ms               | 183 ms                    | 11 / 73       | 60.0           | 17 ms        |
| Fish Catch   | 59.4 / 59.4                | 67 ms               | 267 ms                    | 9 / 8         | 60.0           | 17 ms        |
| Boat Race    | 58.8 / 58.7                | 83 ms               | 467 ms                    | 13 / 13       | 60.0           | 33 ms        |
| Reef Runner  | **47.3 / 47.4**            | 83 ms               | 83 ms                     | 739 / 748     | 60.0           | 17 ms        |

p95 frame time was 16.8 ms for every game except Reef Runner on WebGL (33.4 ms, i.e. it alternates between
60 and 30 fps). Reef Runner restarted 0 times (5 gates in 60 s with 7 of 10 right never used up 2 lives
before the run ended); the others restarted twice.

## Findings

- **CPU is not the bottleneck today.** On Canvas, every game holds 60 fps at 4x throttle with no frame
  over 33 ms. Game logic, tweens, and draw calls fit easily.
- **Reef Runner drops to about 47 fps on software WebGL**, and the same happens without throttling (49 fps
  at 1x in a 30 s check), so it is most likely fill-rate bound (not yet profiled): the full-screen scrolling floor tile sprite, lane strips,
  and large translucent prompt and gate panels redraw every frame. The other three games stay near 59.
  This contradicts the "held 60 fps with 4x CPU throttling" note in known-issues.md, which was likely
  measured on Canvas or a GPU. A real Chromebook GPU is faster than SwiftShader, so this needs a check on
  real hardware, but it is the game with the least headroom for added effects.
- **Restart hitches**: starting a new game costs one 180-470 ms frame on WebGL (texture generation and
  upload; Boat Race generates the most textures). Students see it once, behind "Play again". Not counted in
  the in-play worst.
- **Single in-play hitches of 67-83 ms** on WebGL happen a few times per minute in every game, when a new
  question's objects are created (inferred from timing, not profiled). Canvas shows none, so they look like
  upload/compile cost on the software GPU.
- **For the 5% gate (A2):** compare WebGL avg fps per game against 95% of the mean of the two passes (Target
  Shoot >= 55.8, Fish Catch >= 56.4, Boat Race >= 55.8, Reef Runner >= 45.0) and Canvas should stay at 60. Run-to-run noise was under 2%.

## After the game-feel work (A2, 2026-11-05)

Same method, 60 s per game. Threshold = 95% of the baseline mean.

| Game          | WebGL avg fps                           | Threshold | Canvas avg fps |
| ------------- | --------------------------------------- | --------- | -------------- |
| Target Shoot  | 56.3 / 57.1                             | 55.8      | 60.0           |
| Fish Catch    | 59.6                                    | 56.4      | 60.0           |
| Boat Race     | 58.6                                    | 55.8      | 60.0           |
| Reef Runner   | 49.1                                    | 45.0      | 60.0           |
| Bubble Pop    | 60 (20 s run)                           | 56.4      | not measured   |
| Pearl Drop    | 59.9 (2026-12-02)                       | 56.9      | not measured   |
| Angler Light  | 59.9 (2026-12-02)                       | 56.9      | not measured   |
| Reef Defense  | 59.4 (2026-12-07, Kenney art, 4 towers) | 56.7      | not measured   |
| Puffer Launch | 59.7 / 59.7 (2026-12-06)                | 56.8      | not measured   |

Per-game twists (2026-12-06, 30 s runs): Target Shoot 59.5, Fish Catch 59.6, Boat Race 59.5, Bubble Pop 59.3, all
above their thresholds and with no errors.

All within 5%. Target Shoot has the least margin now (about 3.5% below its baseline on WebGL); keep its effects as
they are or cheaper. Reef Runner got faster: the kit's burst replaced its 10-bubble swirl burst.

## Re-running

```sh
npm run perf                               # all eight arcade games, SwiftShader WebGL, 4x, 60 s each
RENDERER=canvas npm run perf               # Canvas renderer
PERF_SECONDS=20 npm run perf -- reef-runner
REDUCED=1 npm run perf                     # with prefers-reduced-motion
```

Each line of output is one game as JSON. Close other heavy apps first; numbers move a few percent between
runs (compare a scene against its own baseline, not against another game).

## Reef world (PR 2, 2026-11-11)

The explorable reef (`src/games/reef-world/`), measured with `npm run perf -- reef-world` (60 s, 4x CPU
throttle, 1366x768). There are no questions: the harness holds the mouse down and circles it every 250 ms, so
the fish swims a loop and the camera follows (the whole scene scrolls). Scene at this point: sea, sand, three
ridge layers per district row, light shafts, and the full ambient budget (18 fish, 40 bubbles, 60 plankton).

| Run                                      | Avg fps | Worst frame | p95     | Frames > 20 ms |
| ---------------------------------------- | ------- | ----------- | ------- | -------------- |
| WebGL (SwiftShader), 4x throttle         | 56.4    | 33.5 ms     | 33.3 ms | 215 of 3386    |
| Default Chrome flags (`RENDERER=canvas`) | 60.0    | 16.8 ms     | 16.8 ms | 0 of 3617      |

(`RENDERER=canvas` passes no WebGL flags, but Chrome still gave Phaser a WebGL context here, so it is not the
2D fallback the table above calls Canvas. Treat it as "whatever headless Chrome picks".)

Target: at least 30 fps throttled, so there is plenty of margin; later scene changes stay within 5% of 56.4
(>= 53.6) on SwiftShader. The WebGL run alternates between 60 and 30 fps (p95 33 ms), like Reef Runner:
software WebGL fill rate, since the world is mostly full-screen layers. The scene also watches itself: if 60
frames average over 40 ms it drops to low detail (two ridge layers and the light shafts hidden, about a third
of the ambient life). Not yet measured on real Chromebook hardware.

### Reef world, finished (PR 5, 2026-11-12)

Same method. Adds the plot shelves, buildings, minimap events and the rest of PRs 3-5. Two scenes: the empty
world (as above), and a **full reef** with all 70 plots built at level 3
(`npm run perf -- "reef-world&show=<id>:3@<plot>,..."`, a building of the right size on every plot).

| Run (WebGL SwiftShader, 4x throttle) | Avg fps                        | Worst   | p95     |
| ------------------------------------ | ------------------------------ | ------- | ------- |
| Empty world, three passes            | 56.6 / 54.5 / 55.4 (mean 55.5) | 33.5 ms | 33.3 ms |
| Full reef (70 level-3 buildings)     | 52.3                           | 33.5 ms | 33.4 ms |

Within 5% of the 56.4 baseline (>= 53.6). On this machine one pass of the same code varies by about 4% (51.9 to
56.6 seen), so compare means of several passes. Two fixes were needed to get here, worth keeping in mind for any
scene: buildings (vector Graphics) are hidden outside the camera's view plus a margin, since Phaser redraws every
Graphics each frame wherever it is (the full reef was 27.7 fps before); and the 70 plot shelves are baked into 27
textures (one per district and size) instead of live shapes (the empty world had dropped to 52.5). Invisible
hit-area rectangles are hidden too; a shape with zero alpha is still drawn.

## Reef Runner art update (2026-12-02)

Same method, Reef Runner only, measured against `main` on the same machine the same day.

| Build (WebGL SwiftShader, 4x throttle) | Avg fps (passes) | Worst in play | p95     |
| -------------------------------------- | ---------------- | ------------- | ------- |
| `main` before the update               | 51.8 / 51.7      | 33.4-66.7 ms  | 33.4 ms |
| Art update                             | 52.3 / 51.7      | 83.3-100 ms   | 33.4 ms |
| Art update, reduced motion             | 52.2             | 83.3 ms       | 33.4 ms |
| Art update, default GPU renderer       | 59.9             | 33.4 ms       | 16.8 ms |

Average frame rate is unchanged, and above the >= 45.0 floor. Lessons for the other scenes:

- **Full-screen layers are what cost.** A full-screen vignette dropped the scene to 41.6 fps. The update keeps
  only two 110 px edge strips. The caustic light is baked into the tiled floor texture, not drawn as its own
  layer.
- **One atlas, not many small textures.** Every picture except the tiling floor is drawn into a single canvas
  atlas (`src/games/reef-runner/art.ts`). With separate textures the scene was 46.5 fps, with stalls the first
  time each texture was drawn.

One stall remains: a single 83-100 ms frame at the first answer of each game (two long frames 120 ms apart,
answer then result). A CPU profile shows the main thread idle through it, so it is the software GPU process.
It is not the swirl, the card dimming, the wake, or the juice texture (each was ruled out by turning it off).
It is once per game. Check it on a real Chromebook (D5).

## Art update for every game (2026-12-02)

Same method, 40 s per game. `main` and this branch were built into separate folders and measured one after the
other on the same machine.

| Game (WebGL SwiftShader, 4x throttle) | `main` fps | Branch, first try | Branch, final | Change (final) |
| ------------------------------------- | ---------- | ----------------- | ------------- | -------------- |
| Target Shoot                          | 58.2       | 56.6              | 58.5          | +0.5%          |
| Fish Catch                            | 59.3       | 56.6              | 58.9          | -0.7%          |
| Boat Race                             | 58.3       | 54.2              | 58.5          | +0.3%          |
| Reef Runner                           | 50.5       | 50.1              | 50.1          | -0.8%          |
| Bubble Pop                            | 59.3       | 54.9              | 58.9          | -0.7%          |
| Pearl Drop                            | 59.6       | 58.7              | 58.7          | -1.5%          |
| Angler Light                          | 59.6       | 55.2              | 58.0          | -2.7%          |

On the first try, Boat Race, Bubble Pop and Angler Light were 7% slower, over the 5% limit. The cause was layers
that never move but were drawn every frame: the HUD bar and the prompt panel's shadow (a nine-slice). Painting
both into the scene's background texture (`paintChrome` in `src/games/shared/art.ts`) fixed it. Boat Race's
buoys also dropped their per-card shadow. The white prompt panel stays a live object, so effects still draw
under it (game-design §4.4). Pearl Drop and Reef Runner were not changed by that fix and were not re-measured.

The worst single frame is 67-100 ms in most games on both builds: a one-time stall in the software GPU
process (see "Reef Runner art update" above).

### Reef Runner reef walls and fish (2026-12-02)

Same method, 60 s passes. The first version (7 wall pieces a side, the edge shading strips, 10 floor
decorations) ran at 45.0 and 47.0 fps, under the >= 48.0 limit (5% below `main`'s 50.5 measured that day).
The coral walls are big images, and on software WebGL every pixel drawn costs. The final version has 6 pieces
a side, drawn smaller, no edge strips (the walls do that job), and 7 floor decorations: **52.0 / 52.4 / 52.2 fps**,
worst frame 83 ms, p95 33.4 ms. Reduced motion measured 48.1 on the first version, which had more to draw.

### Reef Runner pickups (2026-12-07)

One 40 s WebGL pass at 4x throttle with the runner layer (pooled pickup images, Kenney Fish Pack art): **60.0 fps**,
worst frame 33 ms, p95 16.8 ms. Faster than the 52.2 recorded above on the same harness; the pickups add at most a
handful of small images.

### Boat Race top-down rebuild (2026-12-07)

One 40 s WebGL pass at 4x throttle: **58.9 fps** (baseline 58.5), p95 16.7 ms. One painted course texture,
nine small Kenney images, a pooled 14-dot wake. Reef Defense re-measured after it switched to loading only its
own images: 59.3.

### Target Shoot gallery (2026-12-07)

One 40 s WebGL pass at 4x throttle: **59.5 fps** (baseline 58.5), p95 16.7 ms. One painted wall texture, three
tile-sprite rows, pooled ducks.
