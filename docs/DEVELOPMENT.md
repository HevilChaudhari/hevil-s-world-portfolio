# Development guide

Everything needed to change the village, its content and its art. For setup and an overview, see the [README](../README.md).

## Contents

- [Commands](#commands)
- [Controls](#controls)
- [Routes](#routes)
- [Editing the village](#editing-the-village)
- [Editing content](#editing-content)
- [Adding and editing projects](#adding-and-editing-projects)
- [Test cases, vlogs, resume, experience and About](#test-cases-vlogs-resume-experience-and-about)
- [Adding a page](#adding-a-page)
- [Replacing placeholder art](#replacing-placeholder-art)
- [Deploying to GitHub Pages](#deploying-to-github-pages)
- [GitHub Pages base path](#github-pages-base-path)

## Commands

| Command | Purpose |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Dev server with hot reload (http://localhost:5173) |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build (http://localhost:4173) |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | ESLint |
| `npm run test` | Unit tests (Vitest), once |
| `npm run test:watch` | Unit tests, re-running on change |
| `npm run check` | Type-check, lint, unit tests and build in one go |
| `npm run map:generate` | Regenerate `public/assets/maps/village.json` from `scripts/generateVillageMap.ts` (**overwrites Tiled edits**) |

Dev-only helpers:

- `http://localhost:5173/?debug` draws physics bodies and collision boxes.
- `window.__HEVIL_GAME__` exposes the running Phaser game in the browser console (dev server only, stripped from production builds).
- `window.__HEVIL_EXPORT_TILESET__()` downloads the generated tileset as `village-tiles.png`, so the map can be opened in Tiled (dev server only).
- `#/projects/example-project` shows a fully filled, fictional project page, and "Dev only" checklists list missing project fields. Neither appears in production builds.
- Add `?example` to the Projects, Test Cases, Vlogs, Resume, Experience or About page (e.g. `#/resume?example`) to preview it filled with lorem ipsum demo content from `src/data/examples/` (the words in brackets say what belongs in each field; the Projects demo has four projects whose detail pages work too). A "Dev only" bar on each page toggles it. Production builds ignore the parameter and never include the fixtures.

## Controls

| Key | Action |
|---|---|
| W A S D / arrow keys | Walk (diagonals too) |
| E / Space | Talk to a villager, read a sign, enter a building you're facing (the on-screen prompt can also be clicked or tapped) |
| Mouse drag | Move the camera (follow pauses; **Focus on player** glides back and resumes it) |
| Mouse wheel | Zoom in/out in whole steps (about the pointer while exploring, about the player while following) |
| Esc | Open Where to? (show the way or travel to any building); Esc again closes it |
| In dialogue | E / Enter / Space: skip typing, then select · ↑↓ or W/S: move · 1-9: pick a choice · Esc: close |

**Touch screens** (phones, tablets, or any device once the screen is touched) get on-screen controls instead of the keyboard legend: a direction pad (slide a finger around it; diagonals work) and **Use** to talk, read or enter (enabled when something is in range; the prompt above it can be tapped too). In dialogue, tap the text to skip typing and tap a choice. One finger dragged on the village moves the camera and two fingers pinch-zoom; the controls float over the bottom of the screen. Keyboards keep working alongside touch.

**Opening and camera:** the first time the village is shown per page load, it starts dark with a lit circle around the player ("click/tap to enter", or Enter/Space). Entering grows the circle past the screen edges while the camera zooms out (instant under reduced motion); coming back from a page skips it. The village is full-screen (the site header is hidden there; the in-game **Where to?** button and Esc open the travel panel). Zoom levels per screen size are in `src/game/camera/cameraZoom.ts`; the state machine (intro, revealing, gameplay, panned, focusing) is `src/game/camera/CameraDirector.ts`.

## Routes

| Route | Page | Building |
|---|---|---|
| `#/` | The village (game) | |
| `#/projects` | Projects | Projects Workshop |
| `#/projects/<slug>` | Project detail | Projects Workshop |
| `#/architecture` | Architecture & Technical Work | Developer's Forge |
| `#/test-cases` | Test Cases | Testing Laboratory |
| `#/vlogs` | Vlogs | Vlog House |
| `#/notes` | Technical Notes | Knowledge Library |
| `#/about` | About Me | My Home |
| `#/resume` | Resume | Resume & Contact Castle |
| `#/experience` | Experience | Resume & Contact Castle |

"Back to Village" returns the player to the door or villager they used, or to the page's building when they arrived another way.

## Editing the village

The village is a top-down **Tiled map**: `public/assets/maps/village.json` (72 x 58 tiles of 16 px). The game reads it with `src/game/maps/topdown/villageMap.ts`, and `src/game/maps/topdown/villageMap.test.ts` checks it on every `npm run test`.

**Editing in Tiled:** run the dev server, call `__HEVIL_EXPORT_TILESET__()` in the browser console, and save `village-tiles.png` next to `village.json`. Open the JSON in Tiled, edit, and save it as JSON (keep the embedded tileset named `village`). The PNG is only for the editor; the game draws its own tileset unless you register a real one (see *Replacing placeholder art*).

- **Tile layers:** `ground` (grass, soil, paths, water, bridges), `details` (flowers, crops, reeds; no collision) and `obstacles` (forest edge, fences). Tile ids are listed in `src/game/maps/topdown/tileIndex.ts`. Paths, water and forest are autotiles: 16 variants per terrain, chosen by which neighbours are the same terrain (N = 1, E = 2, S = 4, W = 8). Tiles with the `collides` property block the player (water, forest, fences).
- **Object layers** (point objects):
  - `spawn`: where a new visit starts (player's feet).
  - `buildings`: property `building` (a building id); the point is the bottom centre of the door.
  - `npcs`: properties `npc` (a villager id) and `facing` (`down`, `left`, `right`, `up`, `down-left`, `down-right`, `up-left`, `up-right`); the point is the villager's feet.
  - `interactables`: signposts and cottage doors, with properties `kind` (`sign` or `door`), `label` (the prompt) and `dialogue`; the object name is its id.
  - `props`: property `type`: `oak`, `pine`, `apple`, `bush`, `rock`, `stump`, `fountain`, `well`, `bench`, `lamp`, `stall`, `crate`, `barrel`, `hay`, `scarecrow`, `beehive`, `waterwheel`, `cottage`. The point is the bottom centre of the sprite.
- **Collision:** colliding tiles, plus a solid box at the base of every building, prop, villager and signpost (sizes in `src/game/world/footprints.ts`). Everything that stands is drawn in order of its base, so the player walks behind roofs and tree tops and in front of what is above them.
- **Tests** fail if a building or villager is missing or duplicated, a dialogue doesn't exist, the spawn is blocked, or any door, villager or sign can't be reached on foot from the spawn.

`scripts/generateVillageMap.ts` produced the first version of the map (`npm run map:generate`). Re-running it overwrites changes made in Tiled.

Player speed and acceleration are tuned in `src/game/config/playerConfig.ts`. The previous side-scrolling village is preserved in git (tag `legacy-side-scroller`, branch `archive/side-scroller`).

## Editing content

Everything visitors read lives in `src/data/`:

- **`dialogues.ts`**: every conversation. A dialogue is a set of nodes; each choice can `goto` another node, `open-page` a website page, or `close`. Broken `goto` links throw an error in development.
- **`buildings.ts`**: building names, signboard lines (A-Z, space, `'` and `&` only) and the pages each building leads to.
- **`npcs.ts`**: villager names and roles shown in the dialogue window.
- **`pages.ts`**: website pages (path, title, summary, building). Setting `available: false` hides a page from routes and menus; dialogue choices that lead to it then explain it is coming soon.
- **`projects.ts`** and **`testCases.ts`**: see below.

| Location | Villager | Leads to |
|---|---|---|
| My Home | Village Guide (next to it) | About Me |
| Projects Workshop | Workshop Keeper | Projects, Technical Architecture |
| Developer's Forge | | Architecture & Technical Work |
| Testing Laboratory | QA Engineer | Test Cases |
| Knowledge Library | Village Librarian | Technical Notes |
| Vlog House | Video Creator | Vlogs |
| Resume & Contact Castle | | Resume, Experience |

## Adding and editing projects

Projects live in `src/data/projects.ts`. The top of that file has a commented example of every field; the listing, the detail page, its table of contents and the previous/next links update automatically.

- **Leave a field out** and the page shows a clearly marked *To be added* box for it.
- **Set `api`, `links.github` or `links.demo` to `NOT_APPLICABLE`** to hide that section (for example, no API for a game).
- Images go in `public/assets/projects/<slug>/` and are referenced as `assets/projects/<slug>/file.png`. Missing images show a labelled fallback box.
- Videos: set `youtubeId` (played through youtube-nocookie.com and loaded only when the visitor clicks) or a self-hosted `src`.
- Architecture diagrams: `{ kind: 'layers', layers: [...] }` (drawn automatically) or `{ kind: 'image', image: {...} }`.
- Test results come from `src/data/testCases.ts`, linked by `projectSlug`. Only real, observed results belong there.

## Test cases, vlogs, resume, experience and About

Each page reads one data file; every file starts with a commented example of all its fields. As with projects, anything left out shows a *To be added* box, so never fill a field with placeholder claims.

| Page | Data file | Notes |
|---|---|---|
| Test Cases (`#/test-cases`) | `src/data/testCases.ts` | `projectSlug` must match a project. A `pass`/`fail` status needs an `actual` result (development throws otherwise); leave `actual` out for `not-run`. Evidence images go in `public/assets/projects/<slug>/tests/`. Filters are in the URL: `?project=<slug>&status=pass\|fail\|blocked\|not-run`, which is how project pages link here. |
| Vlogs (`#/vlogs`) | `src/data/vlogs.ts` | `youtubeId` (played via youtube-nocookie.com, only after a click) or a self-hosted `src`. Own thumbnails go in `public/assets/vlogs/`; without one a pixel placeholder is drawn. Categories: `development-journey`, `behind-the-scenes`, `project-showcase`, `tutorial`. `?v=<id>` opens a video in the player. |
| Experience (`#/experience`) | `src/data/experience.ts` | Newest role first. Dates are `'YYYY-MM'`; use `PRESENT` for an ongoing role. Project entries with a `projectSlug` link to that project page. The Resume shows a condensed version. |
| Resume (`#/resume`) and About (`#/about`) | `src/data/profile.ts` | Shared profile: summary, skills, education, achievements, contact links (only an email you are happy to publish), introduction, journey, interests, goals and current learning. "Dev only" checklists on both pages list what is still missing. |

**Resume PDF:** put the file at `public/documents/resume.pdf` and set `resumePdf: 'documents/resume.pdf'` in `profile.ts`. The link is resolved with the site base path, so it works on both GitHub Pages URL forms. Until it is set, the page shows a *To be added* box instead of a broken link.

## Adding a page

1. Add its id to `src/data/ids.ts`.
2. Add its entry to `PAGES` in `src/data/pages.ts`.
3. Add its lazy component to `src/app/pageComponents.ts`.

TypeScript flags any step that is missing.

## Replacing placeholder art

All art is currently generated in code (`src/game/assets/placeholders/`). To swap in a real file:

1. Put it in the matching `public/assets/` folder.
2. Register it in `src/game/config/assetKeys.ts` with the same key as the placeholder:
   ```ts
   // single image
   IMAGE_ASSETS: [{ key: TEXTURE_KEYS.tree, path: 'assets/environment/tree.png' }]
   // spritesheet
   SPRITESHEET_ASSETS: [{ key: TEXTURE_KEYS.npcGuide, path: 'assets/characters/npc-guide.png', frameWidth: 16, frameHeight: 24 }]
   ```
3. The placeholder for that key is skipped automatically. If the file fails to load, the placeholder is used and a warning is logged.

Keep the placeholder's size and layout. Sizes of everything standing in the village are in `src/game/world/footprints.ts`; a unit test checks the placeholder painters against them.

| Asset | Key | Size / layout |
|---|---|---|
| Village tileset | `villageTiles` | 256x96: 16 x 6 tiles of 16x16, ids in `src/game/maps/topdown/tileIndex.ts` (row 0 ground and details, rows 1-4 path / water / water frame 2 / forest autotiles, row 5 crops, water plants, fences and the four inner riverbank corners) |
| Player | `player` | **Real art**: `public/assets/characters/player.png`, built from `art/reference/adventurer-8dir-sheet.png` (poses) in the palette of `art/reference/adventurer-sheet.png` (appearance). 48 frames of 20x36 in one row: six per facing in the order down, left, right, up, down-left, down-right, up-left, up-right; each block is idle, idle breathing (upper body 1 px lower), walk 1-4. The character is 33 px tall and every frame's feet end at row 34 (`PLAYER_FEET_ROW`, tested), with a soft shadow below. Each facing uses one shared head in all six frames, so the face never changes while walking |
| Villagers | `npcGuide`, `npcWorkshopKeeper`, `npcQaEngineer`, `npcLibrarian`, `npcVideoCreator` (talk to them) and the ambient `npcFarmer`, `npcTraveller`, `npcGrandma`, `npcPostman`, `npcFisher`, `npcFisherKid`, `npcKidRed`, `npcKidBlue`, `npcKidGreen` | Painted by the paper-doll painter `src/game/assets/placeholders/villager.ts` from a look in `npcs.ts` (build adult/kid, hair, hat, outfit, accessories). Same layout as the player: 48 frames of 22x36, six per facing (idle, breathing, walk 1-4) in `FACINGS` order; ground line at row 35 (`VILLAGER_FEET_ROW`). Frame 0 is the dialogue portrait. Tests check that every frame stands on the same row and that the face never changes within a facing |
| Name tags / speech bubbles | `name-tag-<name>`, `speech-<text>` | Generated from text with the pixel font (A-Z, space and ' & . , ! ? -); ambient villagers' names and lines live in `src/game/world/ambientVillagers.ts` |
| Animals | `animalChicken`, `animalDuck`, `animalDog`, `animalCat`, `animalSheep` | `src/game/assets/placeholders/animals.ts`: side view facing right (flipped for left), frames per `ANIMAL_SHEETS` (walk ×2 plus poses: peck, dip, sit, sleep, graze), standing on the bottom row |
| Effects | `fxSplash`, `fxDust` | 3 frames each (`effects.ts`), anchored bottom-centre |
| Fishing rod | `fishingRod` | 6 frames of 32x48: facing down float ×2 and bite, then facing up; the angler's feet at (12, 24) |
| Portfolio buildings | `bldHome`, `bldWorkshop`, `bldForge`, `bldLab`, `bldLibrary`, `bldVlog`, `bldCastle` | ¾ top-down view, anchored bottom-centre, **door centred on the bottom edge**. Home and Vlog 64x64, Workshop 80x64, Forge 72x64, Lab 80x72, Library 80x80, Castle 176x128 |
| Props | `propOak`, `propPine`, `propApple`, `propBush`, `propRock`, `propStump`, `propWell`, `propBench`, `propLamp`, `propStall`, `propHay`, `propScarecrow`, `propBeehive`, `propCottage` | Anchored bottom-centre; sizes in `PROP_SIZES` |
| Animated props | `propFountain` (3 frames of 48x40), `propWaterwheel` (2 frames of 32x32) | Frames side by side in one row |
| Signpost | `signpost` | 18x22, anchored bottom-centre |
| Obstacles | `crate`, `barrel` | 16x16 and 12x16, anchored bottom-centre |
| Interaction icon | `promptKey` | 11x12 "E" keycap floating above the focused object |

Building name boards are drawn from text with a built-in 5 px pixel font (`src/game/assets/pixelFont.ts`), so they update automatically when a building's `signLines` change.

## Deploying to GitHub Pages

Deployment is automated by `.github/workflows/deploy.yml`, which runs on every push to `main` (or by hand from the Actions tab, "Run workflow").

**One-time setup:** repository **Settings → Pages → Build and deployment → Source: GitHub Actions**.

What the workflow does:

1. Installs dependencies with `npm ci` on Node 24.
2. Runs `npm run check` (type-check, lint, unit tests, build).
3. Verifies the bundle: `index.html` must not load Phaser, and no development example content may be in `dist/`.
4. Uploads `dist/` and publishes it with GitHub's official Pages actions. The run summary links to the live site.

`.github/workflows/ci.yml` runs steps 1–2 on every other branch and on pull requests, so problems show up before merging.

**Where the site appears:**

| Repository name | URL |
|---|---|
| `<user>.github.io` | `https://<user>.github.io/` |
| anything else | `https://<user>.github.io/<repository>/` |
| with a custom domain set in Settings → Pages | that domain |

**Links:** every page has a hash URL such as `…/#/resume`, which works when opened directly, bookmarked or shared. A path without the hash (`…/resume`) is served GitHub's 404 page, which here is a generated `404.html` that forwards to `…/#/resume`; unknown paths end on the site's own Not Found page. The deploy workflow passes the site's base path to that file from `actions/configure-pages` (`PAGES_BASE_PATH`); built by hand without it, the page works the base out from the known routes.

**Deploying by hand** (any static host): run `npm run build` and upload the contents of `dist/`.

**Troubleshooting:**

- *The deploy job fails with a Pages permission or "not found" error:* the Pages source is not set to GitHub Actions yet (see one-time setup).
- *The build job fails:* run `npm run check` locally; it runs the same steps.
- *A file in `public/` is missing on the live site:* check that it is referenced without a leading `/` and through `assetUrl()`/`mediaUrl()`; file names are case-sensitive on GitHub Pages.

## GitHub Pages base path

The build uses a relative base (`./`) together with HashRouter (URLs look like `/#/projects`). The same `dist/` therefore works at both `https://USERNAME.github.io/` and `https://USERNAME.github.io/REPOSITORY/`, and the repository name is never hardcoded.

To force an absolute base, set `VITE_BASE_PATH` (see `.env.example`), for example `VITE_BASE_PATH=/my-repo/`.

Always reference files in `public/` through `assetUrl()` (`src/utils/assetUrl.ts`), never with a hardcoded leading `/`.
