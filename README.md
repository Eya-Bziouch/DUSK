# Dusk

A study timer and notebook for Windows. Pick a subject and topic, start the timer, stop, write a note.
Everything stays on your computer: there is no account, server or tracking.

## Install

Run `Dusk-Setup-1.6.1.exe`. It installs for your Windows user only and adds Dusk to the Start menu and desktop.

The installer is not signed, so Windows SmartScreen may show "Windows protected your PC".
Choose **More info**, then **Run anyway**.

Uninstalling keeps your data. Installing a newer version over the old one keeps it too.

To share Dusk, send only the installer. It holds none of your data: everyone starts with an empty Dusk of their own.
It needs 64-bit Windows 10 or 11. Never send your `dusk.db` or a backup, because they contain all your notes.

## What it does

- **Study:** stopwatch, Pomodoro or countdown, a calendar, today's tasks and a scratchpad.
- **Tasks:** a board with due dates and priorities. Start a session from a task.
- **Notes:** one note per session, by subject and topic, with search, tags, a "Still unclear" list and Markdown export.
- **Analytics:** time per day, subject and hour, streaks, weekly goals and a year overview.
- **Habits:** tick daily habits and keep a streak.
- **Sound:** control the Spotify app, mix rain, brown noise, waves and wind, or play YouTube videos.

Only YouTube, Spotify and looking up the titles of their links need the internet.

Closing the window during a session keeps Dusk next to the clock, where a right-click offers Pause and Stop.

## Shortcuts

| Keys | Action |
|---|---|
| `Space` | Pause or resume |
| `Ctrl+Enter` | Stop. Press it again to write the note |
| `Ctrl+K` | Search everything |
| `Ctrl+1` to `Ctrl+5` | Study, Tasks, Notes, Analytics, Habits |
| `Ctrl+,` | Settings |

## Your data

Everything is in one file, `%APPDATA%\dusk-study\dusk.db`.

- **Back up:** Settings, Backup, Save backup. Keep the file on another disk or in your own cloud folder.
- **Restore:** Settings, Backup, Choose file. Dusk checks the file, asks, and restarts. The replaced data stays in the
  data folder as `dusk-before-restore-<date>.db`.
- **If Dusk cannot open its data:** close it, rename `dusk.db`, delete `dusk.db-wal` and `dusk.db-shm` if they exist,
  then copy a backup there as `dusk.db`.

## Build it yourself

You need Windows and [Node.js](https://nodejs.org) 24 or newer. Visual Studio is not needed.

```powershell
npm install
npm run dev         # run with hot reload, using separate data
npm test            # also: npm run typecheck, npm run lint
npm run installer   # writes release\Dusk-Setup-<version>.exe
```

Keep the project in a folder with a short path, such as `C:\dev\dusk`. The installer tool fails when paths are longer
than 260 characters.
