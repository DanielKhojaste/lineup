# Changelog

All notable changes to this project will be documented in this file.

This project adheres to semantic versioning (0.x during early development).

---

## [Unreleased]

### Added

- **Sport icons** (filled, one color): in the library's list of sports, every team list (the Team box, Show all teams, a new team's sport), the calendar's **Team** and **Sport** filters (now lists with icons), the session's sport button, and on calendar items when there's more than one sport. Credits and licenses in `THIRD-PARTY-NOTICES.md`; field hockey is drawn for Lineup
- The library's **Sports** list folds away with the arrow by its heading (remembered)
- **Calendar, redesigned:**
  - The month: every week the same height, filling the window; a full day shows what fits and **+N more**, which lists the whole day. What fits is measured, so it's right at any window or interface size, with sessions shown or not
  - Items are **solid**, in their color, with white or near-black text, whichever reads better. A color the text wouldn't read well on (a medium blue, some themes' own color) is filled a little lighter or darker, so every item's text has at least 7:1 contrast in every theme; bubbles and boxes inside an item go the other way from the text
  - Events are a lighter blue; a match's flag is filled. A color is only ever made lighter or darker (its hue and strength stay), and past matches and events aren't faded any more, so they stay as bright as the rest; a canceled item is crossed out
  - With more than one sport on the calendar, a practice's sport icon sits right next to its shape
  - A shape for each kind instead of the label: a filled cone for a practice, a flag for a match, a dot for an event
  - A **Sessions** switch in the header: in the month, a practice shows its session's name (or its drills and length) and its first topic; in the week, the first drill zoomed in on what's on it and the first three drills with their minutes (no warm-ups or cool-downs)
  - The item's window: clicking the attached session previews it; **Canceled** replaces the status (a practice that isn't canceled counts as done once its day has passed)

