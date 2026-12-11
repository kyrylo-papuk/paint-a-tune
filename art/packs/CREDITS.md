# Third-party pixel art

The apartment (the top-down "walk around home" mode) is built from two ready-made pixel-art packs. Both were released by their authors under **CC0 1.0** (public domain dedication), which allows using, changing and redistributing them, including in a public repository. Credit is not required by the licence, but they deserve it.

| Folder | Pack | Author | Source | Used for |
|---|---|---|---|---|
| `armm1998-interior/` | "Zelda-like tilesets and sprites" — only the interior tileset `Inner.png` | ArMM1998 | https://opengameart.org/content/zelda-like-tilesets-and-sprites | walls, floors and furniture |
| `ninja-adventure/` | "Ninja Adventure Asset Pack" | Pixel-Boy and AAA | https://pixel-boy.itch.io/ninja-adventure-asset-pack | the two characters (recoloured), the cat, the emote bubbles |

Notes:

- The ArMM1998 archive has no licence file inside; the licence is stated on the pack's page ("License(s): CC0").
- The Ninja Adventure licence text is in `ninja-adventure/LICENSE.txt`. These files were copied from a mirror of the pack, `github.com/rinn7e/ninja-adventure-indigo` (commit `83268adc`).
- Only the files the build scripts read (plus the remaining emote bubbles, for adding new ones) are kept here.
- Nothing here is loaded by the site directly. `tools/home_build.py` and `tools/chibi_build.py` recolour and combine these pictures into `src/assets/home/`; the lamp light, the characters' looks and the button icons are our own work.
