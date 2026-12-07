# Apple DNA corpus v1 and Takt recipe library v0.2: handover

Built 2026-12-02 by agent 10 from slices 1-9 (final versions) plus a fresh fetch of the full official English WebVTT for films 1 and 2 (31 cue rows, public Apple HLS, no login). Source study is v5.1 only; v5.2 is not on file.

## Files

- apple_dna_corpus_v1.jsonl.gz: 54717 rows, one JSON object per line (gzip). Rows with no film are cross-film (267).
- takt_recipe_library_v0.2.json: 12 film profiles + 10 recipes (6 presets, dense music-led, narrative, quiet-close module, the typed-cursor reference from Surya's video, variant rules). All validate against the schema.
- takt-style-recipe.schema.v0.2.json: JSON Schema for a recipe (nulls allowed on unmeasured numbers).
- manifest.json: the table below plus confidence counts.

## Row counts per film

| Film              | Rows | Frames measured | Audio rows | Structure | Text | Colour | Findings |
| ----------------- | ---- | --------------- | ---------- | --------- | ---- | ------ | -------- |
| 1 Mac mini        | 1616 | 909/909         | 542        | 22        | 110  | 1      | 32       |
| 2 MacBook Air     | 2156 | 1080/1080       | 637        | 71        | 339  | 1      | 28       |
| 3 AirPods Pro 3   | 1952 | 1286/1286       | 455        | 49        | 135  | 1      | 26       |
| 4 iPad Air        | 2446 | 1553/1553       | 668        | 103       | 101  | 1      | 20       |
| 5 iPhone 17e      | 3117 | 1628/1628       | 966        | 260       | 212  | 2      | 49       |
| 6 iPad mini       | 3141 | 1805/1805       | 1008       | 75        | 220  | 1      | 32       |
| 7 Mac Studio      | 3140 | 1860/1860       | 826        | 202       | 248  | 1      | 3        |
| 8 iPhone 18 Pro   | 6471 | 4133/4133       | 1843       | 269       | 221  | 1      | 4        |
| 9 iPhone Air      | 6650 | 4337/4337       | 1470       | 660       | 131  | 2      | 50       |
| 10 Apple HomeView | 7021 | 4496/4496       | 1898       | 373       | 192  | 2      | 60       |
| 11 MacBook Neo    | 8451 | 5315/5315       | 2235       | 92        | 698  | 10     | 101      |
| 12 iPhone Duo     | 8289 | 5442/5442       | 1831       | 178       | 744  | 1      | 93       |

Rows per confidence value: {'read_from_study': 3536, 'measured_earlier_quoted': 624, 'observed_visual': 216, 'inferred': 219, 'unknown': 37, 'measured_fresh': 49752, 'measured_ramp': 7, 'mixed_study_partition_fresh_metrics': 183, 'official_caption': 143}

## Normalisation applied

- film = integer or null. fps = 23.976 / 29.97 / 30.0 floats. easing = "unknown" unless the row is a measured ramp or a study-stated cut type (original text kept in extra.easing_raw).
- color = JSON object (numbers parsed where the text had key=value) or null. measure_res on every row (n/a for study text and audio).
- confidence vocabulary: measured_fresh (measured by an agent in this pass), measured_earlier_quoted (measured by an earlier pass, quoted in v5.1, or a study MEASURED tag), measured_ramp, mixed_study_partition_fresh_metrics, official_caption, read_from_study, observed_visual, inferred, unknown. Original label kept in confidence_raw.
- domain added: frame_metric / audio / structure / colour / text / finding. slice and row_uid added.
- Dedupe: 58 duplicate rows dropped (films 7, 8 overlap with slice 7 text rows, others minor).
- Films 1-2: measure_res 960x540, colour dicts, full Mini and Air VTT added as rows. Agent 1's onsets (10 ms rule, 118 and 151) and the study onsets (75, 94) stay in separate rows and are not merged.
- Resolutions differ across films (1080p for 3-4, 480x270 pixel metrics for 5-6, 960x540 elsewhere). Do not compare luma or motion values across films without checking measure_res.

## Open conflicts, flagged and NOT encoded

1. MINI-OPEN: D1 says dark void with parts assembling; D2 says a hand slides a silver chassis onto pale gray; fresh luma at f6 is about 190 (bright), supports D2. Needs a visual check. hero_reveal has no opening shot.
2. DUO-END: appendix says letter-by-letter end-card entrance f5320-5328; spec says wipe-in from f5321. quiet_close entrance = "unresolved"; the engine keeps its current end-card behavior.
3. Loudness bases: study values (-19.x) are a 16 kHz mono downmix; fresh values (about -15.6 to -16.2) are stereo. The roughly 3.2 LU offset is an inference, not a re-run on one basis.

## What the recipes contain, and do not

- Rhythm numbers (shots, cuts per minute, average shot length) are computed from the study catalog and the measured frame counts. Stated medians: 17e 0.584 s, iPad mini 3.17 s (study measured). Average and median differ; do not mix them.
- Easings are the style spec's INTERPRETATION values. The only measured easing evidence is 7 rows from films 5-6 (global luma ramps, curve family inferred). No Apple easing curve is measured anywhere.
- Fonts: Inter stack is an interpretation. Colours: no per-element palette measured. Audio: never listened to.

## What the Takt builder must import

1. Load the library JSON and validate each recipe against the v0.2 schema at import time. Reject a recipe with hue animation, a dissolve not chosen by the user, a black beat other than 1 frame, or a content bridge without a match check (spec section 11).
2. Treat `confidence` on every track as UI-visible: show measured vs interpretation in Advanced details, same wording as the coverage matrix.
3. Keep easings as tunable named constants (the `easings` map), not literals.
4. Use the corpus only as evidence, not at render time: look up by row_uid / film / domain when a recipe cites it. It is large (mostly per-frame rows); do not bundle it into the client. Load the gz offline or from a server file.
5. Honour `open_conflicts`: those items must not be encoded.

## Where recipes plug into the engine

I have not seen the Takt repo. Names below come from the coverage matrix and style spec; the builder should confirm them.

| Recipe                                                                                                                                                                                                              | Engine regime / scene kinds (from the coverage matrix)                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| hero_reveal                                                                                                                                                                                                         | hero-reveal, one-take, posture-chain; blur-swap and morph transitions; held-take camera drift                                 |
| word_volley                                                                                                                                                                                                         | word-volley regime; `drawCenteredWords`, `wordPerform`; blackBeat (1 frame, fast regimes only)                                |
| spec_slam                                                                                                                                                                                                           | spec-slam; keywordScale 4 in `drawCenteredWords`                                                                              |
| screen_story                                                                                                                                                                                                        | screen-bridge (`deviceFrame`), `drawCaption`; content bridge needs the +-4% match check                                       |
| build_teardown                                                                                                                                                                                                      | teardown-bookend, `buildTeardown` scene kind                                                                                  |
| dense_music_led                                                                                                                                                                                                     | no dedicated regime in the 13; map to the energetic RHYTHM table plus onset snap once R-AUD-02 is built                       |
| narrative                                                                                                                                                                                                           | home-story regime (fadeBlack max one)                                                                                         |
| quiet_close                                                                                                                                                                                                         | `endCard` scene kind, 1 s audio tail (P-09)                                                                                   |
| ref-yoki-numbers-line                                                                                                                                                                                               | not an Apple regime: typed cursor plus chip events. Needs a new scene kind (type_on_cursor, count_up, chip fly-in). Optional. |
| A recipe selects a regime, overrides its RHYTHM constants, accent set, caption placement and end-card text, and is serialized as the saved style (the Kozy retention loop). Variant axes are in `variant_rules_v1`. |

## Not covered by any file

Element-level motion tracks, per-letter timing, fonts, real easing curves, per-element colour, listening to audio, and the v5.2 corrections. Closing these needs frame review or a re-sent v5.2, not more extraction.
