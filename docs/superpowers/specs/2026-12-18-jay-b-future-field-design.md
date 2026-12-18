# Jay B. — Future Field redesign

Date: 2026-12-18
Owner: Jay B. site (`jay-b/`)

## Intent and why

Jay's new feedback describes a clean, futuristic site in teal/mint green, red, and orange. He likes tennis, baseball, football, and the first Harry Potter movie, and his two walk-up songs are “Enter the Thunder” and “Rocket-Launch Rumble.” The current site is a loud banana-yellow/green comic-newspaper about the Banana Goose war. It preserves his old chat work, but it does not feel like the site he asked for now.

The redesign keeps Jay's real chat creations and turns the main experience into a clean future-league home page. The banana goose remains the hero image; “Enter the Thunder” remains the main song; his chat memories and the new poem/story/comic stay integrated rather than being replaced by a generic template.

## Goals

- Make the home page feel clean, futuristic, and built around mint/teal with red/orange accents.
- Keep the banana goose as the hero image and founding legend.
- Make “Enter the Thunder” the primary song and player, with “Rocket-Launch Rumble” as the secondary track.
- Add playable sports games for tennis, baseball, and football.
- Add a first-year-wizard wing inspired by the first Harry Potter movie, with an original poem, story, and comic.
- Keep the rat coloring pages and interactive coloring canvas working.
- Keep Jay's chat memories, laws, songs, Banana Goose war, and Niam/Henrick content accessible in a clearly labeled “Classic Jay” archive.
- Keep everything inside `jay-b/` and its `media/` folder.

## Non-goals

- Do not change the class portal, other kids' sites, or the shared hub.
- Do not replace Jay's existing songs or rat drawings with new assets.
- Do not use external fonts, libraries, trackers, or remote images.
- Do not erase the Banana Goose content; it moves into the archive layer.

## Anti-goals

- A generic dark “gamer” page with no trace of Jay's chat history.
- A cluttered page where the old banana theme and the new futuristic theme compete.
- Games that are only decorative, inaccessible by keyboard/touch, or that fail silently.
- Low-contrast mint-on-white or red-on-teal text.

## Constraints

- Work only in `/home/Jester/Repos/github/coderkids-mono-repo/jay-b/`.
- New media, if any, goes under `jay-b/media/`.
- Keep the shared `color.js` / `color.css` paint widget and its `data-art`/`data-key` contract.
- Keep the existing theme persistence key (`jb-theme`) and light/dark support.
- No build step; the site remains static HTML/CSS/JS.
- Follow modern-web-guidance: 4.5:1 text contrast, 3:1 non-text contrast, semantic HTML, visible focus, reduced-motion support, native controls where possible.

## Approaches

### A — “Future Field” rebrand (chosen)

Rebuild the main page around a clean futuristic home page. Keep the banana goose hero image, move the old Banana Goose war and old arcade into a “Classic Jay” archive, and put the new sports games, first-year-wizard wing, main song, rat lab, and chat memories on the main page.

Trade-off: largest rewrite, but the strongest match to the new feedback and the only one that makes the page genuinely clean.

### B — Keep the current site and add new sections

Restyle the palette and add sports/wizard sections on top of the current page.

Trade-off: faster and loses nothing, but the loud comic/newspaper identity fights the clean futuristic request.

### C — Wizard-sports focus

Rebuild around sports, Harry Potter 1, songs, and rat coloring; archive or drop most of the Banana Goose war.

Trade-off: cleanest page, but loses more of Jay's earlier chat work than needed.

## Design

### Visual system

- **Palette:** mint/teal is the main surface and ink family. Red and orange are action/energy accents. Both light and dark themes are supported; light is a pale mint-white page with deep teal text, dark is a deep teal-black page with mint text. Red/orange accents remain readable in both.
- **Type:** clean system sans for body and headings; monospace for small HUD labels, stats, and game readouts. No external font requests.
- **Surfaces:** thin teal borders, soft mint-tinted panels, subtle grid lines and corner brackets; no heavy drop shadows, no all-caps body copy, no gradient text.
- **Motion:** subtle hero scan/floating accents and game animation only; all motion respects `prefers-reduced-motion`.
- **Header:** sticky top bar with brand “JAY B. // FUTURE FIELD”, section links, music toggle, and theme toggle. On small screens the nav scrolls horizontally instead of collapsing into an inaccessible menu.
- **Hero:** two-column desktop, stacked mobile. Left: “JAY B.” / “FUTURE FIELD”, kicker naming the banana goose founding legend, short intro, CTAs (“Enter the sports arcade”, “Play Enter the Thunder”), and compact stats. Right: existing `media/img/story1.png` banana goose inside a futuristic framed panel with caption “Founding legend // Banana Goose 001”.

