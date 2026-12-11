# Our Little Palace · 小小紫禁城

A private little site for two people. Chinese by default, with an English toggle.

The whole site is **one room**: an illustrated lo-fi bedroom on a rainy night that fills the screen. Things in the room open everything else:

| In the room | Opens |
|---|---|
| The computer on the desk | A desktop with **Notes**, **Tier list**, **Paint a tune** and the **Two halves** folder |
| The Christmas card on the left wall | **For my little mouse** — a tree written in letters, and the older bouquet |
| The envelope on the left wall | **A letter for my mouse** — the winter letter, and the older lantern letter |
| The photo frames on the shelf | **Our photos** — the shared photos used across the site |

The room is alive: rain behind the glass, city windows going on and off, lamps breathing, steam over the mugs, a little mouse running across the floor. Drag to look around, scroll or pinch to zoom, double-tap empty space to reset the view.

**Two halves** is a photo challenge for a couple living apart: each of us takes one half of a picture (half a heart, a kiss, a high five) and the site joins them into one.

## Stack

- **Vite + TypeScript** (strict) — build and types.
- **Phaser 4** — the room: scene, camera, particles, tweens, input. Chosen so that more rooms and moving characters can be added later.
- **Firebase Realtime Database** — shared data, loaded lazily.
- Plain DOM and CSS for everything that opens above the room. No UI framework.

## Run it

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # type-check, then build into dist/
npm run preview    # serve the built site
```

In development these address parameters help (they are ignored in the built site):

- `?offline` — keep data in this browser only, no password
- `?as=a` or `?as=b` — be Kyrylo or Liu Wanqing
- `?lang=en` or `?lang=zh`
- `#desktop`, `#notes`, `#tier`, `#paint`, `#halves`, `#flowers`, `#letter` — open that part at once

## Layout

```
index.html              the only page: #game (the room) under #ui (everything else)
src/
  main.ts               entry: password gate, who am I, opens things the room asks for
  config.ts             our names, time zones for the desktop clocks, Firebase keys
  core/                 storage, i18n, session (who am I), store (the database)
  ui/                   layers with back/Escape handling, app window, corner HUD, dialogs, base styles
  game/                 the room (Phaser)
    index.ts            starts the game
    scenes/RoomScene.ts one scene for any room: picture, camera, hotspots, life
    camera.ts           fit to screen, drag, zoom, fly to a thing and back
    hotspots.ts         clickable things: glow, spark, label chip
    rooms/bedroom.ts    our room: where things are and what lives in it
    fx/                 rain, city lights, lamp glow, steam, hearts, the mouse
  desktop/              the computer's desktop: wallpaper, icons, clocks
  apps/                 notes, tier, paint, halves, flowers, letter — one folder each
    registry.ts         the list of apps: where each one lives and how its window looks
  features/photos/      our shared photos: manager and the collage behind the notes
  assets/room/          the room picture and its layers
art/                    master pictures the layers are made from
tools/                  scripts that prepare the art, and a screenshot tool
public/                 favicon and redirects from the old page addresses
```

### Add an app

1. Create `src/apps/<id>/index.ts` that exports `mount(root: HTMLElement): () => void`. Build all DOM inside `root`, scope CSS under `.app-<id>`, and return a function that removes every timer, listener and subscription.
2. Add it to `src/apps/registry.ts`. `place: 'desktop'` puts an icon on the computer by itself; `place: 'wall'` needs a hotspot in the room.

### Add a thing to the room, or a room

- A clickable thing is one entry in `spots` in `src/game/rooms/bedroom.ts`: its outline on the picture, where the label goes, and what it opens.
- A new room is a new file in `src/game/rooms/` exporting a `RoomDef`. `RoomScene` runs any room.

### Rebuild the room art

The room is one picture, `art/room-night.webp`. Three scripts turn it into what the game loads (Python with Pillow, NumPy and OpenCV):

```bash
python tools/clean_wall.py art/room-night.webp art/room-night-clean.png   # clear the photos off the left wall
python tools/room_layers.py    # background, the window's foreground layer, city lights
python tools/wall_items.py     # the card and the envelope on the wall; prints their coordinates
```

## Data and privacy

- The site asks for a password once per device. The password is never stored or sent: its hash names the space in the database where our data lives.
- Without Firebase keys in `src/config.ts`, everything stays in the browser of one device.
- **Letters and personal photos are not in this repository.** They live in the database behind the password. `private/` (letter drafts) and `img/` are git-ignored.
- Database branches: `notes`, `seeded`, `tiers`, `tunes`, `letters`, `halves`, `photos`, `blobs`, `meta`.

## Deploy

`.github/workflows/deploy.yml` builds the site and publishes `dist/` to GitHub Pages on every push to `main`.

One-time setup in the repository: **Settings → Pages → Source → GitHub Actions**. Until that is switched, Pages would serve the unbuilt sources and show an empty page.
