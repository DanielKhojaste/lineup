# Lineup

A tactics board and session planner for coaches of any team sport: draw drills, set out line-ups, animate plays, and keep them all in one library on your computer.

> ⚠️ **Status: Alpha**
>
> Lineup is under active development. Features, the interface and the file format may still change.

![Barça's starting XI against Real Madrid, 19 November 2023, on the Lineup board](screenshots/lineup.png)

## Overview

Lineup is a local-first desktop app for coaches of any team sport. It brings these together:

- **Library**: every drill, line-up, play, session and plan you've saved, organized by sport and in folders
- **Board**: players, equipment, arrows, zones and text on the field or court, with notes for the drill and step-by-step animation
- **Sessions**: build a training session from your drills, with breaks and timings, then preview it, print it or export it
- **Plans**: a block of training week by week, each week with its topics and sessions, not tied to dates so you can reuse it
- **Calendar**: practices, matches and events on their dates, with a plan laid out on your training days and notes on how each session went
- **Sharing**: send a drill, a session or a whole plan to another coach as one file, or a play as a GIF or a video
- **Present / whiteboard** _(coming)_: show a drill or play full screen and draw over it live

Everything is stored as files on your computer, and the app works without an account. An optional premium subscription with an account and sync across computers is planned. Windows comes first, then macOS and Linux, then tablets.

## Download

Installers for Windows, macOS and Linux are on the [Releases](../../releases) page. The macOS builds aren't signed yet: open the app with right-click › **Open** the first time.

## Features

How to use everything below: the **[user guide](docs/user-guide.md)**.

### Any team sport

![The library with boards for ten sports, filtered by sport](screenshots/library.png)

- Soccer, futsal, basketball, volleyball, handball, ice hockey, field hockey, baseball, American football and rugby, each drawn to scale with its own markings
- A full or half field for every sport, picked in the **New board** window (baseball's half is the infield); set a default sport so new boards start on it
- Change a board's sport or field in its settings, or turn a half field on its side with the goal on the right
- Yard numbers on American football fields, reading from the nearer sideline
- The ball and goals match the sport, and players and equipment can be drawn smaller or bigger

### Line-ups and players

- Home, away and neutral players with shirt numbers, positions and names
- Team kits in one color or in stripes (like Barcelona's blue and garnet), and any player can have their own kit; Lineup warns when two teams' kits look alike
- The sidebar groups players by team: fold a team away, or click its name to select the whole team
- Goalkeepers, cones, a ball, goals, mannequins and poles; goals and mannequins turn to any angle

### Drawing

![A rondo drill with a zone, cones, passes and notes](screenshots/drill.png)

- Run, pass and dribble arrows, lines, zones, freehand pen and highlighter, and text
- Bend arrows, resize zones, snap angles with Shift, and attach arrows to players
- Drill notes: part of the session, type, category, age group, duration, players, area, equipment, description, coaching points and tags
- **Board only** (Ctrl+B) hides the tools and panels so the board fills the window; the edge tabs bring each one back when you need it

### Animation

![A third-man run playing out step by step](screenshots/animation.gif)

- Build a play in steps: each step moves some markers on from where the last one left them
- Drag markers to move them, or use the **Route** tool to click the points a player runs through; Lineup draws a smooth curve through them
- See each run as a dotted path with a faded marker where it started, and reshape it by dragging its waypoints
- Play, pause and step through (Space, `,` and `.`), set how long each step takes, and play at half or double speed
- Export a play as a **GIF** or an **MP4** video (size, speed and loop), or every step as a PNG

![Editing a step: dotted runs, waypoints and the step bar](screenshots/animation.png)

### Sessions

![A session: a warm-up rondo, an activity, water breaks, a scrimmage and a cool-down, with the time adding up](screenshots/session.png)

- Build a training session for one sport from the drills in your library, plus water breaks and other blocks like a game or a team talk
- Give each block its minutes; Lineup numbers the parts (Warm-up 1, Activity 1, Water break 1) and adds up the time against what you planned
- Reorder blocks by dragging or with the arrows, and set each block's part of the session: warm-up, activity, small-sided game, scrimmage, formation, cool-down, or your own
- Details so another coach can run it: age group or team, time, description, topic tags, players, equipment and area
- **Preview** a session block by block, with each drill large and its plays moving by themselves
- Print it or export it as a PDF or an image: a one-page **summary**, or **session details** with a page per drill; both have an ink saver for printing at home

### Plans

![A plan: three weeks, each with its topics and sessions](screenshots/plan.png)

- A block of training, like a season, **week by week**: each week has its sessions in order, its topics ("Pressing", "Wide play") and notes
- Add sessions from the panel on the right, make a new one for the week, or drag sessions between weeks
- No dates, so a plan can be reused or duplicated for next season; **Add to calendar** puts each week's sessions on your training days

### Calendar

![The calendar's month: practices, matches and events, with the next practice and the month's topics beside it](screenshots/calendar.png)

- A month or week view with **practices**, **matches** (home or away) and **events**, each with a time, a team and a location
- Repeat an item every week until a date; removing one asks whether it's just that one, the ones after it, or the whole series
- A session counts as run once its day has passed (or mark it as canceled), with notes on how it went
- Beside it: the month in numbers, the next item with its drills, and the topics covered that month
- Filter by team, and give practices, matches, events or any single item its own color

### Library and files

- Every board, session and plan saves automatically to `Documents\Lineup`, as `.lineup`, `.lineup-session` and `.lineup-plan` files
- Browse by sport or folder, filter by sport, search across titles, tags and notes, sort, duplicate and delete
- Give folders a color; **Created** and **Imported** keep what you made apart from what came from files
- Import with the **Import** button or by dropping files on the library; a board you already have isn't added twice, and a changed one asks which to keep
- Sharing a session or plan puts every drill it uses inside the file, so the other coach gets them all
- Undo and redo for every change, copy and paste between boards, and right-click anything for its actions
- Save your teams once and pick them anywhere a team is asked for

### Look and feel

- Dark and light themes: eight presets, or your own primary and secondary colors
- Save your own themes and share them as `.lineup-theme` files; drop one on the app to add it
- **Interface size** from 90% to 150% (Ctrl+= and Ctrl+-)
- Keyboard shortcuts for everything (listed in Settings)

### Example boards

The [`examples`](examples) folder has boards and sessions you can import from the library's **Import** button:

- [`barca-real-madrid-2023.lineup`](examples/barca-real-madrid-2023.lineup): Barça 5–0 Real Madrid, Liga F, 19 November 2023, with both starting XIs
- [`rondo-4v2.lineup`](examples/rondo-4v2.lineup): a rondo with a transition gate
- [`third-man-run.lineup`](examples/third-man-run.lineup): an animated third-man run down the right
- [`playing-through-the-thirds.lineup-session`](examples/playing-through-the-thirds.lineup-session): a 75-minute U14 session with the rondo and the third-man run inside
- [`basketball-fast-break-basics.lineup-session`](examples/basketball-fast-break-basics.lineup-session): a basketball session ([three-man weave](examples/basketball-three-man-weave.lineup), then a [2-on-1 fast break](examples/basketball-2-on-1-fast-break.lineup)), with its drills inside
- [`volleyball-serve-receive.lineup-session`](examples/volleyball-serve-receive.lineup-session): a volleyball session ([pepper in pairs](examples/volleyball-pepper-in-pairs.lineup), then [serve receive to the setter](examples/volleyball-serve-receive.lineup)), with its drills inside
- [`soccer-overlapping-full-back.lineup`](examples/soccer-overlapping-full-back.lineup): soccer: the right-back overlaps the winger and crosses for the striker (animated)
- [`soccer-build-up-split-center-backs.lineup`](examples/soccer-build-up-split-center-backs.lineup): soccer: playing out from a goal kick with the center-backs split (animated)
- [`futsal-pass-and-follow.lineup`](examples/futsal-pass-and-follow.lineup): futsal: pass and follow in a 3-1 rotation (animated)
- [`basketball-pick-and-roll.lineup`](examples/basketball-pick-and-roll.lineup): basketball: pick and roll, the screener rolling to the basket (animated)
- [`handball-crossing-in-the-back-court.lineup`](examples/handball-crossing-in-the-back-court.lineup): handball: center back and left back cross, then a 9 m shot (animated)
- [`icehockey-breakout-up-the-boards.lineup`](examples/icehockey-breakout-up-the-boards.lineup): ice hockey: a breakout up the boards to the swinging center (animated)
- [`fieldhockey-give-and-go.lineup`](examples/fieldhockey-give-and-go.lineup): field hockey: a give-and-go into the circle (animated)
- [`baseball-ground-ball-to-short.lineup`](examples/baseball-ground-ball-to-short.lineup): baseball: ground ball to short, throw to first against the runner (animated)
- [`americanfootball-slant-flat.lineup`](examples/americanfootball-slant-flat.lineup): American football: the slant-flat combination against a cornerback (animated)
- [`rugby-2v1-draw-and-pass.lineup`](examples/rugby-2v1-draw-and-pass.lineup): rugby: 2 v 1, draw the defender and pass (animated)

## Roadmap

| Version | Milestone | Status |
| --- | --- | --- |
| v0.3.0 | Board foundations: select, edit, delete, undo/redo, new editor layout, themes | ✅ |
| v0.4.0 | Drawing tools: arrows, lines, zones, pen, text, equipment | ✅ |
| v0.5.0 | Drills: library, saving and loading, notes, PNG export | ✅ |
| v0.6.0 | Animation: steps, routes and playback; striped kits | ✅ |
| v0.7.0 | Any team sport: soccer, futsal, basketball, volleyball, handball, hockey; right-click menus | ✅ |
| v0.8.0 | Sessions: drills and breaks with timings, board types, a session sheet you can print | ✅ |
| v0.9.0 | Plans and calendar: plans week by week, practices, matches and events on dates, session preview, teams | ✅ |
| v0.10.0 | Sharing: drills, sessions and plans as one file; GIF and video export of plays; baseball, American football and rugby | Testing |
| v0.11.0 | Accounts, sync and the premium subscription | |
| v0.12.0 | Present mode, animation round two, highlights | |
| v0.13.0 | Content and hardening: formation presets, more teams, more sports and examples | |
| v1.0.0 | Stable desktop release (Windows, macOS, Linux) | |

## Tech stack

- [Tauri 2](https://tauri.app) (Rust) for the desktop app and file access
- React 19 and TypeScript, built with Vite
- Vitest for tests

## Development

### Prerequisites

- [Node.js](https://nodejs.org) 20.19 or later
- [Rust](https://www.rust-lang.org/tools/install) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your platform

### Run locally

```bash
npm install
npm run tauri dev
```

`npm run dev` runs the app in a normal browser instead, with the library kept in the browser's storage. That's handy for working on the interface, but files and dialogs need the desktop app.

### Tests

```bash
npm test
```

`npm run test:layout` checks the layout in a browser with Playwright.

### Customizing

[`docs/customizing.md`](docs/customizing.md) says where to tune marker sizes, the selection box, themes, text limits, sports and shortcuts.

### Version

The version number lives in [`VERSION`](VERSION). To release, change it there and run `npm run version:sync`, which copies it into `package.json`, `package-lock.json`, `tauri.conf.json` and `Cargo.toml`.

## Credits

The sport icons come from Phosphor (MIT), MingCute and Material Design Icons (Apache 2.0) and Solar by 480 Design (CC BY 4.0); field hockey is Lineup's own. Details and license texts: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## License

Copyright (C) 2025-2026 Aref "Daniel" Khojaste

Lineup is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. See [LICENSE](LICENSE) for the full text.

Lineup is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.

Releases up to and including v0.2.3 were published under the MIT License, and copies of those releases remain available under its terms.
