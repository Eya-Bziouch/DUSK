# Dusk

A personal, local-only study app for one Windows user. Core loop: pick a subject and topic, start the
timer, stop, write a note. No accounts, server, telemetry or AI features.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app with hot reload for `src/`. Restart it after changing `electron/` |
| `npm run typecheck`, `npm run lint`, `npm test` | Checks. All three must pass before a commit |
| `npm run pack` | Builds `release/win-unpacked/Dusk.exe` |
| `npm run installer` | Also builds `release/Dusk-Setup-<version>.exe`. Fails if the project path is too long (about 165 characters): map it to a drive with `subst` first |
| `node scripts/make-icon.mjs` | Redraws `build/icon.ico` |
| `release\win-unpacked\Dusk.exe --self-test=C:\path\out.json` | Checks SQLite, Spotify and YouTube in the packaged app. Add `--self-test-controls` to also toggle Spotify playback (audible) |

## Structure

- `shared/`: types, the API contract (`api.ts`) and time calculations used by both sides. The app name is in `app.ts`.
- `electron/`: main process. `db/store.ts` holds every query, `db/migrations.ts` the schema, `timer.ts` the
  running session, sleep detection and recovery.
- `shared/timer.ts`: what the timer shows and when it reaches zero, for stopwatch, Pomodoro and countdown.
- `electron/native/MediaHelper.cs`: reads and controls the Spotify desktop app. Built with the C# 5 compiler that
  ships with Windows, so no Visual Studio is needed. `electron/spotify.ts` keeps it running and restarts it.
- `shared/links.ts`: reads YouTube and Spotify links. `electron/lookup.ts` asks those sites for a public title.
- `electron/export.ts`: plans and writes the Markdown export. `shared/markdown.ts` converts one note.
- `shared/note.ts`: the note template and the "still unclear" rules, which depend on the heading text `UNCLEAR_HEADING`.
- `electron/tray.ts`: tray icon, tooltip and menu. `electron/backup.ts`: backup and restore. A confirmed backup waits as
  `dusk-restore.db` and replaces the data at the next start, before the database opens.
- `src/`: React interface. `state/app.ts` is the main store. Colours are CSS variables in `styles.css`.
  `editor/` is the TipTap editor, shared by the note step after Stop and the Notes page.
- `src/home/`: the Study page around the timer: calendar, chosen day, tasks panel, scratchpad. `src/tasks/`: shared task parts.
  `pages/Tasks.tsx` is the board. `editor/useAutosave.ts` saves notes and the scratchpad.
- `shared/stats.ts`: every statistic (totals, comparisons, streaks), as pure functions over `getStudyTime()`.
  `src/analytics/` draws them, with Recharts for the bar charts. `pages/Analytics.tsx` loads on first use.
- `lib/pages.ts` lists the pages and their shortcuts, `lib/useShortcuts.ts` handles the keys, `components/SearchDialog.tsx`
  searches everything. `src/settings/` holds the parts of the Settings page.
- `src/sound/`: bottom sound bar, its three tabs, floating windows, and its own store (`store.ts`).
- `src/companion/`: the penguin. `brain.ts` decides what it does and when (pure, tested), `Penguin.tsx` is the drawing in named parts,
  `poses.ts` the resting poses and movements, `animator.ts` plays them, `controller.ts` joins them and sleeps between events.
  `pages/PenguinPreview.tsx` shows it alone (Ctrl+Shift+P, only with `npm run dev`).
- `src/scene/`: the place under the timer. `rules.ts` turns the session into mood, candle, flowers and sky (pure, tested), `Scene.tsx` connects it.
  It gets simple values, so it is not drawn again on every tick. `NightDesk`, `Igloo`, `FlowerGarden` and `CandleRoom` are the four drawings,
  listed in `scenes.ts`. They share `parts.tsx` (window, candle, flowers, mug, rain) and the 760 by 320 stage in `stage.ts`.
- `src/decor/`: stickers and `SubjectMark` (`Sticker.tsx`), small drawings for headers, empty pages, corners and dividers (`drawings.tsx`),
  and the penguin asleep. `src/analytics/Garden.tsx` draws the month from `gardenOf` in `shared/stats.ts`.
- `pages/FocusView.tsx`: only the digits, the penguin and Stop. `focusView` in `state/app.ts` ends with the session or on a page change.
- `public/ambient-worklet.js`: generates rain, brown noise, waves and wind live, without loops. `tests/ambient.test.ts` measures it.
- `tests/`: Vitest.

## Conventions

- The main process owns the timer and the data. The interface calls `window.dusk.*` and never keeps its own count.
- To add an API call: add it to `Api` and `API_METHODS` in `shared/api.ts`, then to `api` in `electron/main.ts`.
- Durations always come from timestamps (`segments`), never from counting ticks.
- A focus or countdown ends at its exact timestamp, even when noticed late. A break pauses the session, so it is never
  counted, and the next focus waits for the user.
