# Name Pond

A cozy baby name picker. Float names on a pond, hear them spoken, like and vote with a partner, and rank a shortlist.
Free, works offline. May show short ads at natural pauses (off until launch). Everything stays on the device unless someone signs in to sync their pond or opts in to anonymous usage sharing.

Live site: https://name-pond.com/

## What's in this repo

| Path | What it is |
|---|---|
| `index.html`, `sound.js` (seasonal music and action tones, all synthesized, no audio files), `curated.js`, `names.json`, `fonts/`, icons, `manifest.webmanifest`, `sw.js` | The web app. This is the single source of truth; GitHub Pages serves it from `main`. |
| `supabase/` | Database schema, reports and setup notes for accounts and opt-in analytics. |
| `ios-app/` | The iPhone app (Capacitor + Xcode project), App Store listing, screenshots, plan and launch guide. |
| `docs/` | Privacy policy and support page (served at `/docs/...`), data audit, third-party notices. |
| `tests/run.py` | Automated browser checks for the web and iPhone builds. |
| `tools/` | Scripts used to build `names.json` from the source datasets. |
| `BRIEF.md` | The design and marketing brief behind the pre-launch polish. |

## Run the tests

```
pip install playwright && playwright install chromium
python3 tests/run.py
```

They also run on every push via GitHub Actions.

## Build the iPhone app

See `ios-app/LAUNCH-GUIDE.md`. In short, on a Mac: `cd ios-app && npm install && npm run sync && npm run open`.
`npm run sync` copies the web app from the repo root into `ios-app/www`, so edit the root files, never `www/`.

## Data

US Social Security Administration birth records (1880 to 2024) via the MIT-licensed `usbabynames` and `dxdc/babynames` projects (see the LICENSE files). Meanings, nicknames and pronunciations are informational and not human-verified. Popularity by state comes straight from the SSA's state files (`states.json`, rebuilt with `python3 tools/build_states.py namesbystate.zip`).
