# Eye-tracking data on the website

The "Through the eye tracker" section (`src/components/GazeLab.tsx`) shows
what the scene camera of a pair of eye-tracking glasses records while someone
looks at an artwork, and the 3D character wears the glasses and "looks
around" with fixation timing taken from real data.

## "How eye tracking works" explainer

`src/components/EyeTrackingExplainer.tsx` plays a four-step animated
explanation (infrared light → eye cameras → scene camera with fixations and
saccades → what it reveals) the first time the 3D character appears in a
visit (`sessionStorage`). Desktop: floating card bottom-left; phones and
tablets: in the page right under the character. It pauses on hover or when
scrolled away, can be skipped, and can be replayed from the "How does eye
tracking work?" button. The 3D scene announces the moment with the
`character:first-show` window event.

## What is real and what is simulated

| Part | Source |
| --- | --- |
| Fixation durations, saccade sizes and timing | **Real.** Aggregate statistics from 43,615 fixations (24 viewers, 49 recordings, Tobii Pro, Penn Center for Neuroaesthetics face-viewing study), in `src/data/gazeParams.json` |
| Where the eyes land on each artwork | **Modelled.** A visual-salience map of the image (`src/data/gazeSaliency.json`) plus inhibition of return |
| "Slow looking" | **Illustrative.** 30 s instead of 3 s, fixations ×1.6 longer and slightly shorter jumps |

The page says this under the demo. No individual recordings are published:
only summary statistics leave your machine.

## Recompute the statistics

From any Tobii Pro Lab **fixation export** (Analyze → Data export, one row
per fixation):

```bash
node scripts/gaze-params-from-tobii.mjs path/to/export.csv
```

Required columns: `Recording name`, `Recording timestamp` (µs),
`Eye movement type`, `Eye movement type index`, `Gaze event duration` (ms),
`Fixation point X`, `Fixation point Y`. Optional: `Participant name` (used
only to count viewers).

## Using real scanpaths on artworks (next step)

To replay real viewers instead of simulated ones, export fixations mapped
onto the artwork image:

- **Tobii Pro Glasses + Pro Lab:** Snapshot → Assisted/real-world mapping
  onto a photo of the artwork → export with *Fixation point X/Y* in snapshot
  coordinates.
- **Pupil Labs Neon / Pupil Cloud:** Reference Image Mapper (or Marker Mapper)
  enrichment → `fixations.csv` with `fixation x [px]` / `fixation y [px]` in
  reference-image coordinates.

Then reduce it to this format (one row per fixation, positions as 0–1
fractions of the image width/height):

```csv
artwork,viewer,fixation,start_ms,duration_ms,x,y
industrious-light,v01,1,0,240,0.52,0.41
industrious-light,v01,2,275,310,0.61,0.38
```

Use anonymous viewer codes, publish only data your ethics approval and
consent forms allow, and prefer a few representative or averaged scanpaths.

## Artworks and permissions

| Artwork | Status | Credit shown on the site |
| --- | --- | --- |
| Phillip Adams, *Industrious Light: Baldwin Locomotive Works* (2019) | Permission from the artist, the photographer and Mural Arts Philadelphia, obtained by email for the Penn Center for Neuroaesthetics Artwork Repository paper (APA permissions form) | "Industrious Light: Baldwin Locomotive Works © 2019 City of Philadelphia Mural Arts Program / Phillip Adams, 417 North 20th Street. Photo by Steve Weinik." |
| Giotto, *The Seven Vices: Desperation* (c. 1306) | Public domain | Giotto, Scrovegni Chapel, Padua. Public domain. |
| Giotto, *Joachim's Dream* (c. 1303–05) | Public domain | Giotto, Scrovegni Chapel, Padua. Public domain. |

The mural permission was given for the paper. If it is unclear whether it
also covers this website, a one-line confirmation email to Mural Arts
Philadelphia settles it.

Images come from the repository's public image set
(https://github.com/vstradag/TRT, files 060, 111 and 255).
