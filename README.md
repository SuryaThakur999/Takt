<p align="center">
  <img src="assets/readme-banner.png" alt="The Takt editor with a planned film for Blue Door Coffee Roasters" width="100%" />
</p>

<h1 align="center">Takt</h1>
<p align="center"><em>write what the film is about, get a cut that lands on the beat.</em></p>

<p align="center">
  Takt turns a written brief and your own clips, photos and music into a short video. It plans the scenes, sets the
  text, cuts to the beat and exports an MP4. It all runs in the browser. Nothing is uploaded.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-React-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript and React">
  <img src="https://img.shields.io/badge/license-MIT-3776AB?style=flat" alt="MIT license">
  <img src="https://img.shields.io/badge/cost-%240-0ea47a?style=flat" alt="Runs for free">
  <img src="https://img.shields.io/badge/runs%20in-your%20browser-5b5bd6?style=flat" alt="Runs in the browser">
  <img src="https://img.shields.io/badge/billing-test%20mode%20only-lightgrey?style=flat" alt="Billing is test mode only">
</p>

<p align="center"><sub><a href="#examples">Examples</a> · <a href="#quick-start">Quick start</a> · <a href="#structure">Structure</a> · <a href="#tests">Tests</a> · <a href="#known-limits">Known limits</a> · <a href="#license">License</a></sub></p>

---

## Examples

`examples/films/` holds the original demo and three films Takt exported from one-line briefs, plus a screenshot of the editor for each.

| Brief                                                                       | File                   |
| --------------------------------------------------------------------------- | ---------------------- |
| A calm film for my cafe Aurel, 15 seconds                                   | `aurel-cafe.mp4`       |
| A calm film for Blue Door Coffee Roasters, 15 seconds                       | `blue-door-coffee.mp4` |
| A bright, energetic film for Mint Studio, a small design studio, 12 seconds | `mint-studio.mp4`      |

`takt-demo.mp4` is the first demo Takt exported, with real footage: 18 seconds, 1920x1080, H.264 and AAC. Its picture clips are third-party samples, not footage made for Takt:

- The forest scene appears to be from Big Buck Bunny ((c) Blender Foundation, [Creative Commons Attribution 3.0](https://creativecommons.org/licenses/by/3.0/)). I identified it by how it looks and have not confirmed the source.
- The jellyfish and sea clips are sample clips of unverified origin. The jellyfish one carries a watermark with a web address. They are not Takt-made footage and I have not confirmed their licences.

Two things to know before you watch them. The footage is generated colour fields made with ffmpeg (`examples/footage/`), not camera work, so these show the planning, text and timing and not what real clips look like. And Takt exported them at 1280x720 with Opus audio, because headless Chrome has no AAC encoder. The files here are those exports re-encoded with ffmpeg to 1920x1080 H.264 (High profile, CRF 14) with AAC audio at 256 kbps, so they play on iPhone and in QuickTime. The 1080p is an upscale of the 720p picture. `npm run demos` rebuilds the raw exports; the re-encode is one ffmpeg command per file.

## Quick start

```sh
npm install
npm run dev        # dev server on http://localhost:5173
npm run build      # type-check, then build to dist/
npm run preview    # serve dist/ locally
```

Node 20 or newer.

## Scripts

| Script                 | What it does                                                                 |
| ---------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`          | Vite dev server                                                              |
| `npm run build`        | `tsc -b` then `vite build`                                                   |
| `npm run build:single` | Builds, then packs the app into one HTML file (`scripts/package-single.mjs`) |
| `npm run demos`        | Re-exports the three example films (build first; needs Chrome and ffmpeg)    |
| `npm test`             | Unit tests, then a build and the browser tests against `dist/`               |
| `npm run test:unit`    | Unit tests only (no browser needed)                                          |
| `npm run lint`         | oxlint                                                                       |
| `npm run format`       | Prettier, write                                                              |
| `npm run format:check` | Prettier, check only                                                         |

## Structure

```
src/
  main.tsx            entry point
  app/                App shell and routing between views
  features/           editor, home, projects, billing: one folder per area
  components/         shared UI: top bar, sidebar, toasts, thumbnails
  stores/             app state (projects, kit, billing)
  lib/plan/           brief reading, planner, recipes, script, story, review
  lib/render/         compositor, exporter, sound bed, voice, media helpers
  data/               recipe library and its JSON schema
  styles/             global CSS (Tailwind)
public/               icons, manifest, service worker (sw.js), _headers
tests/                unit/, e2e/, fixtures/ (generated), run.mjs
examples/             demo films and the generated footage they use
assets/               README banner
docs/                 architecture and recipe library notes
scripts/              build helpers
```

There is no `hooks/` folder because the code has no custom hooks yet.

## Tests

`npm test` needs Chrome (set `CHROME_PATH` if it is not at `/usr/bin/google-chrome`) and ffmpeg, which makes the small media fixtures in `tests/fixtures/out`. The runner exits non-zero if any suite fails or does not print its pass line. `npm run test:unit` needs only Node.

## Known limits

- Export audio. The exporter checks WebCodecs and uses AAC when the browser has an AAC encoder (desktop Chrome and Edge do). Browsers without one fall back to Opus in MP4, and the app says so in the transport bar, because QuickTime and Safari do not play Opus in MP4. Remux with `ffmpeg -i in.mp4 -c:v copy -c:a aac out.mp4` if you need AAC.
- Not tested: a real iPhone, a real AAC encoder run, voice input on real devices, and the sound bed played back from a real MP4 on other players.
- Billing runs in test mode only. No live payment is connected.
- The service worker cache name (`takt-shell-vN` in `public/sw.js`) must change with every release so clients pick up the new build.

## License

MIT, see `LICENSE`.
