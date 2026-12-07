# Architecture

Takt turns a brief into a film in three steps. All of it runs in the browser.

1. Plan (`src/lib/plan`). `brief.ts` reads the text and picks out facts, names and numbers. `planner.ts` chooses scenes and a recipe from `recipes.ts`. `script.ts` and `story.ts` write the lines and set the pacing. `review.ts` checks the plan and lists anything it dropped, word for word. `personalize.ts` applies the user's own names and text.
2. Render (`src/lib/render`). `compositor.ts` draws each frame on a canvas from the plan and the user's media. `soundbed.ts`, `soundevents.ts` and `onset.ts` build the music bed and cut to the beat. `voice.ts` loads the voice engine on demand.
3. Export (`src/lib/render/exporter.ts`). Frames and audio go through WebCodecs and are muxed to an MP4 in the page.

State lives in `src/stores`. Views live in `src/features`.

Recipe data is in `src/data/recipe-library.json`, validated against `recipe-schema.json`. See `recipe-library.md` for the format.