- Days are `YYYY-MM-DD` strings in local time. Use the helpers in `shared/time.ts`, not date arithmetic in ms.
- Never edit a shipped migration. Append a new one. The app copies the database before upgrading it.
- Any change to a note's text, tags, topic or subject name must call `reindex`, or search goes stale.
- Note images live in the `images` table and are served at `dusk://image/<hash>`. Remote images are dropped on paste.
- Deleting sets `deleted_at`, so undo works. Always ask first.
- Fonts: `font-display` (Grandstander) for titles, buttons, labels and tabs, the default (Fredoka) for all other text.
  Fredoka has no fixed-width digits, so a running time must use `components/Digits.tsx`.
- Text direction is only set on screen (`unicode-bidi`, the `Direction` extension), never saved in a note.
- Gold (`primary`) is only for the timer digits, the main button and today's date. `selected` is a fill, never text.
  In the light theme, don't put `success` text on `raised`.
- The theme is `nativeTheme.themeSource`, set from the settings. The CSS only uses `prefers-color-scheme`.
- Closing the window during a session hides it. Only `quit` in `electron/main.ts` leaves with a session open.
- The video player must stay visible and at least 200 by 200 pixels (YouTube's rules), so minimising shrinks it.
- Don't remount `PlayerWindows` on page change: moving the iframe reloads the video.
- Statistics compare with the previous period up to the same moment. A streak stays alive until today is over.
- `SUBJECT_COLORS` was checked for contrast and colour blindness, order included. Check it again after any change.
- Every chart has a table view and a tooltip. Bars use subject colours, text never does.
- The preload script must stay a single file, because it is sandboxed.
- The penguin only listens to the timer. It never looks angry or sad: half-closed eyelids read as angry, so they are only passed through quickly.
- Movements leave out their first and last frame, so they always return to the resting pose. Animate only `transform` and `opacity`, outside React.
  All of it stops while the window is hidden. At most 40 particles.
- Endless movements go through `companion/loop.ts`: one shared beat of 20 changes a second. CSS loops at full rate cost twice the power.
- `companionLevel` `off` and reduced motion both mean `still`: poses without loops. With `off` there is no penguin and the note opens right after Stop.
  Read reduced motion with `lib/useReducedMotion.ts`, which follows Windows live.
- Never put a dialog inside a `<form>`: Chromium stops the submit event of a nested form, so its button does nothing.
- In Focus view, never focus Stop: the space bar must pause, not stop.
- Stop leads to `finished` in `state/app.ts`: the penguin holds the notebook until the note is opened or "Not now" is chosen.
- An effect must not return what `scrollTo` returns: it is a promise, and React would call it as a cleanup function.
- Cancel an endless animation through its own reference: `getAnimations()` is empty for an element that has left the page, and the leftover
  animation keeps the whole page in memory. After changing animations, switch pages a few times and check that the number of DOM nodes stays level.
- To measure CPU use, start the packaged app with `--disable-features=CalculateNativeWinOcclusion`, or a covered window reads as almost 0.
- Use `SubjectMark` before a subject's name, never `Dot` alone. Only the calendar and chart legends keep plain dots. Stickers are in the
  `subjectStickers` setting, by subject id, so the `subjects` table is unchanged.
- At most one decoration per card, none in the note editor or scratchpad, `aria-hidden` and `pointer-events-none`. No rose beside a task or form.
- In the garden a day off is grass, never a dead flower, and nothing there comments on it.
- In every scene the tall candle shows the time, the pot shows the flowers and the window shows the hour. Other candles are only company.
  A scene must stay below the buttons above it, and moving things stay away from the penguin's face.
- Settings draws all four scenes at once, so an SVG `id` in a scene must come from `useId`.
- Drawing colours are in `Penguin.tsx` and are never used for text.
- Write everything from scratch. Never copy code, text or branding from UniTracker.

## Data

The database is `%APPDATA%\dusk-study\dusk.db`. Development uses `dusk-study-dev`.
Set `DUSK_DATA_DIR` to use another folder, for example in tests.

## Phases

1. Core loop (done)
2. Notes: tree, search, tags, "Still unclear", Markdown export (done)
3. Sound panel: Spotify with floating pop-out, ambient sounds, YouTube (done)
4. Pomodoro (one run is one session, breaks not counted), countdown, tasks, calendar (weeks start on Monday), scratchpad (done)
5. Analytics and habits (done)
6. Tray, notifications, shortcuts, search, backup and restore, light theme, installer, README (done)

### Cozy update

Decoration only: it never changes existing tables, saved data or how the timer, notes, sounds and statistics work.

1. Fonts, timer digits, "Timer font" setting, right-to-left notes (done)
2. Penguin preview page (done)
3. Night Desk scene connected to the timer (done)
4. Companion settings, reduced motion, Focus view, performance check (done)
5. Garden, stickers, empty states (done)
6. Three other scenes, chosen in Settings (done)
