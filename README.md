# Sunaina — Portfolio
Static site, no build step, no dependencies.
- `index.html` landing page (5 folders, sound toggle)
- `case-studies/` three original case-study files (unmodified, self-contained)
- `project-pages/` RA.A.M and AI Companion work-in-progress pages
- `assets/` cover images extracted from the case studies, plus `wip.css`
## Run locally
Open `index.html` in a browser, or run `python3 -m http.server` in this folder and visit http://localhost:8000.
## Deploy
Upload the whole folder to any static host (Netlify Drop, GitHub Pages, Vercel, Cloudflare Pages). All paths are relative.
## Notes
Sound uses the Web Audio API, starts only after a click/keypress, is off by default, and the choice is stored in localStorage.

## Resume
Your resume is at `assets/Sunaina_Resume.pdf` and the download button is wired to it. To update it, replace that file (or change `resumePath` in `index.html`).

## Gallery (Beyond the Interface)
Photos live in `assets/gallery/`. Edit the `tiltedImages` array in `index.html` to add or replace images.

## QIK case study
`case-studies/qik-interactive-case-study.html` is your interactive QIK case study (self-contained). `case-studies/qik/` only holds the folder cover and file artwork.

## Gallery clip
`assets/gallery/event-clip.mp4` is linked below the photo band; `photo-8.jpg` is a still from it.

## Folders (home page order)
1. Game Design → `case-studies/game-design.html` (QIK Card Game + Twist & Trail)
2. Antarctic Digital Twin
3. Health Tech & Food → `case-studies/health-food.html` (Healthy Bites + Culturally Adaptive Map Icons)
4. Mtoto · AI Companion
5. Penny Path (FinTech) — placeholder, no link yet. To publish: add `case-studies/penny-path.html` and set its `href` in the `PROJECTS` array in `index.html`.
6. RA.A.M UX Design System (work in progress)
