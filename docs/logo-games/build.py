"""Nine Lives, Werewolf and Undercover logo kit, in the Flip 7 family (platform tile + folded corner).
Run: python build.py  (needs only the logo-design skill's renderer for the PNGs; every SVG is path-only, no fonts).
Colours and usage: README.md."""
import base64
import math
import re
import sys
import tempfile
from pathlib import Path

OUT = Path(__file__).parent
ROOT = OUT.parent.parent
KIT = OUT / "kit"
ICONS = ROOT / "public" / "icons"


def poly(points):
    return "M" + "L".join(f"{x:g} {y:g}" for x, y in points) + "Z"


def mirrored(points):
    return [(256 - x, y) for x, y in points]


def path(d, colour):
    return f'<path fill="{colour}" fill-rule="evenodd" d="{d}"/>'


def svg(name, body, width=256, height=256, sized=False):
    size = f' width="{width}" height="{height}"' if sized else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}"{size}><title>{name}</title>{body}</svg>\n'


# ---------------------------------------------------------------------------------------------------------------------
# Platform signature, as in docs/logo-flip7/build.py: the tile with the smaller bottom-left corner, and a card with
# its bottom-right corner folded back (60-unit notch, 52-unit flap = the corner mirrored on the fold).
TILE = "M56 0H200A56 56 0 0 1 256 56V200A56 56 0 0 1 200 256H18A18 18 0 0 1 0 238V56A56 56 0 0 1 56 0Z"
FULL = "M0 0H256V256H0Z"


def card(x0, y0, x1, y1, r=20):
    return (f"M{x0 + r} {y0}H{x1 - r}A{r} {r} 0 0 1 {x1} {y0 + r}V{y1 - 60}H{x1 - 60}V{y1}H{x0 + r}"
            f"A{r} {r} 0 0 1 {x0} {y1 - r}V{y0 + r}A{r} {r} 0 0 1 {x0 + r} {y0}Z")


def flap(x1, y1):
    return poly([(x1 - 52, y1 - 52), (x1, y1 - 52), (x1 - 52, y1)])


# Nine Lives: a cat-eared card. The 9 is a chamfered ring (the lettering's construction) whose straight tail runs out
# through the bottom edge of the card.
CAT_HEAD = "M52 8L104 48H152L204 8V180H144V240H72A20 20 0 0 1 52 220Z"
NINE = (poly([(98, 72), (142, 72), (164, 94), (164, 136), (104, 240), (72, 240), (114, 168), (96, 168), (74, 146),
              (74, 96)])
        + poly([(108, 100), (132, 100), (138, 106), (138, 136), (132, 142), (108, 142), (100, 134), (100, 108)]))


# Werewolf: a crescent, mirrored top to bottom, with a howling wolf growing out of its hollow as one outline.
def werewolf_figure():
    cx, cy, outer, bite, bite_x = 122, 128, 100, 88, 152
    offset = bite_x - cx
    x = (outer ** 2 - bite ** 2 + offset ** 2) / (2 * offset)
    y = (outer ** 2 - x ** 2) ** 0.5

    def on_bite(degrees):
        a = math.radians(degrees)
        return f"{bite_x + bite * math.cos(a):.1f} {cy + bite * math.sin(a):.1f}"

    def head(px, py):
        """The head is drawn facing right, then lifted 42 degrees into a howl."""
        a, s = math.radians(-42), 0.86
        px, py = px * s, py * s
        return f"{128 + px * math.cos(a) - py * math.sin(a):.1f} {122 + px * math.sin(a) + py * math.cos(a):.1f}"

    top, bottom = f"{cx + x:.1f} {cy - y:.1f}", f"{cx + x:.1f} {cy + y:.1f}"
    d = f"M{top}A{outer} {outer} 0 1 0 {bottom}A{bite} {bite} 0 0 1 {on_bite(100)}"
    d += "L150 206L168 184L150 183L174 160L155 156L176 132"                                     # chest ruff
    d += f"L{head(40, 44)}L{head(70, 42)}L{head(84, 32)}L{head(30, 14)}"                         # lower jaw
    d += f"L{head(62, 10)}L{head(70, 24)}L{head(76, 9)}"                                         # fang
    d += f"L{head(96, 8)}L{head(106, -2)}L{head(100, -14)}L{head(88, -15)}"                      # nose
    d += f"Q{head(56, -16)} {head(34, -24)}Q{head(14, -34)} {head(-6, -36)}"                     # muzzle and brow
    d += f"L{head(0, -70)}L{head(-44, -22)}"                                                     # ear
    d += f"L74 134L88 142L70 158L88 162L{on_bite(146)}A{bite} {bite} 0 0 1 {top}Z"               # nape ruff
    return d + "M" + "L".join([head(2, -15), head(28, -12), head(18, -3), head(8, -4)]) + "Z"    # eye


