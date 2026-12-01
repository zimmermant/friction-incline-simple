# Block on an incline, pulled up the slope (simplified)

**Live:** https://zimmermant.github.io/friction-incline-simple/dist/friction_incline_simple.html

A simplified version of [Block on an incline, pulled up the slope](https://zimmermant.github.io/friction-incline/dist/friction_incline.html) for students: **the tension T is the only control**. A hand pulls the string up the slope; the incline is fixed at θ = 30° and μ at 0.40 (μₖ = 0.30), there is no worked calculation, and a slide replays instead of stopping at a stop.

At 30° (tan 30° > 0.40) the block slides both ways: it holds for 15.1 N ≤ T ≤ 83.0 N, with friction up the slope below W sin θ = 49.1 N and down it above. Too little pull slides B down into stop D; too much slides it up into stop C. At a stop it holds 1.5 s, then starts again from its start with T unchanged.

## Controls

| Control | What it does |
|---|---|
| **Tension T** | 0 to 100 N, step 0.5 N. Within 0.75 N of W sin θ = 49.1 N it lands exactly on it (no friction). Moving it during the hold at a stop cancels the replay. |
| **Show components of W** | Dashed W sin θ and W cos θ in the free-body diagram. |
| **Reset** | B back to its start, T back to its loaded value. |

URL preset: `?t=90` (B slides up into stop C, again and again). An old link with `mu=` or `theta=` gets a note: "Fixed here: μ = 0.40, θ = 30° (the link's values are not used)."

Open `dist/friction_incline_simple.html` in any browser: one self-contained file, no server, no network.

## Building and checking

- `npm test` (Node 22): physics, motion and replay, the scene and the hand, the presets note, unit lints, the template, the build.
- `node build.js`: writes `dist/friction_incline_simple.html` (one offline file, byte-reproducible, ≤ 250 KB).
- `tools/browser-harness.js`: layout checks in a real browser at 1280×720 and 800×750 (see the file's header).
- `node tools/mutations.mjs --coverage --strict`: the mutation audit (cap memory: `NODE_OPTIONS=--max-old-space-size=2048`).

The hand image was generated with Codex image generation; its source is in `assets/source/`.

## License

MIT (see `LICENSE`).
