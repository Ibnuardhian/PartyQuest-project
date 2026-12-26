# Game logos: Nine Lives, Werewolf, Undercover

One family with Flip 7: Vengeance (`docs/logo-flip7/`): the PartyQuest tile (rounded square, smaller bottom-left
corner), a card with its bottom-right corner folded back, and the same constructed condensed capitals. Each game has
its own silhouette.

| Game | Mark | Idea |
|---|---|---|
| Nine Lives | Cat-eared card, chamfered 9 whose tail runs out of the bottom edge | Nine lives of a cat, and the 9 that busts |
| Werewolf | Crescent (mirrored top to bottom) with a howling wolf growing out of it, on a night card | The wolf calls under the moon |
| Undercover | Two fanned cards, a round question mark with a domino mask as its dot | Two nearly equal words, one hidden identity |

## Colours

All values were already in the app (game CSS, catalog cards, `theme.ts`, web manifests).

| Game | Primary (tile) | Secondary (figure) | Tertiary (accent) | Ink on light | Accent on light |
|---|---|---|---|---|---|
| Nine Lives | `#7C3AED` purple | `#FFFFFF` white | `#FACC15` yellow (fold) | `#2E1065` | `#7C3AED` |
| Werewolf | `#0B1530` dark navy | `#E2E8F0` moonlight | `#38BDF8` light blue (fold) | `#0B1530` | `#0284C7` |
| Undercover | `#1C0A12` near black | `#E11D48` red (front card) | `#F1F5F9` paper (?, back card, fold) | `#1C0A12` | `#E11D48` |

Werewolf also uses `#1E293B` for the night card on dark grounds.

## Files

Masters are in `kit/<game>/`:

| File | Use |
|---|---|
| `lockup-colour.svg`, `lockup-reversed.svg` | Primary lockup (wordmark + mark) for light and dark backgrounds |
| `lockup-black.svg`, `lockup-white.svg` | One-colour lockups |
| `symbol-colour/reversed/black/white.svg` | Mark without wordmark or tile |
| `icon-large.svg` | App icon (48 px and up) |
| `icon-apple.svg`, `icon-maskable.svg` | Full-bleed sources; the platform applies its own mask |
| `compact.svg`, `compact-black.svg`, `compact-white.svg` | 16 px grid cut for 16 to 32 px |

Served files in `public/icons/<game>/`: `icon.svg` (the compact cut), `favicon.ico` (16/32 compact, 48 app icon),
`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `maskable-512.png`, `logo.svg` (for light backgrounds),
`logo-dark.svg` (for dark backgrounds). `site.webmanifest` is maintained by hand.

## Usage

- Below 48 px use the compact cut. It drops the mask (Undercover), and the card, ruff and fang (Werewolf).
- Keep clear space of one fold (the flap's side) around a mark or lockup.
- Smallest lockup height: 40 px. Below that use the icon.
- Do not recolour parts, add effects, rotate the mark, or set the names in a font next to it. The one exception is the catalog banner, where the icon is tilted as art beside the typed game title.
- The Werewolf white version has no card, so the moon stays light.

## Build

`python build.py` writes every file above except the manifests, plus `preview.png` (variants side by side) and
`favicons.png` (all four games at 16, 32 and 128 px, with the real 16 px pixels enlarged). It needs Python 3 and the
`logo-design` skill's `render_png.py` (headless Chrome) for the PNGs.
