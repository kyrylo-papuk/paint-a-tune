# Our Little Palace · 小小紫禁城

A small site for two people, Chinese by default with an English toggle. Six pages:

- **Notes** (`index.html`) — sticky notes over a collage of our photos. Each note has a big title and small text, its own note and text color. Answer under any note in one of 5 colors.
- **Tier list** (`tier.html`) — drag 30 activities (camping, tea ceremony, pottery…) into 5 tiers: LOVE IT / Like it / Don't mind / If you want / NO. Press Match when everything is placed. Open your partner's list side by side, add your own cards.
- **Paint a tune** (`paint.html`) — paint tiles on a grid and hear them play as handpan or xylophone.
- **For my little mouse** (`flowers.html`) — two eras on one page, dedicated to 刘晚晴. *Now*: a Christmas tree written in letters (`tree.js`) — a rotating 3D point cloud drawn on a character grid; sparks spiral in and settle into the tree, then come a garland, lights, a star and presents. The scene fills any screen. Drag to spin it; tap a present and hearts and our photos fly out of it. *Then* (the timeline switch at the top rewinds to it): the animated bouquet of pink roses and white plumerias beneath a starry sky.
- **A letter for my little mouse** (`letter.html`) — two letters on one page. *Now*: the winter letter on a sheet of paper whose corner a bunny is nibbling, over a drawn snowy town — the left half Chinese (pagoda, palace hall), the right half Ukrainian (khatas, a wooden church) — with two snowmen holding hands on the bridge between them and a little dragon in the sky (`winter.js`). *Then*: the first letter on rice paper among floating lanterns. The letters' text lives in the password-protected database, not in the repo; the author gets a "write the letter" button under the winter letter.
- **Our little room** (`room.html`) — a lo-fi anime pixel-art scene (`room.js`): the two of us sit on the bed under a pink blanket by a huge window; he is on his laptop, she hugs him asleep on his chest, and his hand strokes her hair. At night the window shows a city with pink and orange lights and the room glows from the laptop, a monitor, a lamp and fairy lights; the day/night button switches to a summer day with mountains, an open window and curtains blowing in the wind. The scene is built from volumetric shapes into a buffer of materials and surface slopes, then lit in cartoon-like light steps and outlined. Small reusable pixel models of us (standing sprites and heads) live in `pixel/people.js` (preview: `pixel/index.html`).

No passwords: on first visit each person picks who they are (names live in `config.js`).

## Sync between two devices

Without setup, data stays in the browser of one device. To share it, create a free Firebase Realtime Database:

1. https://console.firebase.google.com → Add project.
2. Build → Realtime Database → Create database → Start in **test mode**.
3. Rules tab → set `{ "rules": { ".read": true, ".write": true } }` → Publish (test mode rules expire after 30 days).
4. Project settings → Your apps → Web app (`</>`) → copy `firebaseConfig`.
5. Paste it into `config.js` as `firebase: { ... }` (it must include `databaseURL`) and push.

Anyone who knows the database URL can read and write it, so keep nothing secret there.