# The figure sits high on a wide night card so its lower horn clears the fold.
MOON_WOLF = werewolf_figure()
NIGHT = (36, 12, 220, 244)


def placed_on_night_card(d):
    """Rewrites a path's absolute coordinates (M, L, Q, A, Z only) to 82 % at (32, 8), so it can share the card's path."""
    def pair(a, b):
        return f"{32 + 0.82 * float(a):.1f} {8 + 0.82 * float(b):.1f}"

    out = ""
    for command, args in re.findall(r"([MLQAZ])([^MLQAZ]*)", d):
        n = args.split()
        if command == "A":
            out += f"A{0.82 * float(n[0]):.1f} {0.82 * float(n[1]):.1f} {n[2]} {n[3]} {n[4]} {pair(n[5], n[6])}"
        else:
            out += command + " ".join(pair(n[i], n[i + 1]) for i in range(0, len(n), 2))
    return out


WOLF_ON_CARD = placed_on_night_card(MOON_WOLF)

# Undercover: two fanned cards (two identities, one behind the other). The front card holds a round-ended question
# mark whose dot is a domino mask.
CARD_W, CARD_H = 136, 184
FRONT, FRONT_TILT = (99, 148), -7
BACK, BACK_TILT = (155, 104), 9


def turn(point, centre, degrees):
    a = math.radians(degrees)
    x, y = point[0] - centre[0], point[1] - centre[1]
    return (centre[0] + x * math.cos(a) - y * math.sin(a), centre[1] + x * math.sin(a) + y * math.cos(a))


def corners(centre, degrees, grow=0):
    (cx, cy), w, h = centre, CARD_W / 2 + grow, CARD_H / 2 + grow
    return [turn(p, centre, degrees) for p in [(cx - w, cy - h), (cx + w, cy - h), (cx + w, cy + h), (cx - w, cy + h)]]


def crossing(a, b, c, d):
    den = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0])
    t = ((a[0] - c[0]) * (c[1] - d[1]) - (a[1] - c[1]) * (c[0] - d[0])) / den
    return (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]))


def rounded(points, radii):
    d = ""
    for i, ((x, y), r) in enumerate(zip(points, radii)):
        ends = []
        for nx, ny in (points[i - 1], points[(i + 1) % len(points)]):
            length = math.hypot(nx - x, ny - y)
            ends.append(f"{x + (nx - x) * r / length:.1f} {y + (ny - y) * r / length:.1f}")
        d += ("M" if i == 0 else "L") + ends[0] + (f"Q{x:.1f} {y:.1f} {ends[1]}" if r else "")
    return d + "Z"


def back_card():
    """Only the part of the back card that shows, cut back by a 10-unit gap, so one-colour versions stay open."""
    back, edge = corners(BACK, BACK_TILT), corners(FRONT, FRONT_TILT, 10)
    start = crossing(edge[0], edge[1], back[0], back[3])
    end = crossing(edge[1], edge[2], back[3], back[2])
    return rounded([start, back[0], back[1], back[2], end, edge[1]], [8, 20, 20, 16, 8, 24])