### Page sections (main page order)

1. **Hero** — banana goose hero image, name, future-field intro, primary CTAs.
2. **Future Sports** — three playable canvas games:
   - **Thunder Tennis** — move/aim with pointer, touch buttons, or arrow keys; swing with Space/tap; time the swing to return the ball and score.
   - **Rocket Baseball** — swing timing game; press Space/tap when the pitch enters the strike zone; track hits/home runs.
   - **Gridiron Blitz** — field-goal kick timing/power challenge; stop the moving meter in the target zone; track points.
   All three have Start/Restart, visible instructions, keyboard and touch controls, live status text, and a canvas `aria-label`.
3. **First-Year Wizard** — first-Harry-Potter-movie-inspired wing:
   - “Platform 9¾” intro and **Quidditch Catch** canvas mini-game: move left/right to catch the Golden Snitch while avoiding Bludgers; touch buttons and keyboard controls.
   - **Poem:** original short poem “Thunder at Platform 9¾.”
   - **Story:** original short story “Jay B. and the Thunderstone,” about a first-year student using sports, nerve, and a golden snitch to save the future field.
   - **Comic:** original 6-panel vector comic “The First-Year Final” (inline SVG; no copyrighted images).
   - Clearly labeled as original content inspired by Jay's favorite movie; no copied movie art or dialogue.
4. **Walk-Up Songs** — “Enter the Thunder” is the primary card with the audio player (`media/music.mp3`), play/pause control, and full lyrics. “Rocket-Launch Rumble” is the secondary card, collapsible, with full lyrics.
5. **Rat Lab** — the five existing rat coloring pages in a compact grid with lightbox, print, and download actions, plus the existing interactive `.paint` canvas using `col-rat1.png`.
6. **Classic Jay** — clearly labeled archive:
   - Banana Goose war gallery (10 existing story images + short captions).
   - Jay's Laws and Chat Memories (penguins, homework, AI debate, quotes).
   - Niam & Henrick soccer card (existing text/interaction).
   - Classic Arcade: existing Goose vs Gator and Monopoly Money games in a collapsible area, preserving their working behavior.
7. **Footer** — credit line and back-to-top.

### Content decisions

- The chat has no poem, story, or comic. The poem, story, and comic are new original works written for this redesign using Jay's stated interests: sports, future-tech, thunder/rockets, and the first-year-wizard theme.
- “Enter the Thunder” is promoted from bonus track to main song. The existing `media/music.mp3` remains the audio source; the primary button is labeled for “Enter the Thunder.”
- All existing rat images, song lyrics, chat memories, and Banana Goose images are reused in place.
- The old “Banana Goose Empire” headline is replaced by “JAY B. // FUTURE FIELD”; the banana goose stays as the hero image and founding legend.

### Files and structure

- Rewrite `jay-b/index.html`, `jay-b/style.css`, and `jay-b/script.js` for the new structure and games.
- Keep `jay-b/color.js`, `jay-b/color.css`, and all existing `media/` files.
- Any new illustration assets (if inline SVG is not used) go under `jay-b/media/art/`.
- No changes outside `jay-b/` and the design doc.

### Accessibility and testing

- Verify keyboard navigation, focus visibility, skip link, theme toggle, and music toggle.
- Verify games can be started, played, restarted, and announce status; no console errors.
- Verify light/dark contrast for text and controls; no color-only game state.
- Verify layout at desktop and mobile widths; no horizontal overflow.
- Verify coloring canvas still loads `col-rat1.png`, draws, saves, and prints.
- Run a Playwright smoke test over all sections and games; inspect screenshots for visual glitches.

## Open questions / builder calls

- None blocking. Exact wording of the new poem/story/comic and the final title treatment are builder calls within the design above.
