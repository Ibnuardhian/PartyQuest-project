"""Builds the three Lucky 7 logo concepts (symbol + lockup) as path-only SVG. Run: python build.py"""
from pathlib import Path

OUT = Path(__file__).parent
INK = "#111111"


def poly(points):
    return "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in points) + "Z"


def svg(width, body, title):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 256"><title>{title}</title>{body}</svg>\n'


def path(d, evenodd=False):
    rule = ' fill-rule="evenodd"' if evenodd else ""
    return f'<path fill="{INK}"{rule} d="{d}"/>'


# A: a playing card with its 7 cut out and the bottom-right corner folded back (flap = the corner mirrored on the fold).
card = ("M72 16H184A20 20 0 0 1 204 36V180H144V240H72A20 20 0 0 1 52 220V36A20 20 0 0 1 72 16Z"
        + poly([(80, 52), (176, 52), (176, 86), (136, 176), (98, 176), (137, 86), (80, 86)]))
A = path(card, True) + path(poly([(152, 188), (204, 188), (152, 240)]))

# B: the same seven twice, dealt one after the other: a duplicate is what busts you.
seven = [(0, 0), (96, 0), (96, 29), (54, 125), (21, 125), (63, 29), (0, 29)]
B = "".join(path(poly([(x + dx, y + dy) for x, y in seven])) for dx, dy in [(29, 38), (131, 93)])


# C: one heavy seven, slashed, with the lower half knocked sideways.
def left(y):
    return 160 - (y - 90) * 0.577


def right(y):
    return 212 - (y - 84) * 0.577


def cross(edge, offset):
    y = 150.0
    for _ in range(40):
        y = offset - (edge(y) - 128) * 0.268
    return edge(y), y


ul, ur = cross(left, 142), cross(right, 142)
ll, lr = cross(left, 164), cross(right, 164)
top = [(30, 34), (212, 34), (212, 84), ur, ul, (160, 90), (30, 90)]
bottom = [(x + 16, y) for x, y in [ll, lr, (right(222), 222), (left(222), 222)]]
C = path(poly(top)) + path(poly(bottom))

# Constructed condensed capitals, 100 units tall.
GLYPHS = {
    "U": (60, [[(0, 0), (24, 0), (24, 78), (36, 78), (36, 0), (60, 0), (60, 86), (46, 100), (14, 100), (0, 86)]]),
    "K": (60, [[(0, 0), (24, 0), (24, 36), (36, 0), (60, 0), (43, 50), (60, 100), (36, 100), (24, 64), (24, 100), (0, 100)]]),
    "Y": (62, [[(0, 0), (25, 0), (31, 28), (37, 0), (62, 0), (43, 58), (43, 100), (19, 100), (19, 58)]]),
    "F": (56, [[(0, 0), (56, 0), (56, 22), (24, 22), (24, 40), (50, 40), (50, 62), (24, 62), (24, 100), (0, 100)]]),
    "L": (52, [[(0, 0), (24, 0), (24, 78), (52, 78), (52, 100), (0, 100)]]),
    "I": (24, [[(0, 0), (24, 0), (24, 100), (0, 100)]]),
    "P": (58, [[(0, 0), (44, 0), (58, 14), (58, 50), (44, 64), (24, 64), (24, 100), (0, 100)], [(24, 22), (34, 22), (34, 42), (24, 42)]]),
    "V": (62, [[(0, 0), (24, 0), (31, 66), (38, 0), (62, 0), (45, 100), (17, 100)]]),
    "E": (52, [[(0, 0), (52, 0), (52, 22), (24, 22), (24, 39), (46, 39), (46, 61), (24, 61), (24, 78), (52, 78), (52, 100), (0, 100)]]),
    "N": (62, [[(0, 0), (24, 0), (39, 50), (39, 0), (62, 0), (62, 100), (38, 100), (23, 50), (23, 100), (0, 100)]]),
    "G": (60, [[(14, 0), (46, 0), (60, 14), (60, 32), (36, 32), (36, 22), (24, 22), (24, 78), (36, 78), (36, 62), (30, 62), (30, 42), (60, 42), (60, 86), (46, 100), (14, 100), (0, 86), (0, 14)]]),
    "A": (64, [[(17, 0), (47, 0), (64, 100), (40, 100), (37, 78), (27, 78), (24, 100), (0, 100)], [(30, 30), (34, 30), (35, 56), (29, 56)]]),
    "C": (60, [[(14, 0), (46, 0), (60, 14), (60, 34), (36, 34), (36, 22), (24, 22), (24, 78), (36, 78), (36, 66), (60, 66), (60, 86), (46, 100), (14, 100), (0, 86), (0, 14)]]),
}


def word(text, x, y, scale, gap):
    parts, cursor = [], x
    for letter in text:
        width, shapes = GLYPHS[letter]
        parts.append(path("".join(poly([(cursor + px * scale, y + py * scale) for px, py in s]) for s in shapes), True))
        cursor += (width + gap) * scale
    return "".join(parts), cursor - gap * scale


def lockup(symbol):
    text, end = word("LUCKY", 0, 34, 2, 9)
    x = end + 26
    return text + f'<g transform="translate({x:.1f} 4) scale(.97)">{symbol}</g>', int(x + 250)


for key, symbol, name in [("a", A, "Sudut Terlipat"), ("b", B, "Tujuh Kembar"), ("c", C, "Tebasan")]:
    (OUT / f"{key}-symbol.svg").write_text(svg(256, symbol, f"Lucky 7: {name}"), encoding="utf-8")
    body, width = lockup(symbol)
    (OUT / f"{key}-lockup.svg").write_text(svg(width, body, f"Lucky 7, {name}"), encoding="utf-8")