BACK_CARD = back_card()
FRONT_BOX = (FRONT[0] - CARD_W // 2, FRONT[1] - CARD_H // 2, FRONT[0] + CARD_W // 2, FRONT[1] + CARD_H // 2)
HOOK = ("M-44 0A44 44 0 0 1 44 0C44 24 30 34 20 40C14 44 13 47 13 52A13 13 0 0 1 -13 52C-13 30 -2 22 7 16"
        "C15 11 18 7 18 0A18 18 0 0 0 -18 0A13 13 0 0 1 -44 0Z")
MASK = ("M-34 70C-22 76 -10 74 0 77C10 74 22 76 34 70C33 86 26 97 15 97C7 97 6 88 0 88S-7 97 -15 97C-26 97 -33 86 -34 70Z"
        "M-24 80C-18 78 -10 80 -6 87C-14 90 -21 87 -24 80ZM24 80C18 78 10 80 6 87C14 90 21 87 24 80Z")


def placed_question(d, x=84, y=107, s=0.82):
    """Moves the question mark's absolute M, L, C, S, A, Z coordinates to its place on the front card."""
    def pair(a, b):
        return f"{x + s * float(a):.1f} {y + s * float(b):.1f}"

    out = ""
    for command, args in re.findall(r"([MCSAZ])([^MCSAZ]*)", d):
        n = args.split()
        if command == "A":
            out += f"A{s * float(n[0]):.1f} {s * float(n[1]):.1f} {n[2]} {n[3]} {n[4]} {pair(n[5], n[6])}"
        else:
            out += command + " ".join(pair(n[i], n[i + 1]) for i in range(0, len(n), 2))
    return out


QUESTION = placed_question(HOOK + MASK)

# Exploding Cat: a burst whose two tallest points are a cat's ears, with slit eyes left standing inside it.
BURST = poly([(84, 52), (112, 92), (144, 92), (172, 52), (170, 106), (192, 116), (168, 134), (182, 168), (146, 160),
              (128, 196), (110, 160), (74, 168), (88, 134), (64, 116), (86, 106)])
SLITS = poly([(104, 112), (118, 122), (104, 132)]) + poly([(152, 112), (152, 132), (138, 122)])


GAMES = {
    # primary = tile, secondary = main figure, tertiary = accent. Every value already exists in the app.
    "nine-lives": dict(name="Nine Lives", lines=("NINE", "LIVES"), primary="#7C3AED", secondary="#FFFFFF",
                       tertiary="#FACC15", ink="#2E1065", light_accent="#7C3AED", bounds=(52, 204, 8, 240)),
    "werewolf": dict(name="Werewolf", lines=("WERE", "WOLF"), primary="#0B1530", secondary="#E2E8F0",
                     tertiary="#38BDF8", ink="#0B1530", light_accent="#0284C7", night="#1E293B", bounds=NIGHT[0::2] + NIGHT[1::2]),
    "undercover": dict(name="Undercover", lines=("UNDER", "COVER"), primary="#1C0A12", secondary="#E11D48",
                       tertiary="#F1F5F9", ink="#1C0A12", light_accent="#E11D48", bounds=(22, 238, 2, 248)),
    "exploding-cat": dict(name="Exploding Cat", lines=("EXPLODING", "CAT"), primary="#A91D27", secondary="#FFF9F1",
                          tertiary="#E9A43B", ink="#272126", light_accent="#A91D27", bounds=(52, 204, 16, 240)),
}
# Colour of each part, per variant. A missing "figure" means the shape is cut out of the card (a real hole).
STYLES = {
    "nine-lives": {"colour": dict(card="#2E1065", fold="#7C3AED"), "reversed": dict(card="#FFFFFF", fold="#FACC15"),
                   "black": dict(card="#000000", fold="#000000"), "white": dict(card="#FFFFFF", fold="#FFFFFF")},
    "werewolf": {"colour": dict(card="#0B1530", fold="#0284C7"),
                 "reversed": dict(card="#1E293B", figure="#E2E8F0", fold="#38BDF8"),
                 "black": dict(card="#000000", fold="#000000"), "white": dict(figure="#FFFFFF", fold="#FFFFFF")},
    "undercover": {"colour": dict(card="#E11D48", back="#1C0A12", fold="#1C0A12"),
                   "reversed": dict(card="#E11D48", back="#F1F5F9", figure="#F1F5F9", fold="#F1F5F9"),
                   "black": dict(card="#000000", back="#000000", fold="#000000"),
                   "white": dict(card="#FFFFFF", back="#FFFFFF", fold="#FFFFFF")},
    "exploding-cat": {"colour": dict(card="#A91D27", fold="#272126"), "reversed": dict(card="#FFF9F1", fold="#E9A43B"),
                      "black": dict(card="#000000", fold="#000000"), "white": dict(card="#FFFFFF", fold="#FFFFFF")},
}


def mark(key, variant):
    """The full symbol on a 256 canvas."""
    style = STYLES[key][variant]
    if key == "nine-lives":
        return path(CAT_HEAD + NINE, style["card"]) + path(flap(204, 240), style["fold"])
    if key == "exploding-cat":
        return path(card(52, 16, 204, 240) + BURST + SLITS, style["card"]) + path(flap(204, 240), style["fold"])
    figure = style.get("figure")
    if key == "werewolf":
        body = ""
        if "card" in style:
            body = path(card(*NIGHT) + ("" if figure else WOLF_ON_CARD), style["card"])
        if figure:
            body += path(WOLF_ON_CARD, figure)
        return body + path(flap(NIGHT[2], NIGHT[3]), style["fold"])
    front = path(card(*FRONT_BOX) + ("" if figure else QUESTION), style["card"]) + path(flap(*FRONT_BOX[2:]), style["fold"])
    if figure:
        front += path(QUESTION, figure)
    return path(BACK_CARD, style["back"]) + f'<g transform="rotate({FRONT_TILT} {FRONT[0]} {FRONT[1]})">{front}</g>'


# ---------------------------------------------------------------------------------------------------------------------
# Compact cut, drawn on a 16 px grid (1 px = 16 units): heavier shapes, a bigger fold, fewer details.
SMALL_FLAP = poly([(160, 160), (224, 160), (160, 224)])


def small_mark(key, mono=None):
    game = GAMES[key]
    main, accent = mono or game["secondary"], mono or game["tertiary"]
    if key == "nine-lives":
        d = ("M32 16L80 48H176L224 16V144H144V240H56A24 24 0 0 1 32 216Z"
             + poly([(80, 56), (120, 56), (144, 80), (144, 120), (96, 240), (56, 240), (88, 168), (80, 168), (56, 144),
                     (56, 80)])
             + poly([(88, 88), (112, 88), (112, 136), (88, 136)]))
        return path(d, main) + path(SMALL_FLAP, accent)
    if key == "exploding-cat":
        d = ("M56 16H200A24 24 0 0 1 224 40V144H144V240H56A24 24 0 0 1 32 216V40A24 24 0 0 1 56 16Z"
             + poly([(64, 40), (104, 80), (152, 80), (192, 40), (192, 112), (168, 128), (192, 144), (144, 144),
                     (128, 208), (112, 160), (64, 176), (88, 128), (64, 112)]))
        return path(d, main) + path(SMALL_FLAP, accent)
    if key == "werewolf":
        # No card, ruff detail or fang: a thick crescent, one ear, a pointed muzzle over the open jaw, one eye.
        d = ("M164.6 32A96 96 0 1 0 164.6 192A84 84 0 0 1 112 190L176 152L160 144L200 120L204 100L160 108L224 40"
             "L196 32L148 72L112 44L96 100L72 161A84 84 0 0 1 164.6 32ZM126 88L152 82L144 102L130 102Z")
        return path(d, main) + path(poly([(176, 176), (240, 176), (176, 240)]), accent)
    front = ("M56 40H168A24 24 0 0 1 192 64V168H128V232H48A24 24 0 0 1 24 208V72A32 32 0 0 1 56 40Z")
    back = "M72 16H216A24 24 0 0 1 240 40V184A24 24 0 0 1 216 208H208V48A24 24 0 0 0 184 24H64Q66 16 72 16Z"
    hook = ("M56 100A48 48 0 0 1 152 100C152 132 120 136 120 156V160A16 16 0 0 1 88 160V152C88 124 120 120 120 100"
            "A16 16 0 0 0 88 100A16 16 0 0 1 56 100Z")
    dot = "M104 184A20 20 0 1 1 104 224A20 20 0 1 1 104 184Z"
    knocked = hook + dot if mono else ""
    body = path(back, mono or game["tertiary"]) + path(front + knocked, mono or game["secondary"])
    if not mono:
        body += path(hook + dot, game["tertiary"])
    return body + path(poly([(136, 176), (192, 176), (136, 232)]), mono or game["tertiary"])


def compact(key, mono=None):
    """mono is (tile, figure) for the black and white versions."""
    tile = mono[0] if mono else GAMES[key]["primary"]
    return svg(GAMES[key]["name"], path(TILE, tile) + small_mark(key, mono[1] if mono else None))


def app_icon(key, scale, background=TILE):
    game = GAMES[key]
    move = 128 - 128 * scale
    inner = f'<g transform="translate({move:.1f} {move:.1f}) scale({scale})">{mark(key, "reversed")}</g>'
    return svg(game["name"], path(background, game["primary"]) + inner)


# ---------------------------------------------------------------------------------------------------------------------
# Wordmarks: the constructed condensed capitals of docs/logo-flip7/build.py (100 units tall, stem 24, chamfer 14),
# with the letters these three names add (D, O, R, S, U, W) built the same way.
GLYPHS = {
    "A": (64, [[(17, 0), (47, 0), (64, 100), (40, 100), (37, 78), (27, 78), (24, 100), (0, 100)], [(30, 30), (34, 30), (35, 56), (29, 56)]]),
    "G": (60, [[(14, 0), (46, 0), (60, 14), (60, 32), (36, 32), (36, 22), (24, 22), (24, 78), (36, 78), (36, 62), (30, 62), (30, 42), (60, 42), (60, 86), (46, 100), (14, 100), (0, 86), (0, 14)]]),
    "P": (58, [[(0, 0), (44, 0), (58, 14), (58, 50), (44, 64), (24, 64), (24, 100), (0, 100)], [(24, 22), (34, 22), (34, 42), (24, 42)]]),
    "T": (56, [[(0, 0), (56, 0), (56, 22), (40, 22), (40, 100), (16, 100), (16, 22), (0, 22)]]),
    "X": (62, [[(0, 0), (25, 0), (31, 30), (37, 0), (62, 0), (44, 50), (62, 100), (37, 100), (31, 70), (25, 100), (0, 100), (18, 50)]]),
    "C": (60, [[(14, 0), (46, 0), (60, 14), (60, 34), (36, 34), (36, 22), (24, 22), (24, 78), (36, 78), (36, 66), (60, 66), (60, 86), (46, 100), (14, 100), (0, 86), (0, 14)]]),
    "D": (60, [[(0, 0), (46, 0), (60, 14), (60, 86), (46, 100), (0, 100)], [(24, 22), (36, 22), (36, 78), (24, 78)]]),
    "E": (52, [[(0, 0), (52, 0), (52, 22), (24, 22), (24, 39), (46, 39), (46, 61), (24, 61), (24, 78), (52, 78), (52, 100), (0, 100)]]),
    "F": (56, [[(0, 0), (56, 0), (56, 22), (24, 22), (24, 40), (50, 40), (50, 62), (24, 62), (24, 100), (0, 100)]]),
    "I": (24, [[(0, 0), (24, 0), (24, 100), (0, 100)]]),
    "L": (52, [[(0, 0), (24, 0), (24, 78), (52, 78), (52, 100), (0, 100)]]),
    "N": (62, [[(0, 0), (24, 0), (39, 50), (39, 0), (62, 0), (62, 100), (38, 100), (23, 50), (23, 100), (0, 100)]]),
    "O": (60, [[(14, 0), (46, 0), (60, 14), (60, 86), (46, 100), (14, 100), (0, 86), (0, 14)], [(24, 22), (36, 22), (36, 78), (24, 78)]]),
    "R": (60, [[(0, 0), (44, 0), (58, 14), (58, 48), (47, 59), (60, 100), (35, 100), (25, 64), (24, 64), (24, 100), (0, 100)], [(24, 22), (34, 22), (34, 42), (24, 42)]]),
    "S": (58, [[(14, 0), (44, 0), (58, 14), (58, 32), (34, 32), (34, 22), (24, 22), (24, 39), (44, 39), (58, 53), (58, 86), (44, 100), (14, 100), (0, 86), (0, 68), (24, 68), (24, 78), (34, 78), (34, 61), (14, 61), (0, 47), (0, 14)]]),
    "U": (60, [[(0, 0), (24, 0), (24, 78), (36, 78), (36, 0), (60, 0), (60, 86), (46, 100), (14, 100), (0, 86)]]),
    "V": (62, [[(0, 0), (24, 0), (31, 66), (38, 0), (62, 0), (45, 100), (17, 100)]]),
    "W": (88, [[(0, 0), (23, 0), (27, 62), (33, 0), (55, 0), (61, 62), (65, 0), (88, 0), (77, 100), (53, 100), (44, 34), (35, 100), (11, 100)]]),
}
GAP = 9


def natural_width(text):
    return sum(GLYPHS[c][0] for c in text) + GAP * (len(text) - 1)


def word(text, y, scale, colour):
    d, cursor = "", 0.0
    for letter in text:
        width, shapes = GLYPHS[letter]
        d += "".join(poly([(round(cursor + px * scale, 1), round(y + py * scale, 1)) for px, py in s]) for s in shapes)
        cursor += (width + GAP) * scale
    return path(d, colour)


def lockup(key, variant, ink):
    """Flip 7's structure: two lines justified to one width, then the symbol at the height of the lettering."""
    game = GAMES[key]
    width, gap = 320, 20
    first, second = (width / natural_width(line) for line in game["lines"])
    height = 100 * first + gap + 100 * second
    left, right, top, bottom = game["bounds"]
    s = height / (bottom - top)
    x = width + 34
    symbol = f'<g transform="translate({x - left * s:.1f} {-top * s:.1f}) scale({s:.4f})">{mark(key, variant)}</g>'
    letters = word(game["lines"][0], 0, first, ink) + word(game["lines"][1], 100 * first + gap, second, ink)
    return svg(game["name"], letters + symbol, round(x + (right - left) * s), round(height), sized=True)


# ---------------------------------------------------------------------------------------------------------------------
# Kit masters (docs/logo-games/kit/<game>/) and served SVGs (public/icons/<game>/).
def build_kit():
    for key, game in GAMES.items():
        kit, public = KIT / key, ICONS / key
        kit.mkdir(parents=True, exist_ok=True)
        name = game["name"]
        inks = {"colour": game["ink"], "reversed": "#F1F5F9" if key == "undercover" else game["secondary"],
                "black": "#000000", "white": "#FFFFFF"}
        for variant, ink in inks.items():
            (kit / f"symbol-{variant}.svg").write_text(svg(name, mark(key, variant)), encoding="utf-8")
            (kit / f"lockup-{variant}.svg").write_text(lockup(key, variant, ink), encoding="utf-8")
        (kit / "icon-large.svg").write_text(app_icon(key, 0.9), encoding="utf-8")
        (kit / "icon-apple.svg").write_text(app_icon(key, 0.84, FULL), encoding="utf-8")
        (kit / "icon-maskable.svg").write_text(app_icon(key, 0.69, FULL), encoding="utf-8")
        (kit / "compact.svg").write_text(compact(key), encoding="utf-8")
        (kit / "compact-black.svg").write_text(compact(key, ("#000000", "#FFFFFF")), encoding="utf-8")
        (kit / "compact-white.svg").write_text(compact(key, ("#FFFFFF", "#000000")), encoding="utf-8")
        (public / "icon.svg").write_text(compact(key), encoding="utf-8")
        (public / "logo.svg").write_text((kit / "lockup-colour.svg").read_text(encoding="utf-8"), encoding="utf-8")
        (public / "logo-dark.svg").write_text((kit / "lockup-reversed.svg").read_text(encoding="utf-8"), encoding="utf-8")


def renderer():
    sys.path.insert(0, str(Path.home() / ".claude" / "skills" / "logo-design" / "scripts"))
    from render_png import render, write_ico

    return render, write_ico


def build_rasters():
    render, write_ico = renderer()
    for key in GAMES:
        kit, public = KIT / key, ICONS / key
        for source, name, size in [("icon-large", "icon-192", 192), ("icon-large", "icon-512", 512),
                                   ("icon-apple", "apple-touch-icon", 180), ("icon-maskable", "maskable-512", 512)]:
            render(str(kit / f"{source}.svg"), str(public / f"{name}.png"), size, size)
        with tempfile.TemporaryDirectory() as tmp:
            pngs = []
            for source, size in [("compact", 16), ("compact", 32), ("icon-large", 48)]:
                pngs.append(str(Path(tmp) / f"{size}.png"))
                render(str(kit / f"{source}.svg"), pngs[-1], size, size)
            write_ico(pngs, str(public / "favicon.ico"))


# ---------------------------------------------------------------------------------------------------------------------
# The platform's own icon: the same folded card with a "P" cut out, in the PartyQuest green. No wordmark: the site
# header sets the name in Bricolage Grotesque beside it.
PQ_TILE, PQ_PAPER, PQ_FOLD = "#3c745d", "#f4f7f5", "#7dd3c0"
PQ_P = (poly([(88, 56), (152, 56), (176, 80), (176, 128), (152, 152), (124, 152), (124, 196), (88, 196)])
        + poly([(124, 88), (140, 88), (140, 120), (124, 120)]))
PQ_SMALL = ("M56 16H200A24 24 0 0 1 224 40V144H144V240H56A24 24 0 0 1 32 216V40A24 24 0 0 1 56 16Z"
            + poly([(64, 48), (160, 48), (176, 64), (176, 128), (160, 144), (112, 144), (112, 208), (64, 208)])
            + poly([(112, 80), (128, 80), (128, 112), (112, 112)]))


def build_platform(render, write_ico):
    public = ICONS / "partyquest"

    def large(scale, background=TILE):
        move = 128 - 128 * scale
        mark_ = path(card(52, 16, 204, 240) + PQ_P, PQ_PAPER) + path(flap(204, 240), PQ_FOLD)
        return svg("PartyQuest", path(background, PQ_TILE) + f'<g transform="translate({move:.1f} {move:.1f}) scale({scale})">{mark_}</g>')

    small = svg("PartyQuest", path(TILE, PQ_TILE) + path(PQ_SMALL, PQ_PAPER) + path(SMALL_FLAP, PQ_FOLD))
    (public / "icon.svg").write_text(small, encoding="utf-8")
    with tempfile.TemporaryDirectory() as tmp:
        for name, body in [("large", large(0.9)), ("apple", large(0.84, FULL)), ("maskable", large(0.69, FULL))]:
            (Path(tmp) / f"{name}.svg").write_text(body, encoding="utf-8")
        for source, name, size in [("large", "icon-192", 192), ("large", "icon-512", 512),
                                   ("apple", "apple-touch-icon", 180), ("maskable", "maskable-512", 512)]:
            render(str(Path(tmp) / f"{source}.svg"), str(public / f"{name}.png"), size, size)
        pngs = []
        for source, size in [(public / "icon.svg", 16), (public / "icon.svg", 32), (Path(tmp) / "large.svg", 48)]:
            pngs.append(str(Path(tmp) / f"{size}.png"))
            render(str(source), pngs[-1], size, size)
        write_ico(pngs, str(public / "favicon.ico"))


# ---------------------------------------------------------------------------------------------------------------------
# Preview sheets.
def place(source, x, y, width, height):
    """Nests an SVG file at a given box, keeping its aspect ratio."""
    text = Path(source).read_text(encoding="utf-8")
    head, rest = text.split(">", 1)
    view = head.split('viewBox="')[1].split('"')[0]
    return (f'<svg xmlns="http://www.w3.org/2000/svg" x="{x}" y="{y}" width="{width}" height="{height}" '
            f'viewBox="{view}" preserveAspectRatio="xMidYMid meet">{rest}')


def rect(x, y, width, height, colour):
    return f'<rect x="{x}" y="{y}" width="{width}" height="{height}" fill="{colour}"/>'


def build_preview(render):
    column, width = 460, 460 * len(GAMES)
    out = [rect(0, 0, width, 1000, "#F5F3EE"), rect(0, 390, width, 390, "#111318")]
    for index, key in enumerate(GAMES):
        kit, x = KIT / key, index * column + 30
        for top, lock in [(0, "lockup-colour"), (390, "lockup-reversed")]:
            out.append(place(kit / f"{lock}.svg", x, top + 24, 400, 150))
            out.append(place(kit / "icon-large.svg", x, top + 200, 170, 170))
            for offset, size in [(200, 96), (316, 64), (368, 32), (388, 16)]:
                if size == 96:
                    out.append(place(kit / "compact.svg", x + offset, top + 274, 96, 96))
                elif size == 64:
                    out.append(place(kit / "compact.svg", x + offset, top + 306, 64, 64))
                elif size == 32:
                    out.append(place(kit / "compact.svg", x + offset + 22, top + 338, 32, 32))
                else:
                    out.append(place(kit / "compact.svg", x + offset + 24, top + 312, 16, 16))
        # One colour: the silhouettes alone, then black and white on their grounds.
        out.append(place(kit / "symbol-black.svg", x, 800, 130, 130))
        out.append(rect(x + 140, 800, 130, 130, "#000000") + place(kit / "symbol-white.svg", x + 140, 800, 130, 130))
        out.append(place(kit / "compact-black.svg", x + 290, 800, 60, 60))
        out.append(place(kit / "compact-white.svg", x + 362, 800, 60, 60))
        out.append(place(kit / "lockup-black.svg", x + 290, 880, 132, 62))
    sheet = OUT / "_preview.svg"
    sheet.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 970" width="{width}" height="970">{"".join(out)}</svg>', encoding="utf-8")
    render(str(sheet), str(OUT / "preview.png"), width, 970)
    sheet.unlink()


def build_favicons(render):
    """All four games at 16, 32 and 128 px on a light and a dark tab bar, plus the real 16 px pixels enlarged."""
    keys = [*GAMES, "flip-7-vengeance", "partyquest"]
    out = [rect(0, 0, 420, 770, "#DEE1E6"), rect(420, 0, 420, 770, "#202124")]
    with tempfile.TemporaryDirectory() as tmp:
        for row, key in enumerate(keys):
            source = ICONS / key / "icon.svg"
            tiny = Path(tmp) / f"{key}.png"
            render(str(source), str(tiny), 16, 16)
            data = base64.b64encode(tiny.read_bytes()).decode()
            for left in (0, 420):
                y = 20 + row * 150
                out.append(place(source, left + 20, y, 16, 16) + place(source, left + 52, y, 32, 32)
                           + place(source, left + 100, y, 128, 128))
                out.append(f'<image x="{left + 260}" y="{y}" width="128" height="128" style="image-rendering:pixelated" '
                           f'href="data:image/png;base64,{data}"/>')
        sheet = OUT / "_favicons.svg"
        sheet.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 770" width="840" height="770">{"".join(out)}</svg>', encoding="utf-8")
        render(str(sheet), str(OUT / "favicons.png"), 840, 770)
        sheet.unlink()


build_kit()
build_rasters()
build_platform(*renderer())
build_preview(renderer()[0])
build_favicons(renderer()[0])
