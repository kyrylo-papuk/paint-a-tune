# Third-party pixel art

The two places of the top-down "walk around home" mode — the cottage and the city flat — are built from three ready-made pixel-art packs. All were released by their authors under **CC0 1.0** (public domain dedication), which allows using, changing and redistributing them, including in a public repository. Credit is not required by the licence, but they deserve it.

| Folder | Pack | Author | Source | Used for |
|---|---|---|---|---|
| `armm1998-interior/` | "Zelda-like tilesets and sprites" — only the interior tileset `Inner.png` and the small things in `objects.png` | ArMM1998 | https://opengameart.org/content/zelda-like-tilesets-and-sprites | the cottage: walls, floors, furniture, small things on the shelves |
| `ninja-adventure/` | "Ninja Adventure Asset Pack" | Pixel-Boy and AAA | https://pixel-boy.itch.io/ninja-adventure-asset-pack | the two characters (recoloured), the cat, the emote bubbles; the cushions by the fireplace in the cottage (`tileset_bed.png`) |
| `isaiah658-pixel-pack-2/` | "isaiah658's Pixel Pack #2" — only the tileset `Tileset.png` | isaiah658 | https://opengameart.org/content/isaiah658s-pixel-pack-2 | the city flat: furniture, floors, rugs, plants, pictures |

Notes:

- The ArMM1998 archive has no licence file inside; the licence is stated on the pack's page ("License(s): CC0").
- The Ninja Adventure licence text is in `ninja-adventure/LICENSE.txt`. These files were copied from a mirror of the pack, `github.com/rinn7e/ninja-adventure-indigo` (commit `83268adc`).
- The isaiah658 licence text is in `isaiah658-pixel-pack-2/Credits.txt` (shipped inside the pack's archive); the pack's page also says "License(s): CC0".
- Only the files the build scripts read (plus the remaining emote bubbles, for adding new ones) are kept here.
- Nothing here is loaded by the site directly. `tools/home_build.py`, `tools/city_build.py` and `tools/chibi_build.py` recolour and combine these pictures into `src/assets/home/`; the lamp light, the characters' looks and the button icons are our own work.