- American football: yard numbers (10 to 50 and back, with the arrows), from right-click › Yard numbers; they read from the nearer sideline however the field is shown
- Half fields on their side: right-click the board › Field › "Half field, on its side" shows the half with its goal (or net) on the right and the sidelines top and bottom. Not for baseball, whose half field is the infield
- Importing a board with the same name and sport as one you have: the very same board is skipped, and a different one asks first, with pictures of both: **Keep current**, **Replace** (sessions using yours follow the imported one), or **Keep both**. "Apply to all" sets every one at once; closing the window cancels the import
- Ten more example boards in `examples/`, all animated, with notes and coaching points: one each for futsal, handball, ice hockey, field hockey, baseball, American football and rugby, two for soccer (an overlapping full-back, playing out with split center-backs) and a pick and roll for basketball (made by `scripts/make-more-examples.ts`)
- **Board only** (the four-corners button in the board's top bar, or Ctrl+B): the tools, the side panel and the top bar hide so the board takes the whole window. Arrows on the left, right and top edges show one of them at a time over the board (Esc hides it); the corner button or Ctrl+B brings them all back. Boards still open with everything shown
- Account: with "Confirm email" on, a new account is confirmed with a code from the email (typed in Settings › Account, with **Send a new code**); signing in before confirming sends a fresh code and asks for it
- **Promo codes** (Settings › Account › Promo code): a free code turns Lineup Cloud on straight away (for some months or for good), a discount code is saved for when you subscribe; plain messages for wrong, expired, used-up and already-used codes. The account shows "Free with a promo code" and until when
- **American football** (120 yd field: end zones, a line every 5 yards, hash marks, goalposts, a football with laces) and **Rugby** (union and sevens: in-goal areas, try lines, 22 m, 10 m, 5 m and 15 m lines, the H posts, a rugby ball), each full or half, with their own topics
- **Export a play as a GIF or an MP4 video** (a play's Export menu): size (small, medium, large), speed (0.5×, 1×, 2×) and, for GIFs, play on a loop. It holds a moment on the start and the end. MP4 is offered where the computer can make one (Windows and macOS); GIFs work everywhere. The `.lineup` file stays the editable one
- **Share a plan as one file** (a plan's ⋯ › Export › Plan file): the `.lineup-plan` carries every session the plan uses and every drill in them. Importing it (Import, or drop it on the library) adds the plan, its sessions and drills; ones you already have (the same session or drill) aren't added again
- **Export each step as a PNG** (a play's Export menu): one picture per step, step 1 being the starting position, together in one .zip ("Third-man run - step 1.png"…)
- A warning under Teams when two teams on the board have kits that look alike ("Home and Riverside look alike on the board. Try another kit color."); only teams with players count
- Sync sends up to 50 changes per request, so the first sync of a big library is quick (it falls back to one at a time on a database without the new `push_items`)
- A user guide (`docs/user-guide.md`, linked from the README): the library, boards, animation, sessions, plans, the calendar, exports, settings, Lineup Cloud, updates, where files are, and the main shortcuts
- **Sync with Lineup Cloud** (with a subscription): boards, sessions, plans, calendar items and the library (folders, topics, teams) go to the cloud and to your other computers. Everything is saved here first and works offline; a sync runs after signing in, a few seconds after a change, every few minutes and when you come back to the window, or with **Sync now** (Settings › Account shows when it last synced). If the same board, session or plan was changed on two computers, the change sent first wins and the other is kept next to it as "… (conflict copy)": nothing is lost. Items from the cloud are checked like files before they're saved. Signing out stops syncing; the files on this computer stay
- **Updates inside the app:** a few seconds after opening, Lineup checks GitHub for a newer signed version and offers **Update and restart** or **Later**; nothing downloads until you say so. Desktop builds sign the installers and add `latest.json` to the release. Turns on once the signing keys are set up (`docs/auto-update.md`)
- Tests that open the files saved by earlier versions (boards from v0.6.0 and v0.7.0, a session from v0.8.1, a plan, calendar, library index, session and boards from v0.9.0), so a change can't stop old files opening
- **Account** (Settings › Account) for Lineup Cloud: create an account with an email and password, sign in, sign out (this computer only), and forgot password with a code sent by email. Plain messages for wrong passwords, accounts that already exist, expired codes and no internet. Shows the subscription the server has on file. The cloud code only loads for people who use it; nothing is sent anywhere otherwise
- Account: change your password (asks for the current one) and remove your account (asks for the password; the boards on this computer stay)
- **Baseball**: a full field (home plate at the bottom, foul lines to the poles at 99 m, the fence 122 m out in center field) or the **infield** up close (the diamond, the mound, the infield dirt), a baseball with its seams, and baseball topics (Hitting, Pitching, Base running, Cutoffs and relays…). Its team letters are BS, and basketball's become BK
- **Drag and drop** board and session files (`.lineup`, `.lineup-session`) onto the library to import them, like **Import…** (a dashed outline shows while dragging). Other files are listed as not Lineup files; a file dropped anywhere else no longer opens in the window
- **Folder colors**: a folder's menu has **Rename and color…**, one window for its name and its color (the calendar's colors, or any color). Its icon takes the color in the library's sidebar and in the Attach window; renaming keeps it
- **Drop theme files** (`.lineup-theme`) anywhere on the app to add them to your themes. A window says which were added; the theme in use doesn't change
- **Import** opens a window: drop files on its box, or **Browse your computer…**, with a reminder that files can be dropped anywhere in the library
- Calendar: **repeat** a new practice, match or event **every week** until a date (it says how many it'll make, like "8 practices, every Thursday until 7 Jan"). Removing one of them asks: **only this one**, **this and the following**, or **all in the series**. Editing one changes only that one
- **Formation** is one of the parts of a session (with Warm-up, Activity, Small-sided game, Scrimmage and Cool-down), with its own color on printed timelines

### Changed

- README: up to date for this release (plans, the calendar, sharing, ten sports, a download section and the roadmap), with new screenshots and two new ones, of a plan and the calendar; the examples are a link to the folder
- The "Playing through the thirds" example says "bibs in two colors"
- Export PNG image, on a board with steps: the picture is the step on screen (the menu says which), and the file name has the step number
- Filter chips only for what's there: a sport with nothing on the page, or a kind of board a practice's sport has none of, gets no chip, and a row with only one choice isn't shown (library, Add from library, the calendar's Attach windows)
- North American spelling everywhere: color, center, meters, gray, favorite, defense, canceled, organize… (in the app, the topic suggestions, the docs and the code). Saved files are unchanged and still open
- **Focus is the secondary color** in every theme: the keyboard focus outline, and the outline of the box being typed in (text boxes, the search, topic boxes, the speed and team boxes, the custom color), and a library card whose button has focus. A test checks every focus style
- The custom color picker (folders, calendar items, calendar colors) saves once it's closed, not on every move while picking
- Session preview: Play carries on from the step showing (from step 2, it plays steps 2 to the end), and from the start when it's on the last step
- Library: in select mode with nothing selected, the button that leaves it is an **X** (Close), not a tick
- The session summary shows a drill's first five coaching points (and progressions), then "+3 more in Session details"
- Session details: no line at the top of each drill's page or above its notes
- Session preview: the key hints sit next to the buttons on the right; a long title ends in "…" with the same gap before them
- A day's list of items says **TBD** for an item without a time
- Calendar: removing an item asks "Remove “Morning session” from Thursday, November 19?" (the day, not "11 days ago"), and a long name ends in "…"
- Examples say "e.g.," with a comma
- The Barça–Real Madrid example's tag is "El Clásico"

### Security

- Files from other people can only add what they hold: a board, session or plan id that could name another file (like "../x") gets a new one; colors must be plain colors (#RGB, #RRGGBB), so a file can't make the app load anything; a theme's color names and its pair are checked the same way. Text in files is always shown as text, never run
- Files over 25 MB aren't read, and a file that would unpack to more than 64 MB is refused (a "zip bomb" can't fill the memory); theme files over 256 KB aren't read. Tests cover each case

### Fixed

- Adding a plan to the calendar (and every Team box): clicking the **Team** label no longer opens the list of teams; clicking the box does

- Session preview: each drill is called by its part of the session ("Activity 1", "Warm-up 1"), like everywhere else, not by its category ("Attack 1", "Possession 1")
- Calendar: in the window that lists a whole day ("+N more"), practices have their color (the accent, or their own) down the side, not gray
- Accessibility (checked with axe on every screen, in dark and light themes): library cards are named by what they show; the calendar no longer claims to be a keyboard grid; every screen has a main area and a page heading for screen readers; headings in order; the sport button reads "Sport, Soccer"; the highlighted drill in the session preview and calendar item types are readable (4.5:1 contrast) in light themes
- Exported session PDFs: a page no longer starts with a line across its top; it starts just below the line of the drill or row it begins with (printing still can, as the browser decides where printed pages break)
- One focus ring at a time: a library card opened by keyboard shows only the card's outline (its button no longer adds a second ring); a card's ⋯ button shows its own. Checked by tabbing through every screen
- Session details: no second line between the outline and Notes
- Ink saver: the goals (soccer, futsal, handball, field hockey) are darker and lightly filled, so they show on white
- Session summary: more room under the team line; the timeline cuts long block names with "…" (they were clipped mid-letter) and leaves out the name of a block too narrow for it
- Desktop app: saving the same file twice at once (dragging through a custom folder color, say) failed with "couldn't rename … library.json.tmp … cannot find the file". Saves to one file now wait their turn, and only the newest is written
- Windows installer and **Apps & features**: the publisher is Daniel Khojaste (it showed "lineup"), with a copyright and a description
- Printed timelines are to scale: each part's width is its share of the minutes (long names made some wider), so the minutes under it line up with its edges
- Printed and exported summaries: no gap between a drill's bullet points (a point that wrapped in the app but fitted on one line in the picture kept two lines' height)

---

### Security

- A content security policy in the desktop app: only Lineup's own code runs, pictures and fonts come only from the app itself, and the only server it can talk to is Lineup Cloud. Checked with board and session exports (PDF, PNG), playing, the session preview, the calendar, plans and signing in


## [0.9.0] - 2026-11-18

### Added

- **Teams with a sport**: a team can play more than one sport ("U12 Girls" in soccer and in basketball shows as two rows, each with the sport's letter: S for soccer, B for basketball; two letters only when sports share one, like FU for futsal and FH for field hockey). A new team takes the sport of its session, plan or attached board; with nothing to go by, a row of sports asks which (or Skip). Teams saved before take their sport from the sessions and plans they're on
- The calendar's **sidebar**: the month in numbers at the top (practices, matches, events), then the next item as a briefing (when, where, how long, its session's boards; click it to preview the session, or Edit), and **Topics covered in November** (the month shown) at the bottom, the top five with bars. It follows the month you're looking at
- The **Attach** window: boards have the same search and sport filter as sessions, both tabs list the folders on the left (only the ones with something for the sport picked, with counts), the sport stays when switching tabs, and a match opens on **Board**
- Session preview: the animation's controls sit in the field's bottom-left corner (play, back, "3 / 8", forward) and fade out when the pointer is still, so they don't cover the players
- **Session details:** export or print a session with a page per drill: page 1 has the session's facts, timeline and an outline of every block (with the page each drill is on), then each drill gets a large diagram, what happens, coaching points as tick boxes, progressions and room for notes. It's under **Export** and **Print** next to the one-page **Session summary**, with the ink saver too
- Calendar: a busy day in the month view shows its first three items and **+N more**, which lists everything on that day (with a search when there's a lot)
- **Lots of teams:** the Team box lists eight, then **Show all N teams…**; the calendar's Team filter lists the ten you use most, then **Show all teams…**. Both open a window with every team and a search
- Calendar items are a **Practice**, a **Match** or an **Event**, made in one window with the kind above the name on each card; any of them can have a session or a board attached (a practice's plan, a match's formation), and a practice can have its own name
- **Teams**: pick a saved team from the list under any Team box (sessions, plans, the calendar), or type a new one, which is saved for next time. **Settings › Teams** lists them to add or remove. Your library's existing teams are there from the start
- Calendar: an optional **Location** for every item, shown on it and in its tooltip
- Calendar **colors**: a color for practices, matches and events in **Settings › Calendar colors**, and any item can have its own, including any custom color
- Calendar: **matches** ("vs Riverside", or "@ North FC" away, with kick-off and a result) and **other events** (team photos, a parents' meeting…), from **Add a match** or a day's right-click menu. Each kind has its color: training to come in the theme's color, sessions that ran with a ✓, matches in purple, events in blue, with a key under the calendar
- **Delete** (or Backspace) in the library deletes the selected items, or the card that has focus, after asking
- Example **basketball** and **volleyball** sessions (two drills each) in the `examples` folder, alongside the soccer ones
- **Session preview:** go through a session block by block, with its drills listed on the left and the picked one large on the right, its minutes, players, tags, notes and coaching points under it. Plays move by themselves, or step through them with ← and →; ↑ and ↓ move between blocks. The details can go under the drill, beside it, or be hidden to make the drill as big as the window allows (Lineup remembers which), the preview starts at the first drill, and **Back** returns to where you opened it: the session, or the library. Open it with **Preview** in the session, or from the session's menu in the library
- **Plans:** a block of training, like a season, **week by week**: each week has its sessions in order and can have a topic, like "Pressing" (notes too, when you want them). Make them under **Plans** in the library: add sessions from the panel on the right (or make a new one for the week), drag them between weeks (a line shows where they'll land), and duplicate a plan for next season. A plan has no dates, so it can be reused; **Add to calendar** puts each week's sessions on that week's training days
- **Calendar:** a month or week view (it remembers which) of every session on its date, with the time and team. **Add a plan** from the week it starts, on your training days (say Tuesdays and Thursdays), add a single session to a day, drag a session to another day, and add notes on how it went. A session counts as run once its date has passed, with a tick (or mark it as canceled). With more than one sport, each session shows its sport's color and the calendar can show one sport at a time. Coming up and recently run are listed beside it, a plan shows when each of its sessions last ran, and drills show when they were last used when you add them to a session

- **Interface size** in Settings › Appearance: 90%, 100%, 110%, 125% or 150%, for text and controls everywhere. **Ctrl+=**, **Ctrl+-** and **Ctrl+0** change it from anywhere, and Lineup remembers it

### Changed

- CI: the build check runs on pull requests into dev and main (and by hand), no longer again on the push that merging makes
- Animation steps are counted from **1** everywhere: the starting position is step 1 (the board's step chips read 1, 2, 3, 4; a play with three moves has four steps)
- Session preview: a play runs once and stops on its last step (Play starts it again from step 1). While it plays, the controls show just ▶
- Time boxes are one box: type a time (6p, 630, 18:30) or pick from the half hours under it
- Session preview: the key hints (Blocks, Steps, Play) show in the smallest window again. A long title shrinks first, then hints that don't fit drop out whole, never cut in half; layout tests check 960×600, 1100×720 and 1440×900
- Library: **Boards**, **Sessions** and **Plans** each have sport chips at the top (the sport stays when moving between them). The board-type chips (Drills, Plays…) are gone; folders and sports show **All / Boards / Sessions** when they have both
- "Drills" is now "boards" wherever it meant boards in general: session cards ("3 boards"), search boxes, the session's library panel, messages
- Calendar items get a thin outline in their own color on hover (Ring), and a stronger tint of their color down the left edge
- **Printed and exported sessions** (the summary): the facts in one line, a timeline of the whole session colored by part, each drill's diagram zoomed to the area it uses with its focus points as tick boxes, the other blocks as clear rows in full ink, and room for notes. **Print with ink saver** and **PDF document, ink saver** draw the pitches white with soft lines, for printing at home
- Windows focus what they're meant to: e.g. Save when opening a practice, not the first field
- Plans: removing a week asks first (Ctrl+Z still brings it back)
- Plans: topic bubbles only fill the rest of the box's line (never a second row); "8 topics maximum"
- Session preview: **Edit session** is always at the top right; the team, length and players moved above the blocks; the key hints have room between them
- Calendar: the season timeline is put away for now (kept on the `archive/season-timeline` branch; saved seasons stay in the calendar file)
- Calendar: planned practices no longer have a dot; opening a practice no longer selects the day in its date; the month or week sits centered between the arrows; long team names end in "…" in the Team filter and on items
- Links like **+ Add notes** get a soft tint on hover instead of an underline
- Settings: keyboard shortcuts are always in two columns, whatever the window or interface size
- Calendar: in the week view, clicking a session opens its preview (Back returns to the calendar); right-click to edit the date, team or status. **Preview session** and **Edit session** are in every session's menu
- Library: **Calendar** shows when the next session is (Today, Tomorrow, Thu 19, 3 Dec), with the session in its tooltip, instead of a count
- Plans: each week has a trash can to remove it (Ctrl+Z brings it back)
- Plans: a session's pictures and text are one button, a little apart from its number; a session without boards shows "No boards yet"
- Plans: matching topics show as bubbles beside the topic box while typing; long topics are cut with "…", and a week has 8 topics at most
- The calendar's session picker always shows every sport with its number of sessions, and starts on the calendar's sport filter
- Plans: each week can have several **topics** (chips, with the sport's topics and your own suggested); a week's single topic from before becomes its first
- Plans: weeks have a drag handle in every layout, to put them in a different order
- Plans: selecting a session opens its preview (Back returns to the plan); **Edit session** is in its menu. Sessions are numbered within their week
- Plans: the Outline has **All weeks** at the top, and remembers which week (or all) was showing for each plan
- Plans: the description gets the whole width and grows with its text
- The week view shows a session's first two topics
- Dragging a session in a plan barely tilts it
- More room between the session preview's shortcuts and its buttons
- The library's **All** view (boards and sessions together) is gone for now; it opens on **Boards** instead
- **New board**: your default sport on top with both its fields: one click, or Enter, makes the board. Other sports are below, one click then the field. Before there's a default, it's a grid of sports (with a tick to make one the default) then the field
- A plan's weeks are an **Outline**: the weeks on the left, the picked week (or all of them) large beside it. (List and Table layouts were tried and are kept on the `archive/plan-layouts` branch)
- The calendar's week view shows each session's team, minutes, first three drills (with pictures) and topics
- Adding a session to the calendar opens a picker with the library's session cards, a search and the sports, instead of a long dropdown
- Keyboard shortcuts are drawn as keys everywhere they're shown: menus, tool hints, Settings and the session preview
- A card's **Folders ›** menu stays open while you tick folders, so a board or session can go into several at once
- The **Select** button has an empty tick box, like the boxes on the cards, and its text is the size of the other buttons
- Version tags put the Windows, macOS and Linux installers on a draft GitHub release, ready for its notes

### Developers

- Development builds keep a log of errors, warnings and library events: in the console, `__lineupLog()` in the dev tools, and a file per day in `Documents\Lineup\logs\` in the desktop app. Release builds keep nothing
- Layout tests: `npm run test:layout` (Playwright; once: `npx playwright install chromium`) fills every screen with the longest names and the most topics and fails on any sideways scrollbar

### Fixed

- Calendar items show their time like the time box does (6:30 PM, or 18:30 where the computer uses 24-hour time), and in a narrow week column the time moves under the kind instead of being cut off
- Printing no longer prints the theme's moving background (Dune's spice and the like) over the page
- Exported PDFs: text can be selected, copied and searched (an invisible text layer over the page); pictures are sharper (about 290 dpi instead of 190) and files much smaller (a 17 MB export is now under 1 MB)
- Player names on exported and printed diagrams are white with a dark edge again (they came out black on the grass), and bigger
- The minutes under the session timeline no longer overlap at the end ("70" beside "71 min")
- Exports and prints with the ink saver are named "Session (ink saver)"; Session details "Session (details)"
- Team names lose stray spaces ("BU10 Black   " is "BU10 Black"), and a name you type that's already saved, in any capitals, picks the saved team
- Desktop app: preferences (player and equipment sizes, colors…) are also kept in the app's own data folder (`Lineup/settings.json`), so they're the same in every build, dev and installed. The file has a version and when it changed, ready to sync with an account later
- Theme effects (spice, desert night) never draw over any picture of a board, including the session preview's
- Printed and exported sessions: cones no longer sit on black discs and players no longer have thick dark rings (the board's hidden hover ring showed up where the app's styles don't reach)
- A session with many topics in a plan no longer makes the page scroll sideways
- A card's ⋯ button no longer sits on top of the end of its details line

---

## [0.8.1] - 2026-11-15

### Added

- Share sessions: export a session as a `.lineup-session` file with every drill it uses inside, from the session's **Export** menu or its menu in the library
- Import sessions: the library's **Import** button takes `.lineup-session` files as well as boards, and brings in the session's drills with it. A drill that's already in your library isn't added twice
- **Created** and **Imported** in the sidebar: what you made yourself and what came from files. Imported boards and sessions stay out of **Not in a folder**, and a copy of one counts as yours
- Click a block's name in the plan ("Activity 1") to pick its part of the session from a short menu, instead of a dropdown on every block
- Other blocks in a session (a game, a team talk) can be a part of the session too, like **Scrimmage**, and are numbered with the rest
- Hide the session editor's **Add from library** panel to give the plan more room; Lineup remembers it
- **Change sport / field** from a button in the board's Field settings, or from the board's right-click menu. It opens the same pictures as New board, with the board's sport and field now in gray and your pick in the accent color. Tick **Start with a blank board** to clear the board as well; there's no confirmation, because Ctrl+Z brings everything back
- **Size of a single marker:** select players or equipment and pick S, M, L or XL under Size. It goes on top of the board's player and equipment sizes, and goals keep their real size
- Shirt numbers **0 and 00** (basketball and hockey use them)
- **All** in the library: boards and sessions together in one grid, in the order picked in Sort, first in the sidebar and where the library opens. Folders and sports mix them the same way. The library opens on the view and sort you picked last, even after a restart
- **Select several** boards and sessions with the **Select** button (or Ctrl+click a card), then add them to a folder (or a new one), export them to a folder you pick, or delete them. One box selects all or none, with a dash when some are selected; the tick closes select mode
- **A board or session can be in several folders:** tick them in its **Folders ›** menu (with **New folder…**), or in the board's Notes. Removing it from a folder or deleting a folder keeps it in its others, and files from earlier versions keep their one folder
- **Ice hockey:** a full or half NHL rink (200 × 85 ft) with rounded boards on plain ice (no dark corners) and no empty room around it, the red and blue lines, faceoff circles and dots, goal creases and the trapezoids behind the goals. The ball is a puck (and is called one), the goals are ice hockey size, and sessions suggest ice hockey topics (power play, breakouts, forechecking…)
- A color picker after the swatches everywhere you pick a color, equipment included. It opens on the color in use (a blue player's picker starts on that blue)
- **Theme preview:** Settings › Appearance › Preview themes shows every component that uses a theme's primary and secondary colors (buttons, the tool rail, tabs, fields, the library, tags, the session plan, the step bar, selections on the board) and every color the theme makes, for any theme, with dark and light side by side. Try a theme there before using it
- **Theme files:** each theme is a file in `src/theme/presets/` that can be edited, with optional hand-set colors; a README there explains them
- **Your own themes:** save custom colors as a theme with a name, **import** and **export** themes as `.lineup-theme` files (plain text you can share or edit), **rename** them and delete the ones you don't want, in Settings or in the Theme preview. They're listed under "Your themes" and kept as files in `Documents\Lineup\themes\`, next to your boards (themes saved before this are moved there). Deleting the theme in use goes back to the Lineup theme you used last
- Save and open windows for exports start in Documents, then wherever you saved that kind of file last (themes remember their own folder)
- New dark themes inspired by Denis Villeneuve's Dune films, each with its own backgrounds to set the mood: **Dune** (a strong spice orange and the vivid Fremen blue on warm, cinnamon-tinged Arrakis panels, with **drifting spice**: glowing red-orange flakes like the spice in the films' air, carried across the panels by the wind, never over the board; its size, speed and amount can be changed in Settings › Appearance or on the Theme preview page), **Dune Sand** (desert gold and spice), **Fremen** (the blue of the eyes of Ibad and sand gold, on the blue-black of a desert night, with see-through topics and a **desert night** of twinkling, sparkling stars and comets) and **Giedi Prime** (the Harkonnen world in black and white, with the red of the arena). The spice and the desert night can be turned off in Settings › Appearance or on the Theme preview page, and Lineup remembers it. They never cover the board, and they're off when the computer asks for reduced motion.
- Theme files can set their own backgrounds and text colors, and every other color is made from them
- The Theme preview's **Show both dark and light themes** shows a theme's dark and light versions side by side, with the one you picked on the left. It only shows for themes that come in both
- Keyboard shortcuts in Settings are drawn as keyboard keys, one shortcut per row, in groups (Tools, Selecting and moving, Editing, Animation), in two columns under a **Keyboard shortcuts** dropdown

### Changed

- Back from a drill opened in a session, the session is where you left it instead of at the top
- Messages like "Imported 2 boards and 1 session." close by themselves after 7 seconds; messages about a problem stay until closed
- Library file names work on every system: names Windows keeps for itself (CON, NUL, COM1…) get a _ added, dots and spaces at the end are dropped, and an untitled session's file is "Untitled session" rather than "Untitled board"
- The time in file names uses hyphens ("Untitled session (2026-11-03 11-16)"); files named with dots are renamed when the library opens
- Touchline's secondary is a blue instead of orange. Violet, Violet light and Touchline dark are kept in `src/theme/extra-themes/`, out of the list, with Lagoon
- Text in a theme's colors (links, tabs, "Warm-up 1") is mixed towards the text color until it's easy to read, in every theme
- Amber Night's tags and topics are see-through purple with a bright purple border (a theme file can set its own chip colors, or pick filled or outline chips)
- Tags and topics have their text centered, with even space on both sides
- The theme list in Settings is a dropdown with a swatch for each theme: a circle split into its primary and secondary, in a thin ring of its background. The Theme preview uses the same swatches
- Settings: the default sport and default size are on one row, and the theme buttons say what they do (Preview all themes, Import…, Export…)
- In dark themes, a secondary color too dark to see (like Amber Night's purple) is shown lighter, so tags and topics read on dark panels
- **Smaller players:** XL is drawn as the old L and L as the old M, with M and S a little bigger than the old S, so players look realistic next to the field. The sizes are set in `src/config/sizes.ts`
- **New boards start with the sizes you used last** (player and equipment sizes), also set in Settings › New boards
- A session's time can be set to **Auto** (it was "From the plan"), and the message about a plan that's longer than the session's time has the Auto tick in it
- The message after importing a session says drills already in your library "weren't added again"
- The Boards icon's squares no longer run into a thick cross in the middle
- **Selection box:** lines, zones and text are picked when half or more of them is in the box, and players and equipment when the box touches any part of them (before, the box had to go around the whole drawing, and a marker's center had to be in it)
- Every text field has a sensible limit (titles 100 characters, search 80, names 40…), and long text shown elsewhere ends with an ellipsis, so a very long search no longer makes the library scroll sideways
- A new session isn't saved until something is in it, so opening one and going straight back no longer leaves an empty "Untitled session"
- The tool rail's ball is the board's sport's ball (a basketball, a volleyball, a hockey ball)
- The basketball hoop is a softer burnt orange, so it no longer glares on the maple
- "Use team kit" only shows when a player's kit is different from the team's
- Keyboard shortcuts for the board (like Delete and Ctrl+Z) no longer reach it while a window is open
- The plan's colors follow the part of the session: warm-ups, activities, games and scrimmages in yellow, and water breaks and cool-downs in gray. The strip on session cards in the library uses the same colors

---

## [0.8.0] - 2026-11-03

### Added

- **Sessions:** a new kind of document in the library. A session puts drills from your library in order with water breaks and other blocks (a team talk, a game), each with its own length in minutes, and shows when each one starts (0–12 min, 12–14 min…)
- Session details, enough for another coach to run it: a title (the only thing required), age group or team, sport, time (hours and minutes), a description and **topics**: tags like Passing or Pressing, suggested for the session's sport, plus your own. Equipment and area are under "More details". The plan's total shows against the session's time, with how much is left or over
- Add drills from the library panel beside the plan (the session's sport only; search or filter by type); each drill shows its picture and notes, and opens on a click (the back button returns to the session). Reorder blocks by dragging their handle or with the arrow keys, and right-click a block for more
- **Session sheet:** the title, a summary (age group or team, sport, time, area, topics, equipment) and the description, then a section per activity with its part of the session and minutes, what happens (players, area, equipment, organization, variations and progressions, the block's notes), the set-up diagram and the focus points. Activities aren't split across pages
- **Export a session as a PDF or an image (PNG)** from the session editor or its card in the library, and print it (Ctrl+P)
- **Parts of a session:** each drill can say what part of a session it is (Warm-up, Activity, Small-sided game (SSG), Scrimmage, Cool-down, or Custom…; "—" when not set), in its Notes; a session can set its own for each drill. They're numbered in order (Warm-up 1, Warm-up 2, Activity 1…), drills with none count as Activities, and water breaks are numbered too
- **A session's sport:** every session is for one sport, and only that sport's drills can go in it. A new session starts on the sport you're looking at or your default sport; without a default, it asks first, with the same pictures as New board. In the session, the sport is a chip that opens the same picker, and drills left from another sport are pointed out
- Session time can come **from the plan** (the blocks added up), and the session's optional details include how many players (from and to)
- Each block in the session plan has move up, move down and remove buttons, and dragging one shows a line where it will land
- Topics you make up are remembered in the library and suggested in every session
- **Variations and progressions** in a drill's Notes, shown in sessions and on the sheet
- Sessions in the library: their own "Sessions" view, a Sessions chip next to the board types in folders and sports (which count sessions too), cards with the first drills' pictures and a strip showing how the time is split, and they show up in folders and sports next to boards
- **Board types:** Drill, Play, Line-up, Set piece or Other, set in the Notes tab. The library filters boards by type; boards from earlier versions become Plays if they're animated and Drills if not

### Changed

- Text fields no longer suggest things you typed before
- **Library files are named after their board or session** ("Cool Board.lineup"); when two have the same name, the date and time they were made is added. Files named by id from earlier versions are renamed when the library opens, and renaming a board renames its file
- Library cards: the ⋯ button opens the same menu as right-clicking, with **Rename…**, Move to folder › and Export › (Lineup file or PNG for boards, PDF or PNG for sessions)
- The library remembers what it was showing (view, filters, search and sort) when you come back from a board or session
- "All boards" is now "Boards", sorting by "Recent", and "Not in a folder" is at the top of the folders
- Deleting a board says which sessions use it
- Long names are cut short with an ellipsis in menus and tooltips
- Text in windows (like New board) can't be highlighted; "Use this for new boards from now on" says when the pick is already your default

### Fixed

- Boards no longer pile up in the wrong library view when two files in the Lineup folder hold the same board (one copied in by hand, say): the copy gets its own id, and saving writes back to the file a board came from instead of making a second one

---

## [0.7.0] - 2026-11-03

### Added

- More sports: futsal, basketball, volleyball, handball and field hockey, as well as soccer, each with its own field or court drawn to scale with its markings (basketball keys, three-point lines and hoops; the volleyball net and attack lines; handball and futsal goal areas; the hockey shooting circles)
- Full or half field for every sport; a half field is drawn with the goal (or hoop, or net) at the top, and goals placed on it face down the field
- A New board window: pick the sport, then a full or half field, from pictures of each; it opens on your default sport (set in Settings, or tick "Use this for new boards from now on"), so Enter makes a board straight away
- A Field section in the board's settings to change its sport or switch between a full and a half field (undoable)
- Player size and equipment size (S, M, L, XL) in each board's Display settings: players, and cones, balls, mannequins and poles, can be drawn smaller or bigger; goals stay their real size
- The ball looks like the sport's ball (basketball, volleyball, hockey ball), and full-size goals are the sport's real goal size
- The editor, library previews and PNG export show just the field and its margin, so half fields and narrow courts fill the screen instead of sitting in empty bands; markers and drawings stay on the field
- Volleyball has 3 m behind the end lines (room to serve) and 1.5 m at the sides; futsal, basketball and handball have 1.5 m around the court
- The library sidebar lists your sports, with how many boards each has; click one to see just its boards. Cards show each board's sport and are all the same shape
- Right-click menus everywhere: on markers and drawings (cut, copy, paste, duplicate, team, goalkeeper, goal size, turning, line style, straighten, remove a run from a step, front and back, delete), on an empty spot of the board (paste or add something there, select all, undo and redo, show names, full or half field, clear the board), on players and teams in the sidebar, on library cards (open, duplicate, move to a folder, export, delete), on folders and on the library itself. The menu key and Shift+F10 open them from the keyboard
- Copy, cut and paste markers and drawings (Ctrl+C, Ctrl+X, Ctrl+V), on the same board or another one; pasted players keep their shirt numbers when they're free
- Clear the board (from its right-click menu), with a confirmation; Ctrl+Z brings everything back

### Changed

- `.lineup` files are now saved compressed, so they no longer open as readable text (they're also about a third of the size); files from earlier versions still open and are converted the next time they're saved
- The window opens at the size and position it was closed at, and maximized or full screen if it was
- The goal tool is hidden for basketball and volleyball, which don't have goals
- The README covers the new sports and the new plan: sessions, season plans and a calendar next, then sharing, then accounts and a premium cloud subscription
- Text fields have Lineup's own Cut, Copy, Paste and Select all menu instead of the browser's, so "Inspect" and other browser items never show (Tauri clipboard plugin)
- A "Desktop builds" workflow on GitHub builds the Windows, macOS and Linux installers on demand (Actions tab, "Run workflow") and for every version tag
- The version number lives in a `VERSION` file; `npm run version:sync` copies it into `package.json`, `tauri.conf.json` and `Cargo.toml`, and the Desktop builds workflow checks they match
- `.gitattributes`: `.lineup` files are binary, and `package-lock.json` stays at LF line endings

---

## [0.6.1] - 2026-10-25

### Changed

- The app no longer shows the browser's right-click menu (Back, Reload, Inspect…) except in text fields, which keep Cut, Copy and Paste
- Text on the page can't be highlighted by double-clicking or Ctrl+A; text fields still can
- The README roadmap follows the new plan: any team sport next, then sessions, then present mode and export, then the planner
- Clicking a team's name in the sidebar when all its players are selected now deselects them
- The step section's buttons are now "Straighten run" and "Remove run" (it was "Stay put this step"), with clearer descriptions
- The Barça example board and screenshots show the kit as garnet with blue stripes, with the keepers in their 2023/24 goalkeeper colors (Cata Coll in green, Misa in black)

### Fixed

- Release builds of the desktop app compile on macOS and Linux again (a Windows-only import broke them)
- `Cargo.toml` and `Cargo.lock` no longer show as changed on Windows after a build (`.gitattributes` keeps them at LF line endings)

---

## [0.6.0] - 2026-10-23

### Added

- Animation: build a play in steps. Each step moves some markers on from where the previous one left them, and the starting position stays as it was
- Step bar under the board: play and pause (Space), jump to the start or any step (, and . step back and forward), add a step after the current one, delete a step, set how long each step takes and the playback speed
- Move markers on a step by dragging them (or with the arrow keys), or use the new Route tool (W): click a marker, then the points it runs through, and it follows a smooth curve through them
- While editing a step, each moving marker shows its run as a dotted path, with a faded marker where it set off; drag the waypoints to reshape a run, or double-click one to remove it
- Inspector section for the step: see whether the selected markers move, and make a run straight again or keep a marker where it is for that step
- Library cards show how many steps an animated board has
- Example boards in `examples/`: Barça 5–0 Real Madrid (Liga F, 19 November 2023) with both starting XIs, a rondo drill and an animated third-man run
- Striped kits: give a team (in board settings) or a single player (in the inspector) a second color for vertical stripes, like Barcelona's
- Goals and mannequins can face any angle: drag the round handle in front of them (Shift snaps to 15°), type an angle, or use the turn buttons

### Changed

- The README describes the current features, with screenshots and an animated example
- Board files are now version 2, which adds the animation steps; boards saved by earlier versions open as before, with no steps
- The sidebar lists players separately from other objects, grouped by team in sections you can fold away; click a team's name to select all its players (Shift-click adds them to the selection)
- Players in the sidebar show their kit, number, name and position, sorted by shirt number with keepers first
- Shift+R turns a goal or mannequin 15° clockwise and Alt+Shift+R 15° anticlockwise (it used to turn 90°); the inspector buttons turn by 15° too
- "Use team color" is now "Use team kit", and resets a player's stripes as well as their color

---

## [0.5.0] - 2026-10-23

### Added

- Library home screen: every saved board as a card with a live preview, its folder, duration and when it was last edited
- Search across titles, tags, folders, categories, descriptions and coaching points, and sort by last edited or by name
- Folders: create, rename and delete them (deleting a folder keeps its boards), move boards between them, and a "Not in a folder" view
- Board menu in the library: open, duplicate, move to folder, export, and delete with a confirmation
- Autosave: boards are saved as `.lineup` files in `Documents\Lineup` shortly after every change, and straight away when you go back to the library or close the window; Ctrl+S saves immediately
- Save status next to the board title: Saved, Saving… or Couldn't save, with a Retry button
- Import `.lineup` files, several at once; a board that's already in the library comes in as a copy, so nothing is overwritten
- Export a board as a `.lineup` file or as a PNG image at twice the board's size, from the library or the editor
- Folder picker in the Notes tab
- The library's location on disk is shown at the bottom of the sidebar
- Tauri `fs` and `dialog` plugins, limited to the library folder and to files picked in a save or open dialog
- `.lineup` file format: versioned JSON (`schemaVersion: 1`); broken items are dropped and missing fields filled in when a file is opened, and files from a newer version of Lineup are refused with a clear message
- Files are written to a temporary file and then swapped in, so a crash can't leave a half-written board
- If a Linux machine has no Documents folder, the library falls back to the app's data folder
- In the browser (`npm run dev`), the library is kept in local storage

### Changed

- The app opens on the library; boards open in the editor, with a "Library" button to go back
- The board kept as a local draft by v0.3.0 and v0.4.0 is moved into the library on first launch

---

## [0.4.0] - 2026-10-23

### Added

- Draw tools: run (solid), pass (dashed) and dribble (wavy) arrows, plain lines, zones (rectangle or ellipse), freehand pen and highlighter, text, and an eraser for drawings
- Lines can be bent by dragging the diamond in the middle and straightened again, and their ends can be moved; Shift snaps lines to 15° steps
- Zones can be resized from their corners; Shift draws a square
- Arrows started on a player are anchored to that player
- Text is typed straight onto the board; double-click a text to edit it
- Equipment: goals (full size or mini, facing into the pitch), mannequins and poles, with rotation (Shift+R)
- Inspector controls for drawings: color (with a custom picker), arrow type, arrowheads, width, zone shape and border, highlighter, text size and background
- Tool options: while a draw tool is active, the inspector sets the style of the next drawing, and restyling a drawing updates it too
- A delete button (bin icon) appears under whatever is selected
- Any player can be recolored from the inspector (home, away and neutral colors, or a custom one), and switched back to its team color
- Keyboard shortcuts for every new tool

### Changed

- Settings: the theme is picked from a dropdown, and custom colors are tucked into a collapsible "Customize colors" section
- Select all, duplicate, reorder, nudge and delete now work on drawings as well as markers, and the object list includes drawings
- Selected tabs and options no longer switch to a bold font
- Shirt numbers start at 1 for every team (they used to start at 2, leaving 1 for the keeper tool)

### Removed

- The goalkeeper tool (and its `K` shortcut) and the goalkeeper kit colors: tick "Goalkeeper" on any player instead; it keeps its team's color unless you recolor it

---

## [0.3.0] - 2026-10-23

### Added

- New editor layout: tool rail, SVG pitch, and a side panel with Inspector and Notes tabs
- Place home, away and neutral players, goalkeepers, cones and a ball by clicking the pitch or dragging from the tool rail
- Select markers with a click, Shift-click or a drag box; move, nudge with the arrow keys, duplicate, reorder and delete them
- Inspector for shirt numbers, positions, names, teams and goalkeepers, plus team names and kit colors
- Drill notes: category, age group, duration, players, area, equipment, description, coaching points and tags
- Undo and redo for every change; a drag or a text edit counts as one step
- Themes: five presets, dark and light modes, and custom primary and secondary colors
- Keyboard shortcuts, listed in Settings
- The board in progress is kept as a local draft until saving to files arrives
- Unit tests (Vitest) for the board model, undo/redo and themes, run in CI

### Changed

- Boards are now plain, serialisable data with UUIDs, ready to be saved as files
- Markers are positioned by their center, so they no longer drift when the window is resized
- Fonts are bundled with the app instead of loaded from Google Fonts, so it works offline
- The window opens at 1280 × 800

### Removed

- `@dnd-kit` and `vite-plugin-svgr` dependencies

### Fixed

- Long player names no longer widen the side panel and shrink the board; they are cut short with an ellipsis

---

## [0.2.4] - 2026-10-23

### Changed

- Relicensed from MIT to the GNU Affero General Public License v3.0 or later (AGPL-3.0-or-later). Releases up to and including v0.2.3 remain available under the MIT License.
- Synced the app version across `package.json`, `tauri.conf.json` and `Cargo.toml`
- Updated the README with the project vision and roadmap

### Removed

- Dev outline around the pitch
- Boilerplate `greet` Tauri command

---

## [0.2.3] - 2026-03-17

### Added

- Soccer pitch background image

### Changed

- Migrated drag-and-drop engine from `@dnd-kit/core` to `@dnd-kit/react`
- Internal improvements to node dragging, canvas handling, and toolbar previews
- Improved player name visibility

---

## [0.2.2] - 2026-03-09

### Added

- Static node previews for toolbar items and drag overlays

### Changed

- Improved internal node architecture using a centralized node registry
- Refactored node rendering to use shared preview components
- Early boundary handling for canvas nodes (incomplete)

---

## [0.2.1] - 2026-02-28

### Added

- Drag-and-drop node creation from the toolbar
- Visual preview when dragging toolbar items
- Dynamic node placement based on drop position on the canvas

### Changed

- Improved drag-and-drop behavior and responsiveness

### Removed

- Click-to-create node creation with fixed placement

---

## [0.2.0] - 2026-02-17

### Added

- Toolbar-driven node creation with predefined canvas placement
- NodeFactory for standardized node creation

### Changed

- Jersey number is now optional for player nodes
- Refined drag architecture
- Improved player jersey number styling

### Fixed

- Disabled text selection on player nodes while dragging
- Corrected drag handle cursor behavior

---

## [0.1.0] - 2026-02-15

### Added

- Initial player and cone nodes
- Basic node positioning logic
