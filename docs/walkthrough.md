# Walkthrough

This follows one film from an empty app to an MP4. The screenshots come from the built app (`npm run walkthrough` regenerates them). The footage in them is generated colour fields, so the pictures are plain; the text, controls and wording are the real ones.

## 1. Home

![Home screen](img/01-home.png)

The home page has one box: describe the film in a sentence. Below it are quick starts (shop promo, seasonal sale, opening hours, product teaser, app launch, TikTok reel) and four templates. If you have no footage at all, the lower panel starts a film from a brand name. Under the box the app says your photos and videos stay on this computer.

## 2. Brief

![Brief step](img/02-brief.png)

Press New. Add your media: clips, photos and one music track. The app shows each file with its length and size, and draws the music's waveform. Then describe the film in your own words. Pick a style (Auto style, Energetic, Premium or Minimal) and a length (any, 7, 15 or 30 seconds). You can also speak the description. If you leave the style on Auto, Takt picks one from your words and tells you why in the next step.

Press Make my video.

## 3. Plan

![Plan step](img/03-plan.png)

The editor opens with the film at the top and a Watch your film button. The film is already planned: scene count, length and aspect ratio sit in the green badge (for example "4 scenes, 14.6s, 16:9").

## 4. Edit the scenes

![Scene list](img/04-scenes.png)

Further down:

- Recipes. The film is built from a recipe, a structure with a hook, proof and a close. Pick another recipe or mix them (hook from one, proof from another). The same words and media are used, in a different structure. The app notes that cut rates come from a study of reference films, while easings and fonts are interpretation, not measured.
- Why Takt chose this. A one-line reason for the choice, for example that Premium was picked because you said "calm".
- Scenes. Each card shows the words to say, what the scene does, its type (title card, hero clip, end card), and its length with plus and minus buttons. Reorder with the arrows, or remove a scene.
- Missing information. When the brief lacks something, the scene says so in brackets, for example `[NEED: a clear next step, such as a website or opening hours]`, and the export asks before it sends unfinished text.
- Sound bed and credit line. A soft sound bed made by Takt is on by default and is replaced by your own music. A small "Made with Takt" line on the end card is off by default.

Save as style stores the plan under Templates, in a list of your own video styles, so you can start another film from it.

## 5. Export

![Exporting](img/05-exporting.png)

The bar at the bottom holds the player, the aspect ratio (16:9, 9:16, 1:1), motion, resolution and the Export MP4 button. All 3 sizes exports every aspect ratio. Export runs in the page and shows its progress on the button.

![Film ready](img/06-ready.png)

When it finishes, a banner says the film is ready and where it was saved. If the browser could only encode Opus audio, the banner says in plain words which players may not play it. See Known limits in the README.

## Free tier and billing

The top bar shows how many free exports are left today. Billing exists in test mode only. No live payment is connected.