# ---------------------------------------------------------------------------------------------------------------------
# Production kit for the chosen concept, A "Sudut Terlipat". Masters go to kit/, served copies to
# public/icons/lucky-7/. Colours are the landing page palette (landing.css).
NAVY, CREAM, YELLOW, CORAL = "#172B50", "#FFF2D5", "#FFD447", "#F06452"
KIT = OUT / "kit"
PUBLIC = OUT.parent.parent / "public" / "icons" / "lucky-7"
NAME = "Lucky 7"

CARD = card
FLAP = poly([(152, 188), (204, 188), (152, 240)])


def fill(d, colour, evenodd=False):
    return path(d, evenodd).replace(INK, colour)


def symbol(card_colour, flap_colour):
    return fill(CARD, card_colour, True) + fill(FLAP, flap_colour)


def brand_lockup(ink, flap_colour):
    """The approved lockup: one line of lettering, the card matched to its height (y 34 to 234)."""
    text, end = word("LUCKY", 0, 34, 2, 9)
    s = 200 / 224
    x = end + 26
    mark = f'<g transform="translate({x - 52 * s:.1f} {34 - 16 * s:.1f}) scale({s:.3f})">{symbol(ink, flap_colour)}</g>'
    body = text.replace(INK, ink) + mark
    width, height = x + 152 * s, 200
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 34 {width:.0f} {height:.0f}" '
            f'width="{width:.0f}" height="{height:.0f}"><title>{NAME}</title>{body}</svg>\n')


# The platform's tile: rounded, with the smaller bottom-left corner.
TILE = "M56 0H200A56 56 0 0 1 256 56V200A56 56 0 0 1 200 256H18A18 18 0 0 1 0 238V56A56 56 0 0 1 56 0Z"


def icon(scale, background=TILE):
    """Large sizes: the master geometry, reversed on navy, centred on the card's own centre."""
    mark = f'<g transform="translate({128 - 128 * scale:.1f} {128 - 128 * scale:.1f}) scale({scale})">{symbol(CREAM, YELLOW)}</g>'
    return svg(256, fill(background, NAVY) + mark, NAME)


# Small cut, drawn on a 16 px grid (1 px = 16 units) so the fold survives a browser tab: a 6 px notch, a 4 px flap and
# a 1 px gap, a heavier 7, and no more card margin than it takes to separate the card from the tile.
SMALL_CARD = ("M56 16H200A24 24 0 0 1 224 40V144H144V240H56A24 24 0 0 1 32 216V40A24 24 0 0 1 56 16Z"
              + poly([(64, 48), (192, 48), (192, 80), (124, 192), (76, 192), (132, 88), (64, 88)]))
SMALL_FLAP = poly([(160, 160), (224, 160), (160, 224)])
SMALL = svg(256, fill(TILE, NAVY) + fill(SMALL_CARD, CREAM, True) + fill(SMALL_FLAP, YELLOW), NAME)
FULL = "M0 0H256V256H0Z"


def build_kit():
    KIT.mkdir(exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    for key, card_colour, flap_colour in [("colour", NAVY, CORAL), ("reversed", CREAM, YELLOW),
                                          ("black", "#000000", "#000000"), ("white", "#FFFFFF", "#FFFFFF")]:
        (KIT / f"symbol-{key}.svg").write_text(svg(256, symbol(card_colour, flap_colour), NAME), encoding="utf-8")
        (KIT / f"lockup-{key}.svg").write_text(brand_lockup(card_colour, flap_colour), encoding="utf-8")
    (KIT / "icon-large.svg").write_text(icon(0.9), encoding="utf-8")
    (KIT / "icon-apple.svg").write_text(icon(0.84, FULL), encoding="utf-8")
    (KIT / "icon-maskable.svg").write_text(icon(0.72, FULL), encoding="utf-8")
    (PUBLIC / "icon.svg").write_text(SMALL, encoding="utf-8")
    (PUBLIC / "logo.svg").write_text(brand_lockup(NAVY, CORAL), encoding="utf-8")
    (PUBLIC / "logo-card.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="52 16 152 224" width="152" height="224"><title>{NAME}</title>'
        f'{fill("M72 16H184A20 20 0 0 1 204 36V180H144V240H72A20 20 0 0 1 52 220V36A20 20 0 0 1 72 16Z", CREAM)}'
        f'{fill(poly([(80, 52), (176, 52), (176, 86), (136, 176), (98, 176), (137, 86), (80, 86)]), NAVY)}'
        f'{fill(FLAP, CORAL)}</svg>\n', encoding="utf-8")


def build_rasters():
    """PNGs and favicon.ico. Needs the logo-design skill's renderer (headless Chrome)."""
    import sys
    import tempfile

    sys.path.insert(0, str(Path.home() / ".claude" / "skills" / "logo-design" / "scripts"))
    from render_png import render, write_ico

    for source, name, size in [("icon-large", "icon-192", 192), ("icon-large", "icon-512", 512),
                               ("icon-apple", "apple-touch-icon", 180), ("icon-maskable", "maskable-512", 512)]:
        render(str(KIT / f"{source}.svg"), str(PUBLIC / f"{name}.png"), size, size)
    with tempfile.TemporaryDirectory() as tmp:
        pngs = []
        for source, size in [(PUBLIC / "icon.svg", 16), (PUBLIC / "icon.svg", 32), (KIT / "icon-large.svg", 48)]:
            pngs.append(str(Path(tmp) / f"{size}.png"))
            render(str(source), pngs[-1], size, size)
        write_ico(pngs, str(PUBLIC / "favicon.ico"))


build_kit()
if "--vectors" not in __import__("sys").argv:
    build_rasters()
