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

<p align="center"><sub><a href="#what-it-does">What it does</a> · <a href="#how-it-works">How it works</a> · <a href="#examples">Examples</a> · <a href="#quick-start">Quick start</a> · <a href="#how-it-compares">Compare</a> · <a href="#structure">Structure</a> · <a href="#known-limits">Known limits</a> · <a href="#license">License</a></sub></p>

<p align="center"><strong>Three Yoki films</strong>, supplied for the Takt demo. Select a preview to open its MP4.</p>

| First film to latest | Blue gradient typography | Bold color typography |
| --- | --- | --- |
| [![Yoki: first film to latest](assets/yoki-first-film-to-latest.gif)](examples/films/yoki-first-film-to-latest.mp4) | [![Yoki: blue gradient typography](assets/yoki-blue-gradient-typography.gif)](examples/films/yoki-blue-gradient-typography.mp4) | [![Yoki: bold color typography](assets/yoki-bold-color-typography.gif)](examples/films/yoki-bold-color-typography.mp4) |

---

## What it does

You write a sentence or two: what the film is for, how long, the feeling. Add your own clips, photos and a music track if you have them, or start from just a name. Takt reads the brief, picks a recipe for how the film is built (hook, proof, close), writes the on-screen lines from your own words, and lays the cuts on the beat of your music. You can change any scene, then export.

Three rules the app keeps to:

- Your words stay yours. Typed names and lines go on screen as typed. Anything the planner leaves out is listed, word for word, not dropped quietly.
- No invented filler. If something is missing, such as a website or opening hours, the scene shows a bracketed `[NEED: ...]` note instead of a made-up line.
- Nothing leaves your computer. Planning, rendering and export all run in the page.

## How it works

Five steps. [docs/walkthrough.md](docs/walkthrough.md) has each one in detail with screenshots from the real app.

| 1. Brief                                                       | 2. Plan                                                      | 3. Edit                                                           | 4. Export                                                      |
| -------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------- | -------------------------------------------------------------- |
| <img src="docs/img/02-brief.png" alt="Brief step" width="240"> | <img src="docs/img/03-plan.png" alt="Plan step" width="240"> | <img src="docs/img/04-scenes.png" alt="Scene editor" width="240"> | <img src="docs/img/06-ready.png" alt="Film ready" width="240"> |

Under the hood the film goes plan, then render, then export, all in `src/lib`. [docs/architecture.md](docs/architecture.md) describes it.

## Examples

The three Yoki films above are the featured videos in this repository. Each preview links to its MP4 in `examples/films/`:

| Video | MP4 |
| --- | --- |
| First film to latest | [`yoki-first-film-to-latest.mp4`](examples/films/yoki-first-film-to-latest.mp4) |
| Blue gradient typography | [`yoki-blue-gradient-typography.mp4`](examples/films/yoki-blue-gradient-typography.mp4) |
| Bold color typography | [`yoki-bold-color-typography.mp4`](examples/films/yoki-bold-color-typography.mp4) |

These are supplied Yoki films, not exports made by Takt. The original Takt demo is preserved at [`examples/archive/takt-demo-original.mp4`](examples/archive/takt-demo-original.mp4), with its old preview at [`assets/takt-demo-original.gif`](assets/takt-demo-original.gif). It is archived and is no longer the featured demo.

The editor-generated examples from one-line briefs remain in `examples/films/`: `aurel-cafe.mp4`, `blue-door-coffee.mp4`, and `mint-studio.mp4`, with an editor screenshot for each. Their abstract footage is generated with ffmpeg (`examples/footage/`), not camera work. Those show Takt's planning, text and timing, not what real clips look like. Their original exports were 1280x720 with Opus audio; the checked-in versions were re-encoded to 1920x1080 H.264 with AAC, so the 1080p picture is an upscale. `npm run demos` rebuilds these three generated examples.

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
| `npm run walkthrough`  | Re-captures the screenshots in `docs/img` (build first)                      |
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
assets/               README banner and hero animation
docs/                 walkthrough, architecture, recipe library notes
scripts/              build helpers
```

There is no `hooks/` folder because the code has no custom hooks yet.

## How it compares

Checked against each project's own README on December 7, 2026. This is a map of what each one is, not a ranking.

|                   | Takt                           | [HyperFrames](https://github.com/heygen-com/hyperframes) | [OpenFilm](https://github.com/openfilm/openfilm) | [LosslessCut](https://github.com/mifi/lossless-cut) |
| ----------------- | ------------------------------ | -------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------- |
| You start from    | A written brief and your media | HTML files with data attributes                          | A coding agent that makes the film               | A video file to trim                                |
| Runs in           | The browser                    | Node 22.19 or newer, headless Chrome, FFmpeg             | A desktop app or your coding agent               | A desktop app                                       |
| Needs an AI agent | No                             | Built for agents                                         | Yes                                              | No                                                  |
| Licence           | MIT                            | Apache 2.0                                               | MIT                                              | GPL 2.0                                             |

Takt is smaller than all three. It makes short branded films from a brief and does not edit arbitrary timelines.

## Tests

`npm test` needs Chrome (set `CHROME_PATH` if it is not at `/usr/bin/google-chrome`) and ffmpeg, which makes the small media fixtures in `tests/fixtures/out`. The runner exits non-zero if any suite fails or does not print its pass line. `npm run test:unit` needs only Node.

## Known limits

- Export audio. The exporter checks WebCodecs and uses AAC when the browser has an AAC encoder (desktop Chrome and Edge do). Browsers without one fall back to Opus in MP4, and the app says so in the transport bar, because QuickTime and Safari do not play Opus in MP4. Remux with `ffmpeg -i in.mp4 -c:v copy -c:a aac out.mp4` if you need AAC.
- Not tested: a real iPhone, a real AAC encoder run, voice input on real devices, and the sound bed played back from a real MP4 on other players.
- Billing runs in test mode only. No live payment is connected.
- The service worker cache name (`takt-shell-vN` in `public/sw.js`) must change with every release so clients pick up the new build.

## License

MIT, see `LICENSE`.
