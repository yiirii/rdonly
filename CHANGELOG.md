# Changelog

## 0.6.0 — 2026-11-29
Bookmarks.
- **Mark a page:** tap the ribbon at the top of the reader, or press B on the laptop. It fills in whenever you're on a bookmarked page. Tap it again to remove the bookmark.
- **Your bookmarks:** the list button next to it shows this book's bookmarks in reading order, with where each one is, how far in, and when you made it. Tap one to go there, or × to remove it.
- Works in novels, comics, manga, webtoons and PDFs.
- Bookmarks sync to your other device, and go away when you delete the book.

## 0.5.7 — 2026-11-29
- **Sections by type on All:** Novels, Manga, Webtoons, Comics and Documents each get their own section with a heading and count. Types with no books are left out. Tap a type chip to see just that type.
- **Choose the order:** Settings › Library › Section order. Drag a row, or use its arrows (per device).
- Other tabs (Reading, Not started, Finished, your collections) stay one grid.

## 0.5.6 — 2026-11-29
Settings › Reading.
- **Tap to turn:** left back and right forward, either side goes forward (one-handed), or off (taps only show the controls).
- **Dim the page:** a dark veil for night reading. The controls stay bright.
- **While reading show:** nothing, a thin progress line, or the page number, while the controls are hidden.
- **How each type reads:** manga, comics and webtoons each default to right-to-left, left-to-right or scroll down. Any single book can still be changed from its own reading menu. These sync. The tap, dim and reading-line settings are per device.
- Fixed: closing the app right after turning a page could occasionally lose the last page turn.

## 0.5.5 — 2026-11-29
Settings › Library and Motion & feel (each device keeps its own).
- **Grid or List view:** list shows a small cover with the details beside it, in columns on wide screens.
- **Under covers:** title and details, title only, or nothing.
- **Cover style:** Book (spine and page edge), Flat or Clean.
- **Progress bars** on or off.
- **Continue reading card** on or off.
- **Open on:** All, Reading, Not started, Finished, or where you left off. Your last sort is remembered.
- **Animation:** Playful (shapes tumble, covers tilt in, tabs burst), Calm (smooth, no tilts or bursts) or Minimal (simple fades).
- **Lift covers on hover** on or off (laptop).
- The empty-library shapes follow your theme.

## 0.5.4 — 2026-11-29
Make it yours: Settings › Appearance.
- **Type colours:** pick the colour for Novel, Manga, Webtoon, Comic and Document from 16 hand-picked swatches, or any colour with Custom. Reset brings the originals back.
- **App theme:** Dark, Dim, OLED black, Light or Paper. Every one is checked for comfortable contrast.
- **Accent colour** for buttons and highlights (8 choices). Text on buttons and accent-coloured links adjust automatically to stay readable.
- **Corners:** Sharp, Soft or Round, across the whole app.
- **Title font:** Newsreader, Vollkorn, Spectral, Instrument Sans, Funnel Sans, Host Grotesk or Atkinson.
- All of these follow you to your other device. The app opens straight in your look, with no flash of the old one.

## 0.5.3 — 2026-11-29
Faster imports.
- **Books appear as they finish** instead of all at the end. The Import button counts up ("Importing 3 of 12") with a thin progress bar.
- **Two books at a time:** while one is being saved, the next is already being read.
- **Quicker webtoon check:** page sizes are read from the image headers instead of decoding the first pages.
- **Laptop: saving no longer slows down as your library grows.** Each change is added to a small log instead of rewriting the whole book list (300 saves: 10.5 s → 0.2 s). It's crash-safe: a save cut off by a power cut is skipped and everything before it is kept.
- Covers of books that didn't change no longer redraw when the shelf refreshes.

## 0.5.2 — 2026-11-28
- **Send books to your phone (laptop):** in Settings, tap Start to get a QR code. Scan it with the iPhone camera, on the same Wi-Fi, to open a page of your books. Download one, or a whole series as a .zip, into Files, then import it in Rd Only. Nothing goes to the internet, and it turns itself off after 30 minutes.
- **Series type:** grouping a series now asks what it is (Manga, Manhwa / Webtoon, Comic, Novel, Document). The series menu also has Change type.
- **Hover lift (laptop):** a book's cover lifts and tilts slightly under the mouse.
- Fixed: the laptop app didn't show "Not on this device" for books synced from the phone.

## 0.5.1 — 2026-11-28
- **Smart series grouping:** after an import, books that look like numbered volumes of one series (Berserk v01, Berserk Vol. 2, berserk_03 [scan]…) are suggested as a folder. You can edit the name, then Group or Not now. New volumes of a series you already have are offered to join it.
- **Series menu:** right-click a folder (press and hold on the phone) to rename the series, add all its books to a collection, mark them all finished, ungroup, or delete the series.
- **Cleaner series folders:** the next volumes peek neatly above the front cover, with a small count on the cover. Folders drop in like books and fan up when you hover.
- **Hidden collections:** in a collection's edit sheet, turn on "Hide these books everywhere else". Its books then only show when you open that collection.
- Volumes inside a folder are ordered by volume number.
- The Settings gear no longer moves.
- The collection picker has a Done button.

