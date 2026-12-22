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

**Two halves** is a photo challenge for a couple living apart: each of us takes one half of a picture (half a heart, a kiss, a high five) and the site joins them into one. A half can be shot right there with the device's camera — the other one's half is shown next to the frame to line things up, and there is a countdown to get into the pose — or picked from the gallery.

**Walk around home** (the button with our two faces in the bottom right corner of the room) steps out of the picture into a small top-down pixel world where the two of us are little characters. Each of us moves our own one from our own phone or computer: tap the floor or drag a finger to walk (arrows or WASD on a keyboard), tap the other one for a kiss. There are two places, and the button at the top takes both of us from one to the other:

- **The cottage** in the village — kitchen, living room with a fireplace, bedroom. We can sit side by side at the table, sit down on the rug by the fire (the cat then climbs into a lap), work at the desk, lie down in bed.
- **The flat** in the city — bathroom, bedroom with a panoramic window, living room with a big TV, kitchen, and one study for two. We can take a shower together, lie on the sofa, sit at the kitchen table or hug by the counter, and work next to each other; while one is working, the other can hide under the desk.

Above the game there are two clocks — his time in Portugal and hers in China. Tapping one opens that person's plans for today: time slots (08:00–12:00 classes) with tasks that get crossed out when done. Each of us fills in only our own; the other one's slots are shown converted to your own time, with theirs in small print. Every day starts with a clean sheet (the date follows the owner's clock), and the arrows look at yesterday or plan tomorrow. Next to the clocks is music: four calm tunes played right in the browser (Web Audio, no audio files), two for each place, with play, skip and volume.

Whenever both are at the same spot, they cuddle and hearts float up. A desk opens the same computer desktop. When the other person is not online, their character lives on by itself: it sleeps when it is night where they are, otherwise wanders around, sits down to work or comes to sit next to you, and a kiss left for it is passed on when they come back.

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

An address ending with `#desktop`, `#notes`, `#tier`, `#paint`, `#halves`, `#flowers`, `#letter` or `#home` opens that part at once (on the built site too, once the password has been entered).

To try the home for two on one computer, open `?offline&as=a#home` in one window and `?offline&as=b#home` in another.

`npm run check:home` (with `npm run dev` running) plays through both places, the clocks, plans and music in headless Chrome — alone, and as two windows, one of them a phone — and reports what works. `npm run check:halves` does the same for the camera in Two halves, with a fake camera. Both need Chrome installed; set `CHROME` to its path if it is not in the usual place, and `CHECK_URL` to test another address.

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
    home/               the home: a second scene with the two of us walking around
      HomeScene.ts      input, walking, kisses, spots for two, moving between places, the other one's life when they are away
      Actor.ts, path.ts one character; finding a way around the furniture
      link.ts           what the two devices tell each other (the live `home` branch)
      ui.ts             the buttons above the game: who is home, where to go, clocks, music, kiss, get up, emotes
      music.ts          the tunes of the home, composed and played in the browser
      data.ts           what a place is made of: the grid, spots and seats, things that move
      places/*.json     one file per place, made by tools/: where one can walk, where things are, the light
  desktop/              the computer's desktop: wallpaper, icons, clocks
  apps/                 notes, tier, paint, halves, flowers, letter, plans — one folder each
    registry.ts         the list of apps: where each one lives and how its window looks
  features/photos/      our shared photos: manager and the collage behind the notes
  assets/room/          the room picture and its layers
  assets/home/          the pictures of both places, the two characters, small pictures (all made by tools/)
art/                    master pictures the layers are made from
  packs/                third-party pixel art the home is built from (CC0, see CREDITS.md there)
tools/                  scripts that prepare the art, a screenshot tool, and checks/ that play through the home and the camera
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

### Rebuild the home art

Both places are put together from the tiles in `art/packs/` (Python with Pillow and NumPy). Each place has its own script that describes its furniture, walls, lamps and their light, and the spots where things happen; `tools/homekit.py` is what they share — the grid, the baked light, the JSON a place is saved as:

```bash
python tools/home_build.py     # the cottage: picture with baked light, things drawn above the characters, places/village.json
python tools/city_build.py     # the city flat, the same way: places/city.json
python tools/chibi_build.py    # the two of us, the cat, emote bubbles, button icons
```

Give any of them a folder as an argument to also get enlarged check pictures there.

A spot in a place's JSON says what kind of thing happens there (`sit`, `lie`, `couch`, `work`, `wash`, `hug`, `peek`), where to tap, and a seat for each of us — where to walk to, where to end up and which way to look. The scene reads only that, so a new spot for two is a few lines in a build script.

## Data and privacy

- The site asks for a password once per device. The password is never stored or sent: its hash names the space in the database where our data lives.
- Without Firebase keys in `src/config.ts`, everything stays in the browser of one device.
- **Letters and personal photos are not in this repository.** They live in the database behind the password. `private/` (letter drafts) and `img/` are git-ignored.
- Database branches: `notes`, `seeded`, `tiers`, `tunes`, `letters`, `halves`, `photos`, `plans` (each one's day plans: `plans/<a|b>/<date>/<slot>`), `blobs`, `meta`, and `home` — the live one for the home (which place we are in, where each of us is going, who is home right now, kisses). Only the destination is written, a few records a minute; each device draws the walk itself.

## Credits

The tiles of both places and the base of the characters, the cat and the emote bubbles come from three CC0 pixel-art packs: "Zelda-like tilesets and sprites" by ArMM1998 (the cottage), "isaiah658's Pixel Pack #2" by isaiah658 (the city flat) and "Ninja Adventure" by Pixel-Boy and AAA. Details and links are in `art/packs/CREDITS.md`.

## Deploy

`.github/workflows/deploy.yml` builds the site and publishes `dist/` to GitHub Pages on every push to `main`.

One-time setup in the repository: **Settings → Pages → Source → GitHub Actions**. Until that is switched, Pages would serve the unbuilt sources and show an empty page.
