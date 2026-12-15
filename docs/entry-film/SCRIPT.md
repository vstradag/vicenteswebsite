# Entry film: "A Passing Glance"

A silent, looping film for the top of the homepage. About 20 seconds. Sober in
tone and colour, after the Aimé Leon Dore holiday film: one still room, natural
light, no music, no voice. The film is about the research, not about Vicente;
he appears for about a second, once.

The title borrows from Vicente's salon-hang paper ("Imperfectly and by only a
passing glance", 2026).

## Look

| | |
|---|---|
| Palette | slate grey-blue walls `#3d464b`, oxblood `#6e2424`, camel `#b08a5e`, cream `#efe9df`, ink `#181818` |
| Light | soft daylight from one side; no coloured light, no glow |
| Camera | static or a slow dolly; no handheld, no fast cuts |
| Texture | 35 mm film, fine grain, slightly lifted blacks |
| People | backs, hands and walking figures; no faces except Vicente's single glance |
| Sound | none (the video plays muted) |

## Shots

Hard cuts, 19.3 seconds, looping. The strand index at the foot of the page
underlines the strand on screen. Fashion is the newest strand: it gets its own
shot, the only oxblood figure in the film, and a "New" tag in oxblood.

| # | In edit | Strand | Shot |
|---|---|---|---|
| 1 | 0:00–0:04 | Museums | Wide, slow push. A slate-grey gallery hung floor to ceiling in a dense salon hang of gilt frames. One visitor in a camel overcoat stands with their back to us, looking up. |
| 2 | 0:04–0:07.3 | Eye tracking | Close-up. A hand sets black eye-tracking glasses (cameras at the bridge) on a walnut desk beside an open notebook. |
| 3 | 0:07.3–0:11.3 | Fashion | A model in a long oxblood overcoat and camel trousers walks slowly across a grey-blue studio, face turned away, one long shadow behind her. |
| 4 | 0:11.3–0:14.6 | Digital health | Over the shoulder. Hands hold a phone above a kitchen table in a rural Mexican home; the phone frames a plate of food. Late light through a doorway. |
| 5 | 0:14.6–0:15.8 | (none) | Vicente, from his portrait: red turtleneck, gold glasses, slate wall, gilt frame. He turns from the painting toward us. 1.2 seconds, then cut. |
| 6 | 0:15.8–0:19.3 | (none) | The empty gallery bench and one gilt frame. Loops back to shot 1. |

The cut itself lives in `src/data/entryFilm.json`; the page and the edit
script both read it.

## Overlay (built in the page, not in the film)

- Centred wordmark: VICENTE ESTRADA GONZALEZ, spaced capitals.
- Under it, the place and today's date there: "Sydney, Australia | Tuesday, December 15, 2026".
- At the foot, centred: Behavioral and Vision Scientist, the Scholar numbers,
  and the strand index (Museums, Eye tracking, Fashion New, Digital health).

## Generation (ElevenLabs flow "Website entry film — A Passing Glance")

Made with LTX-2 Fast, 1080p, 6 s a clip, no audio, about 7k credits in all
(Seedance 2.5 at 1080p was priced at 182k for the six shots). Vicente's shot
starts from a still that GPT Image 2.5 made from the site portrait, placed on
the slate wall; LTX-2 then animates the glance. LTX-2 Fast wants prompts of
three sentences or fewer, so the prompts actually used are shorter versions of
the ones below, each ending on the style line:

> 35mm film, fine grain, muted slate, oxblood, camel and cream palette, calm,
> no text.

The first fashion take showed the observer's face and doubled the model; the
first bench take came back pillarboxed and faded to black. Both were redone.
The fashion and bench clips still came back pillarboxed and are cropped in the
edit.

The fuller prompts first drafted:

1. **Museums.** Slow dolly-in, wide shot. A quiet museum gallery with slate
   grey-blue walls hung floor to ceiling with gilt-framed oil paintings in a
   dense salon hang. A single visitor in a camel overcoat stands still with
   their back to the camera, looking up at the wall. Dust drifts in the light
   from a high window.
2. **Eye tracking.** Close-up, slow push-in. A hand gently sets a pair of slim
   matte-black eye-tracking research glasses, with tiny cameras at the nose
   bridge, down on a walnut desk beside an open notebook of handwritten notes.
   Shallow depth of field.
3. **Fashion.** Static medium-wide shot in a grey-blue studio with a pale
   wooden floor. A model in a long oxblood wool overcoat, camel trousers and
   brown leather shoes walks slowly across the frame from left to right. In
   the soft out-of-focus foreground, the back of a seated observer's head
   wearing slim black eye-tracking glasses turns to follow the walk. The
   model's face is turned away.
4. **Digital health.** Over-the-shoulder close-up. Two hands hold a smartphone
   above a wooden kitchen table in a rural Mexican home; the phone screen
   shows the plate of nopales, beans and corn tortillas below it, framed by a
   thin white outline. Late afternoon light through an open doorway,
   terracotta and cream walls.
5. **Vicente** (reference: the site portrait). The man from the reference
   image, in the same red turtleneck and gold aviator glasses, stands in front
   of a slate grey-blue gallery wall. He looks to the side at a painting, then
   glances back toward the camera with a slight smile. Static camera, chest-up
   framing. Maintain exact appearance from the reference image, consistent
   face, no deformation.
6. **Close.** Static wide shot. An empty wooden museum bench in front of a
   slate grey-blue wall with a single gilt-framed painting. Soft daylight
   slowly dims across the wall. Complete stillness.

## Edit

`node scripts/build-entry-film.mjs [clips-dir]` (clips default to
~/dev/entry-film-clips, named as in the shot list). It cuts each shot, grades
them onto one palette (less saturation, lifted blacks, fine grain) and writes:

- `passing-glance-1080.mp4`, 1920x1080, about 2 MB;
- `passing-glance-portrait.mp4`, 720x1280, for phones held upright: each shot
  is cropped around its `focus`, and the fashion shot pans to follow the model;
- `passing-glance-poster.jpg`, from shot 1.

The page shows the poster until the film can play, plays it only while the
entry is on screen, and shows only the poster when the visitor asks for
reduced motion.

## When Vicente records himself

Shot 5 is the only one to replace: save it as `5-vicente.mp4` with the
clips, set its `from` and `length` in the shot list, and rerun the script. Film about three seconds, chest up, against
a plain grey wall, in daylight from a window to one side: look at something
off-frame, then glance at the lens. Keep the turtleneck (oxblood or red) so the
colour thread survives.