## 0.5.0 — 2026-11-24
Your library on both devices.
- **Sign in to sync** (Settings → Account & Sync, email and password). Your library, reading places, collections, tags and reading look follow you between the laptop and the iPhone. Text size and page-turn style stay per device.
- **Works offline:** changes wait on the device and go up when you're back online. Settings shows "Up to date", "Syncing…" or "Offline · 2 changes waiting".
- **Books from your other device** show with a cloud mark and "Not on this device". Tap one and choose the same file to read it here, with your place already saved.
- Delete a book on one device and it goes from the other too.
- Signing in with a different account asks before copying this device's library into it.
- Signing out keeps everything on the device. Problems are explained in plain words (wrong password, account already exists, no connection).

## 0.4.2 — 2026-11-24
- Big libraries: covers you can't see at that moment now appear and leave instantly, so switching tabs and filters is lighter. Everything on screen keeps its full animation.

## 0.4.1 — 2026-11-24
- **Series folders look right again:** the covers fanned out behind the front one were being cut off.
- **Smoother cover-size slider:** covers now grow and shrink with every tiny movement, and spare room is shared evenly so the grid stays balanced. Covers glide to their new spot when a column comes or goes. The size is saved even if you close the app straight away.
- **Calmer Settings button:** just the gear turns a little and settles, no wobble.
- Big libraries switch tabs and filters a little more smoothly.

## 0.4.0 — 2026-11-23
A library you can organise.
- **Continue reading:** a big card for the book you were last in, tinted to match its cover. Resume drops you straight back in.
- **Tabs:** All · Reading · Not started · Finished, then your own collections. A book can sit in as many collections as you like.
- **Collections:** make one with **+**, give it a colour, rename, recolour or delete it (right-click on the laptop, press and hold on the phone), drag tabs to reorder.
- **Find things fast:** search titles, authors, series and your own tags (press / on the laptop); type chips to show only manga, comics and so on; sort by recently added, recently read or title.
- **Progress on every cover**, turning green when you finish. Mark a book finished (or not) yourself from its menu.
- **Select several books** (Ctrl/Shift-click, or Select from a book's menu) to add them to a collection, tag them or delete them together. Drag covers onto a tab to add them.
- **Cover size slider**, and a clear Settings button.
- On the phone the Continue card scrolls away and the search and tabs stay pinned at the top.
- Playful touches: shapes that bounce in the Continue card, a squishy tab highlight, covers that tilt in, chips that shrink to dots while filtering, and a little burst of squares when you make a collection. All calm down to simple fades if your device asks for reduced motion.
- Fixed: tapping right after closing a sheet sometimes did nothing.

## 0.3.0 — 2026-11-22
Reading that looks the way you want.
- **Seven curated fonts:** Newsreader (new default), Vollkorn, Spectral, Instrument Sans, Funnel Sans, Host Grotesk, Atkinson Hyperlegible — plus the book's own. All work offline.
- **14 page colours:** Paper, Linen, Sepia, Parchment, Rose, Sage, Mist, Dusk, Slate, Night, Ink, Forest, Ember, OLED — every one kept comfortable on the eyes.
- **New Aa sheet:** colours, fonts (shown in their own typeface), text size, line spacing, margins, and a two-column switch on the laptop. On the laptop it sits on the right so you can watch the page change.
- **Page-turn styles:** Glide (default), Fold (a flat sheet sweeps across) or Scroll (read a chapter as one long page). Each device keeps its own choice.
- Book titles in the library now use Newsreader.

## 0.2.1 — 2026-11-22
- **Proper Windows installer:** replaces any older version when you install, keeps your library, and puts a Rd Only icon on the desktop.
- **Reader bars appear when the mouse nears the top or bottom edge,** and stay while you're over them.
- **Smoother novel page turns:** a short slide-and-fade on click, tap or arrow key; swipes on the phone still follow your finger.
- **Series folders:** books with the same Series become one stacked folder showing the count; inside, volumes are in A–Z order.
- **Import menu** on the laptop: "Books…" or "Folder of images…" (every picture in a folder becomes one comic).
- New app icon.

## 0.2.0 — 2026-11-22
Books open now.
- Tap a cover to read; the book grows out of its cover. Back (or Escape) returns to the library and your place is saved.
- **Novels (EPUB):** real pages, two columns on the laptop, tap the edges or use the arrow keys to turn. Aa sheet with four page colours (Paper, Sepia, Night, OLED), three book fonts plus the book's own, and text size. Chapter and a slider in the bottom bar.
- **Manga:** right-to-left pages; two pages side by side on the laptop.
- **Comics:** left-to-right pages, same as manga otherwise.
- **Webtoons:** one smooth vertical strip; tall-page comics are spotted automatically.
- **PDFs:** continuous scrolling pages, fit to width.
- Pinch, double-tap or Ctrl+scroll to zoom comics and PDFs.
- CBR and CB7 files, and (laptop) a folder of images as one comic.
- Long-press (phone) or right-click (laptop) a cover: edit details, change type, delete.
- Switch a comic between manga, comic and webtoon reading from inside the reader.
- New app icon.

## 0.1.0 — 2026-11-21
First build of Rd Only.
- Library with cover grid, newest-first or A–Z sorting.
- Import EPUB, PDF and CBZ files (button, or drag and drop on the laptop). Titles, authors, series and covers are read from the files.
- The same file is never added twice; a lost file can be re-imported to restore it.
- Books are kept in the app's own storage. On iPhone the app asks to keep that storage permanently, and Settings shows whether it agreed.
- Works offline on iPhone and updates itself quietly when a new version is published.
- Laptop: portable Windows app (no install step).
