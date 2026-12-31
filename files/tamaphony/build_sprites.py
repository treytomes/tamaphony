#!/usr/bin/env python3
"""Build the Tamaphony simulator sprite set.

Input:
  rules.json              facts and IF-THEN rules (the knowledge base)

Outputs (next to this script):
  sprites/<id>.svg        16x16 pixel-art SVG sprites, transparent background
  manifest.json           names, stages and the full evolution tree
  evolution-chart.svg     one-page evolution chart poster (3 lineage panels)
  rules.js                browser copy of rules.json for lcd-demo.html
  preview.png             9-column contact sheet (for quick visual checks)
  icons/*.png             PWA install icons (192/512 px, maskable, Apple touch)
  lcd-demo.html           sprite picker options are refreshed between markers,
                          keeping the standalone demo in sync with the sprites

Tree shape per lineage (egg):
  1 baby
    -> 3 children   (baby care grade: good / mixed / poor)
         -> 3 teens each = 9 teens   (child care grade)
              -> 3 adults each = 27 adults   (teen care grade)

IDs encode the care route:
  child-<lineage>-<g1>
  teen-<lineage>-<g1>-<g2>
  adult-<lineage>-<g1>-<g2>-<g3>
"""
import itertools
import json
import os
import re
import struct
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
SPRITE_DIR = os.path.join(HERE, "sprites")
ICON_DIR = os.path.join(HERE, "icons")

with open(os.path.join(HERE, "rules.json")) as _rules_file:
    RULES = json.load(_rules_file)
FACTS = RULES["facts"]

PALETTE = {
    "k": "#2b2f3a",  # ink / outline
    "w": "#fff8ec",  # cream white
    "c": "#ffc2c8",  # blush
    "y": "#ffd34d", "Y": "#e9a92c",  # gold
    "o": "#f9a85c", "O": "#db7a3a",  # orange
    "g": "#8bd882", "G": "#4fa35c",  # green
    "m": "#d9f2c4",  # mint
    "b": "#7cc0f2", "B": "#4a88cf",  # blue
    "i": "#5a6fc4", "I": "#3f4fa0",  # indigo
    "p": "#f7a8c8", "P": "#d76fa3",  # pink
    "u": "#b79cf7", "U": "#8466d6",  # purple
    "s": "#cfd6e0", "S": "#93a0b4",  # grey
    "r": "#ef6b6b", "R": "#b84141",  # red
    "t": "#5ecfc0",  # teal
    "v": "#93a67a", "V": "#5f7048",  # moss green
    # lineage colors used by generated variants
    "1": "#ffd34d", "2": "#f29b45",  # dawn: gold / orange
    "3": "#8bd882", "4": "#4fa35c",  # moss: green / dark green
    "5": "#7cc0f2", "6": "#5a6fc4",  # star: sky blue / indigo
}

LINEAGES = {
    "dawn": {"X": "1", "Z": "2", "baby_name": "Ember"},
    "moss": {"X": "3", "Z": "4", "baby_name": "Sprout"},
    "star": {"X": "5", "Z": "6", "baby_name": "Twinkle"},
}
for _lin, _lineage_facts in FACTS["lineages"].items():
    LINEAGES[_lin].update({
        "label": _lineage_facts["label"],
        "tone": _lineage_facts["tone"],
        "egg": _lineage_facts["egg"],
        "baby": _lineage_facts["baby"],
    })

GRADES = FACTS["grades"]["scale"]
STAGE_DEPTH = {"child": 1, "teen": 2, "adult": 3}   # care grades in the route

CHILD_NAMES = {
    "dawn": {"good": "Sunny", "mixed": "Drowsy", "poor": "Grumpy"},
    "moss": {"good": "Bloom", "mixed": "Wilty", "poor": "Thorn"},
    "star": {"good": "Comet", "mixed": "Daze", "poor": "Pout"},
}

# Every child (lineage + baby-care grade) has 3 teens (child-care grade).
TEEN_NAMES = {
    "dawn": {
        "good": {"good": "Cheer", "mixed": "Moody", "poor": "Scruff"},
        "mixed": {"good": "Dusky", "mixed": "Yawny", "poor": "Cranky"},
        "poor": {"good": "Plucky", "mixed": "Grumbly", "poor": "Snappy"},
    },
    "moss": {
        "good": {"good": "Breezy", "mixed": "Gloomy", "poor": "Bramble"},
        "mixed": {"good": "Dewy", "mixed": "Droopy", "poor": "Prickly"},
        "poor": {"good": "Sprig", "mixed": "Soggy", "poor": "Tangled"},
    },
    "star": {
        "good": {"good": "Nova", "mixed": "Lunar", "poor": "Rascal"},
        "mixed": {"good": "Starry", "mixed": "Wispy", "poor": "Tizzy"},
        "poor": {"good": "Shimmer", "mixed": "Flicker", "poor": "Tantrum"},
    },
}

# Every teen has 3 adults: "<teen name> <adult root for the teen-care grade>".
ADULT_ROOTS = {
    "dawn": {"good": "Aurora", "mixed": "Napper", "poor": "Gremlin"},
    "moss": {"good": "Blossom", "mixed": "Cozy", "poor": "Boglin"},
    "star": {"good": "Celest", "mixed": "Dozy", "poor": "Imp"},
}

# Each growing stage teaches one named trait, based on that stage's care grade.
# The trait table lives in rules.json; lcd-demo.html reads the same facts at runtime.
TRAITS = FACTS["traits"]

# --------------------------------------------------------------------------
# hand-drawn sprites (eggs, babies, secret adult, states)
# --------------------------------------------------------------------------
LITERAL = [
    dict(id="egg-dawn", name="Dawn Egg", stage="egg", rows=[
        "................",
        "................",
        "................",
        "......kkkk......",
        ".....kwwwwk.....",
        "....kwyoowwk....",
        "...kwyoowwwwk...",
        "...kwoooowwwk...",
        "..kwwooowwwwwk..",
        "..kwwwwwooywwk..",
        "..kwwwwwooywwk..",
        "..kwoowwwwwwwk..",
        "...koyowwwwwk...",
        "...kwooowwwwk...",
        "....kwwywwwk....",
        ".....kkkkkk.....",
    ]),
    dict(id="egg-moss", name="Moss Egg", stage="egg", rows=[
        "................",
        "................",
        "................",
        "......kkkk......",
        ".....kmmmmk.....",
        "....kmgggmmk....",
        "...kmmggmmmmk...",
        "...kmgggmmmmk...",
        "..kmmgggmmmmmk..",
        "..kmmmmmmggmmk..",
        "..kmmmmmmggmmk..",
        "..kmmggmmmmmmk..",
        "...kmgggmmmmk...",
        "...kmmggmmmmk...",
        "....kmggmmmk....",
        ".....kkkkkk.....",
    ]),
    dict(id="egg-star", name="Star Egg", stage="egg", rows=[
        "................",
        "................",
        "................",
        "......kkkk......",
        ".....kiiiik.....",
        "....kiiwiiik....",
        "...kiiwwiiiik...",
        "...kiwwwwiiik...",
        "..kiiiiiiwiiik..",
        "..kiiiiiwwwwik..",
        "..kiiiiiiwiiik..",
        "..kiiwiiiiiik...",
        "...kiiiiiiiik...",
        "...kiiiiwiiik...",
        "....kiiiiiik....",
        ".....kkkkkk.....",
    ]),
    dict(id="baby-ember", name="Ember", stage="baby", rows=[
        "................",
        ".......oo.......",
        "......kook......",
        ".....kyyyyk.....",
        "...kyyyyyyyyk...",
        "..kyyyyyyyyyyk..",
        "..kyyyyyyyyyyk..",
        "..kyyyyyyyyyyk..",
        "..kykkkyykkkyk..",
        "..kykwkyykwkyk..",
        "..kykkkyykkkyk..",
        "..kyccyyyyccyk..",
        "..kyyykkkkyyyk..",
        "..kyyyyyyyyyyk..",
        "...kyyyyyyyyk...",
        "....kyyyyyyk....",
    ]),
    dict(id="baby-sprout", name="Sprout", stage="baby", rows=[
        "................",
        "................",
        ".......kk.......",
        "......kGGk......",
        ".....kGGggk.....",
        ".....kggggk.....",
        "...kggggggggk...",
        "..kggggggggggk..",
        "..kgkkkggkkkgk..",
        "..kgkwkggkwkgk..",
        "..kgkkkggkkkgk..",
        "..kgccggggccgk..",
        "..kggggkkggggk..",
        "..kggggggggggk..",
        "...kggggggggk...",
        "....kggggggk....",
    ]),
    dict(id="baby-twinkle", name="Twinkle", stage="baby", rows=[
        "................",
        ".......yy.......",
        "......yyyy......",
        ".......yy.......",
        ".......BB.......",
        ".....kbbbbk.....",
        "...kbbbbbbbbk...",
        "..kbbbbbbbbbbk..",
        "..kbkkkbbkkkbk..",
        "..kbkwkbbkwkbk..",
        "..kbkkkbbkkkbk..",
        "..kbccbbbbccbk..",
        "..kbbbbkkbbbbk..",
        "..kbbbbbbbbbbk..",
        "...kbbbbbbbbk...",
        "....kbbbbbbk....",
    ]),
    dict(id="adult-monarch", name="Monarch", stage="adult", lineage="secret", rows=[
        "................",
        "....y..yy..y....",
        "...kyyyrryyyk...",
        "....kkkkkkkk....",
        "...kUUUUUUUUk...",
        "..kUUUUUUUUUUk..",
        "..kUkkkUUkkkUk..",
        "..kUkwkUUkwkUk..",
        "..kUkkkUUkkkUk..",
        "..kUUUUkkUUUUk..",
        ".kRrUUUUUUUUrRk.",
        ".kRrUUUyyUUUrRk.",
        ".kRrUUUyyUUUrRk.",
        ".kRrUUUUUUUUrRk.",
        "..kRrUUUUUUrRk..",
        "...kk.kkkk.kk...",
    ]),
    dict(id="state-sick", name="Sick", stage="state", rows=[
        "................",
        "......kkkk......",
        ".....kwwwwk.....",
        ".....kwrrwk.....",
        ".....kwrrwk.kk..",
        ".....kwrrwk.....",
        ".....kwrrwk.kk..",
        ".....kwrrwk.....",
        ".....kwrrwk.kk..",
        ".....kwrrwk.....",
        ".....kwrrwk.....",
        "....kwwrrwwk....",
        "....kwrrrrwk....",
        "....kwrrrrwk....",
        ".....kwrrwk.....",
        "......kkkk......",
    ]),
    dict(id="state-angel", name="Angel", stage="state", rows=[
        "...yyyyyyyyyy...",
        "................",
        ".....kkkkkk.....",
        "....kwwwwwwk....",
        "...kwwwwwwwwk...",
        ".wwkwwwwwwwwkww.",
        "wwwkwkkwwkkwkwww",
        "wwwkwwwwwwwwkwww",
        ".swkwcwkkwcwkws.",
        "..skwwwwwwwwks..",
        "...kwwwwwwwwk...",
        "...kwwwwwwwwk...",
        "...kwwwwwwwwk...",
        "..kwwwwwwwwwwk..",
        "..kwwwwwwwwwwk..",
        "...kkkkkkkkkk...",
    ]),
]

# --------------------------------------------------------------------------
# templates for the lineage variants ("X" = lineage main, "Z" = lineage shade)
# Every child/teen/adult template keeps the top-left 3x3 and top-right 3x3
# corners free so route badges can be stamped there.
# --------------------------------------------------------------------------
CHILD_GOOD = [
    "................",
    "{T1}",
    "{T2}",
    "....kkkkkkkk....",
    "...kXXXXXXXXk...",
    "..kXXXXXXXXXXk..",
    "..kXXXXXXXXXXk..",
    "..kXXXXXXXXXXk..",
    "..kXkkkXXkkkXk..",
    "..kXkwkXXkwkXk..",
    "..kXkkkXXkkkXk..",
    "..kXccXXXXccXk..",
    "..kXXXkkkkXXXk..",
    "..kXXXXXXXXXXk..",
    "...kXXXXXXXXk...",
    "...ZZ.kkkk.ZZ...",
]
GOOD_HEAD = {
    "dawn": (".......ZZ.......", "......kZZk......"),
    "moss": (".....ZZ..ZZ.....", "......kZZk......"),
    "star": (".......yy.......", "......yyyy......"),
}

CHILD_MIXED = [
    ".......kwwk.....",
    "......kZZZZZk...",
    ".....kZZZZZZk...",
    "....kZZZZZZZZk..",
    "...kwwwwwwwwk...",
    "...kXXXXXXXXk...",
    "..kXXXXXXXXXXk..",
    "..kXXXXXXXXXXk..",
    "..kXkkkXXkkkXk..",
    "..kXXXXXXXXXXk..",
    "..kXccXXXXccXk..",
    "..kXXXkkkkXXXk..",
    "..kXXXXXXXXXXk..",
    "...kXXXXXXXXk...",
    "....kXXXXXXk....",
    "....kk.kkk.kk...",
]

CHILD_POOR = [
    "................",
    "................",
    ".....Z.ZZ.Z.....",
    "...kXXXXXXXXk...",
    "..kXXXXXXXXXXk..",
    "..kXXXXXXXXXXk..",
    "..kXXXXXXXXXXk..",
    "..kXkXXXXXXkXk..",
    "..kXkkXXXXkkXk..",
    "..kXkkXXXXkkXk..",
    "..kXXXXXXXXXXk..",
    "..kXccXXXXccXk..",
    "..kXXXkkkkXXXk..",
    "..kXXXXXXXXXXk..",
    "...kXXXXXXXXk...",
    "....kk.kkk.kk...",
]

TEEN_GOOD = [
    "....kk....kk....",
    "...kXXk..kXXk...",
    "...kXXk..kXXk...",
    "...kZZk..kZZk...",
    "....kkkkkkkk....",
    "...kXXXXXXXXk...",
    "..kXXXXXXXXXXk..",
    "..kXXXXXXXXXXk..",
    "..kXkkkXXkkkXk..",
    "..kXkwkXXkwkXk..",
    "..kXkkkXXkkkXk..",
    "..kXccXXXXccXk..",
    "..kXXXkkkkXXXk..",
    "..kXXXXXXXXXXk..",
    "...kXXXXXXXXk...",
    "....kXXXXXXk....",
]

TEEN_MIXED = [
    "................",
    "................",
    ".....kkkkkk.....",
    "....kZZZZZZk....",
    "...kZZZZZZZZk...",
    "..kZZZZZZZZZZk..",
    "..kZZZZZZZZZZk..",
    "..kXXZZZZZZZZk..",
    "..kXkkkXXZZZZk..",
    "..kXkwkXXZZZZk..",
    "..kXkkkXXZZZZk..",
    "..kXccXXXXccXk..",
    "..kXXXkkkkXXXk..",
    "..kXXXXXXXXXXk..",
    "...kXXXXXXXXk...",
    "....kk.kkk.kk...",
]

TEEN_POOR = [
    "................",
    ".....Z.ZZ.Z.....",
    "...kZZXXXXZZk...",
    "..kXXXXXXXXXXk..",
    "..kXXXXXXXXXXk..",
    ".kXXXXXXXXXXXXk.",
    ".kXXXXXXXXXXXXk.",
    ".kXXkkkXXkkkXXk.",
    ".kXXkwkXXkwkXXk.",
    ".kXXkkkXXkkkXXk.",
    ".kXXccXXXXccXXk.",
    ".kXXXXkkkkXXXXk.",
    "..kXXXXXwXXXXk..",
    "..kXXXXXXXXXXk..",
    "...kXXXXXXXXk...",
    "...kk.kkkk.kk...",
]

ADULT_GOOD = [
    "....ww....ww....",
    "....ZZ....ZZ....",
    ".....ZZ..ZZ.....",
    "......ZZZZ......",
    "....kkkkkkkk....",
    "...kXXXwwXXXk...",
    "..kXXXXXXXXXXk..",
    "..kXXXXXXXXXXk..",
    "..kXkkkXXkkkXk..",
    "..kXkwkXXkwkXk..",
    "..kXkkkXXkkkXk..",
    "..kXccXXXXccXk..",
    "..kXXXXkkXXXXk..",
    "..kXXXXXXXXXXk..",
    "...kXXXXXXXXk...",
    "....kXXXXXXk....",
]

ADULT_MIXED = [
    "................",
    "................",
    "................",
    "................",
    "....kkkkkkkk....",
    "...kwwXXXXwwk...",
    "..kXXXXXXXXXXk..",
    "..kXXXXXXXXXXk..",
    "..kXkkkXXkkkXk..",
    "..kXccXkkXccXk..",
    "..kXXXwwwXXXXk..",
    "..kXXwwXXXXXXk..",
    "..kXXXwwwXXXXk..",
    "...kXXXXXXXXk...",
    "....kXXXXXXk....",
    "....kk.kkk.kk...",
]

ADULT_POOR = [
    "................",
    "................",
    "...kk......kk...",
    "...kXZk..kXZk...",
    "....kkkkkkkk....",
    "...kXXXXXXXXk...",
    "..kXXXXXXXXXXk..",
    "..kXkkkXXkkkXk..",
    "..kXwkwXXwkwXk..",
    "..kXkkkXXkkkXk..",
    "..kXccXXXXccXk..",
    "..kXkwwkkwwkXk..",
    "..kXXXXXXXXXXk..",
    "..kXXXXXXXXXXk..",
    "...kXXXXXXXXk...",
    "...kk.kkkk.kk...",
]

STAGE_TEMPLATES = {
    "child": {"good": CHILD_GOOD, "mixed": CHILD_MIXED, "poor": CHILD_POOR},
    "teen": {"good": TEEN_GOOD, "mixed": TEEN_MIXED, "poor": TEEN_POOR},
    "adult": {"good": ADULT_GOOD, "mixed": ADULT_MIXED, "poor": ADULT_POOR},
}

# Route badges: stamped in the top-left corner (baby care grade) and, for
# adults, the top-right corner (child care grade).
BADGES = {
    "good": [".y.", "yyy", ".y."],    # gold star
    "mixed": ["p.p", "ppp", ".p."],   # pink heart
    "poor": ["..r", ".rr", "r.."],    # red bolt
}
BADGE_POS = [(0, 0), (13, 0)]


def form_id(stage, lineage, path):
    """ID for a form at stage with the care-grade route that led to it."""
    return "-".join([stage, lineage, *path])


def form_name(stage, lineage, path):
    if stage == "child":
        return CHILD_NAMES[lineage][path[0]]
    if stage == "teen":
        return TEEN_NAMES[lineage][path[0]][path[1]]
    return f"{TEEN_NAMES[lineage][path[0]][path[1]]} {ADULT_ROOTS[lineage][path[2]]}"


def expand_rows(rows, x_key, z_key):
    return [r.replace("X", x_key).replace("Z", z_key) for r in rows]


def stamp_badge(rows, grade, corner):
    bx, by = BADGE_POS[corner]
    grid = [list(r) for r in rows]
    for dy, line in enumerate(BADGES[grade]):
        for dx, ch in enumerate(line):
            if ch != ".":
                grid[by + dy][bx + dx] = ch
    return ["".join(r) for r in grid]


def build_sprites():
    out = []
    for sp in LITERAL:
        if sp["stage"] == "egg":
            out.append(sp)
    for sp in LITERAL:
        if sp["stage"] == "baby":
            out.append(sp)
    for stage in ("child", "teen", "adult"):
        for lin, cfg in LINEAGES.items():
            for path in itertools.product(GRADES, repeat=STAGE_DEPTH[stage]):
                current = path[-1]
                rows = list(STAGE_TEMPLATES[stage][current])
                if stage == "child" and current == "good":
                    t1, t2 = GOOD_HEAD[lin]
                    rows = [r.replace("{T1}", t1).replace("{T2}", t2) for r in rows]
                rows = expand_rows(rows, cfg["X"], cfg["Z"])
                if stage == "teen":
                    rows = stamp_badge(rows, path[0], 0)       # baby care grade
                elif stage == "adult":
                    rows = stamp_badge(rows, path[0], 0)       # baby care grade
                    rows = stamp_badge(rows, path[1], 1)       # child care grade
                out.append(dict(
                    id=form_id(stage, lin, path),
                    name=form_name(stage, lin, path),
                    stage=stage,
                    lineage=lin,
                    grade=current,
                    path=list(path),
                    rows=rows,
                ))
    for sp in LITERAL:
        if sp["stage"] in ("adult", "state"):
            out.append(sp)
    return out


SPRITES = build_sprites()


# --------------------------------------------------------------------------
# validation
# --------------------------------------------------------------------------
def validate():
    errors = []
    ids = set()
    names = {}
    picture = {}
    for sp in SPRITES:
        sid = sp["id"]
        if sid in ids:
            errors.append(f"{sid}: duplicate id")
        ids.add(sid)
        if sp["name"] in names:
            errors.append(f"{sid}: name {sp['name']!r} already used by {names[sp['name']]}")
        names[sp["name"]] = sid
        rows = sp["rows"]
        if len(rows) != 16:
            errors.append(f"{sid}: {len(rows)} rows (need 16)")
        for i, r in enumerate(rows):
            if len(r) != 16:
                errors.append(f"{sid}: row {i} has {len(r)} chars (need 16): {r!r}")
            for ch in r:
                if ch != "." and ch not in PALETTE:
                    errors.append(f"{sid}: row {i} unknown colour {ch!r}")
        key = tuple(rows)
        if key in picture:
            errors.append(f"{sid}: same pixels as {picture[key]}")
        picture[key] = sid

    def count(stage, lineage=None):
        return sum(1 for sp in SPRITES if sp["stage"] == stage and
                   (lineage is None or sp.get("lineage") == lineage))

    if count("egg") != 3:
        errors.append(f"egg count {count('egg')} != 3")
    if count("baby") != 3:
        errors.append(f"baby count {count('baby')} != 3")
    for lin in LINEAGES:
        if count("child", lin) != 3:
            errors.append(f"{lin}: child count {count('child', lin)} != 3")
        if count("teen", lin) != 9:
            errors.append(f"{lin}: teen count {count('teen', lin)} != 9")
        if count("adult", lin) != 27:
            errors.append(f"{lin}: adult count {count('adult', lin)} != 27")

    # Every generated stage must branch 3 ways from every parent.
    for sp in SPRITES:
        stage, path = sp["stage"], sp.get("path")
        if stage == "child":
            kids = [s["id"] for s in SPRITES if s["stage"] == "teen" and
                    s["lineage"] == sp["lineage"] and s["path"][0] == path[0]]
            if len(kids) != 3:
                errors.append(f"{sp['id']}: {len(kids)} teens (need 3)")
        elif stage == "teen":
            kids = [s["id"] for s in SPRITES if s["stage"] == "adult" and
                    s.get("lineage") == sp["lineage"] and s.get("path", [])[:2] == path]
            if len(kids) != 3:
                errors.append(f"{sp['id']}: {len(kids)} adults (need 3)")
    if errors:
        raise SystemExit("SPRITE ERRORS:\n" + "\n".join(errors))


# --------------------------------------------------------------------------
# SVG helpers
# --------------------------------------------------------------------------
def runs(rows):
    """Merge horizontal runs: yields (x, y, width, colour_key)."""
    for y, row in enumerate(rows):
        x = 0
        while x < len(row):
            ch = row[x]
            if ch == ".":
                x += 1
                continue
            w = 1
            while x + w < len(row) and row[x + w] == ch:
                w += 1
            yield x, y, w, ch
            x += w


def rects_svg(rows, indent="  "):
    out = []
    for x, y, w, ch in runs(rows):
        out.append(f'{indent}<rect x="{x}" y="{y}" width="{w}" height="1" fill="{PALETTE[ch]}"/>')
    return "\n".join(out)


def write_sprite(sp):
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="128" height="128" '
        'shape-rendering="crispEdges" role="img" aria-label="' + sp["name"] + '">\n'
        f'  <title>{sp["name"]}</title>\n'
        + rects_svg(sp["rows"]) + "\n</svg>\n"
    )
    with open(os.path.join(SPRITE_DIR, sp["id"] + ".svg"), "w") as f:
        f.write(svg)


def sprite_group(sp, x, y, px, extra=""):
    """Embed a sprite at pixel position (x, y) with size px*px."""
    scale = px / 16.0
    body = "".join(
        f'<rect x="{rx}" y="{ry}" width="{rw}" height="1" fill="{PALETTE[ch]}"/>'
        for rx, ry, rw, ch in runs(sp["rows"])
    )
    return (
        f'<g transform="translate({x} {y}) scale({scale})" shape-rendering="crispEdges"{extra}>'
        f"{body}</g>"
    )


def harrow(x1, x2, y, color="#8b93a1", dash=False, width=2.5, head=9):
    """Horizontal arrow from x1 to x2 (arrow tip at x2)."""
    d = ' stroke-dasharray="6 5"' if dash else ""
    return (
        f'<line x1="{x1}" y1="{y}" x2="{x2 - head + 1}" y2="{y}" stroke="{color}" '
        f'stroke-width="{width}"{d}/>'
        f'<path d="M{x2} {y} l-{head} -5.5 v11 z" fill="{color}"/>'
    )


# --------------------------------------------------------------------------
# evolution chart poster (three lineage panels, full 3-way tree)
# --------------------------------------------------------------------------
GRADE_SHORT = {"good": "good", "mixed": "mixed", "poor": "poor"}
GRADE_COLORS = {"good": "#3f8f4f", "mixed": "#c98a1f", "poor": "#b84141"}


def build_chart():
    by_key = {
        (sp["stage"], sp.get("lineage"), tuple(sp.get("path", []))): sp
        for sp in SPRITES if sp["stage"] in ("child", "teen", "adult") and sp.get("path")
    }
    by_id = {sp["id"]: sp for sp in SPRITES}
    W, H = 1440, 1608
    FONT = "ui-monospace, 'SFMono-Regular', Menlo, Consolas, 'DejaVu Sans Mono', monospace"
    INK = "#2b2f3a"
    PANEL_W, PANEL_H, PANEL_TOP = 436, 1232, 136
    PX = [48, 502, 956]
    CARD = "#fbf8ee"
    MUTED = "#6b7280"
    LINE = "#c9c1ad"

    p = []
    p.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
             f'font-family="{FONT}">')
    p.append(f'<rect width="{W}" height="{H}" fill="#f4f0e4"/>')
    p.append(f'<rect x="0" y="0" width="{W}" height="8" fill="{INK}"/>')

    # title + legend
    p.append(f'<text x="48" y="58" font-size="31" font-weight="700" fill="{INK}" letter-spacing="1">'
             f'TAMAPHONY SIMULATOR</text>')
    p.append(f'<text x="48" y="86" font-size="14.5" fill="{MUTED}">Evolution chart · 3 lineages · '
             f'1 egg → 3 children → 9 teens → 27 adults per lineage · 81 adults in all · 1 secret</text>')
    lx = 48
    p.append(f'<text x="{lx}" y="113" font-size="11.5" font-weight="700" fill="{INK}">'
             f'BRANCH COLOUR = CARE GRADE FOR THE STAGE JUST FINISHED:</text>')
    lx = 486
    grade_min = FACTS["grades"]["minimumAverageCare"]
    for g in GRADES:
        col = GRADE_COLORS[g]
        p.append(f'<line x1="{lx}" y1="109" x2="{lx + 22}" y2="109" stroke="{col}" stroke-width="3"/>')
        p.append(f'<path d="M{lx + 30} 109 l-8 -4.5 v9 z" fill="{col}"/>')
        label = f"&lt; {grade_min['mixed']}" if g == "poor" else f"≥ {grade_min[g]}"
        p.append(f'<text x="{lx + 38}" y="113" font-size="11.5" fill="{INK}">{g} '
                 f'({label})</text>')
        lx += 170
    p.append(f'<text x="1000" y="113" font-size="11.5" fill="{MUTED}">'
             f'corner badges = earlier care grades</text>')

    for b, (lin, cfg) in enumerate(LINEAGES.items()):
        x0 = PX[b]
        top = PANEL_TOP
        cx = x0 + 46      # child column centre
        tx = x0 + 152     # teen column centre
        ax = x0 + 270     # adult column centre
        SPR = 40
        HALF = SPR // 2
        ay0 = top + 136   # top of the 27 adult rows; pitch 40
        name_x = x0 + 298

        p.append(f'<rect x="{x0}" y="{top}" width="{PANEL_W}" height="{PANEL_H}" rx="18" '
                 f'fill="{CARD}" stroke="#ddd5c0" stroke-width="2"/>')

        # panel header
        p.append(f'<circle cx="{x0 + 24}" cy="{top + 21}" r="7" fill="{PALETTE[cfg["X"]]}" '
                 f'stroke="{INK}" stroke-width="2"/>')
        p.append(f'<text x="{x0 + 39}" y="{top + 26}" font-size="14.5" font-weight="700" fill="{INK}" '
                 f'letter-spacing="1.5">{cfg["label"].upper()} LINE</text>')
        p.append(f'<text x="{x0 + PANEL_W - 18}" y="{top + 26}" text-anchor="end" font-size="11" '
                 f'fill="#8a8168">{cfg["tone"]} · 3 → 9 → 27</text>')

        # egg -> baby
        egg_cx, baby_cx, ecy = x0 + 40, x0 + 114, top + 54
        p.append(sprite_group(by_id[cfg["egg"]], egg_cx - 16, ecy - 16, 32))
        p.append(harrow(egg_cx + 24, baby_cx - 24, ecy, color="#8b93a1", width=2, head=8))
        p.append(sprite_group(by_id[cfg["baby"]], baby_cx - 16, ecy - 16, 32))
        p.append(f'<text x="{egg_cx}" y="{top + 86}" text-anchor="middle" font-size="10.5" '
                 f'fill="{MUTED}">{by_id[cfg["egg"]]["name"]}</text>')
        p.append(f'<text x="{baby_cx}" y="{top + 86}" text-anchor="middle" font-size="10.5" '
                 f'fill="{MUTED}">{cfg["baby_name"]}</text>')

        # column headers
        for ccx, title, sub in (
            (cx, "CHILD", "by baby care"),
            (tx, "TEEN", "by child care"),
            (ax, "ADULT", "by teen care"),
        ):
            p.append(f'<text x="{ccx}" y="{top + 110}" text-anchor="middle" font-size="13" '
                     f'font-weight="700" fill="{INK}" letter-spacing="1.5">{title}</text>')
            p.append(f'<text x="{ccx}" y="{top + 125}" text-anchor="middle" font-size="10" '
                     f'fill="#8a8168">{sub}</text>')

        def adult_y(n):
            return ay0 + n * 40 + 20

        def teen_y(t):
            return ay0 + 120 * t + 60

        def child_y(i):
            return ay0 + 360 * i + 180

        sp1, sp2 = x0 + 96, x0 + 210

        # neutral stems + coloured branch arrows (child -> teens)
        for i in range(3):
            cy_i = child_y(i)
            p.append(f'<line x1="{cx + HALF}" y1="{cy_i}" x2="{sp1}" y2="{cy_i}" '
                     f'stroke="{LINE}" stroke-width="2.2"/>')
            p.append(f'<line x1="{sp1}" y1="{teen_y(i * 3)}" x2="{sp1}" y2="{teen_y(i * 3 + 2)}" '
                     f'stroke="{LINE}" stroke-width="2.2"/>')
            for j, g in enumerate(GRADES):
                p.append(harrow(sp1, tx - HALF, teen_y(i * 3 + j),
                                color=GRADE_COLORS[g], width=2.2, head=8))

        # neutral stems + coloured branch arrows (teen -> adults)
        for t in range(9):
            ty_t = teen_y(t)
            p.append(f'<line x1="{tx + HALF}" y1="{ty_t}" x2="{sp2}" y2="{ty_t}" '
                     f'stroke="{LINE}" stroke-width="2.2"/>')
            p.append(f'<line x1="{sp2}" y1="{adult_y(t * 3)}" x2="{sp2}" y2="{adult_y(t * 3 + 2)}" '
                     f'stroke="{LINE}" stroke-width="2.2"/>')
            for k, g in enumerate(GRADES):
                p.append(harrow(sp2, ax - HALF, adult_y(t * 3 + k),
                                color=GRADE_COLORS[g], width=2.2, head=8))

        # child sprites (3) + labels
        for i, g1 in enumerate(GRADES):
            sp = by_key[("child", lin, (g1,))]
            y = child_y(i)
            p.append(sprite_group(sp, cx - HALF, y - HALF, SPR))
            p.append(f'<text x="{cx}" y="{y + 35}" text-anchor="middle" font-size="10.5" '
                     f'font-weight="600" fill="{INK}">{sp["name"]}</text>')
            p.append(f'<text x="{cx}" y="{y + 48}" text-anchor="middle" font-size="9.5" '
                     f'fill="{GRADE_COLORS[g1]}">{g1}</text>')

        # teen sprites (9) + labels
        for i in range(3):
            for j, g2 in enumerate(GRADES):
                t = i * 3 + j
                sp = by_key[("teen", lin, (GRADES[i], g2))]
                y = teen_y(t)
                p.append(sprite_group(sp, tx - HALF, y - HALF, SPR))
                p.append(f'<text x="{tx}" y="{y + 34}" text-anchor="middle" font-size="10.5" '
                         f'font-weight="600" fill="{INK}">{sp["name"]}</text>')

        # adult sprites (27) + names
        for n in range(27):
            g1 = GRADES[n // 9]
            g2 = GRADES[(n // 3) % 3]
            g3 = GRADES[n % 3]
            sp = by_key[("adult", lin, (g1, g2, g3))]
            y = adult_y(n)
            p.append(sprite_group(sp, ax - HALF, y - HALF, SPR))
            p.append(f'<text x="{name_x}" y="{y + 4}" font-size="11" fill="{INK}">{sp["name"]}</text>')

        # secret adult arrow note (shown once in the rules / footer)

    # ---- bottom strip: sick -> angel + rules ----
    bx, by, bw, bh = 48, 1396, 1344, 178
    p.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="16" fill="{CARD}" '
             f'stroke="#ddd5c0" stroke-width="2"/>')
    p.append(f'<text x="{bx + 24}" y="{by + 28}" font-size="11.5" font-weight="700" fill="{INK}" '
             f'letter-spacing="1.5">WHEN CARE HITS ZERO</text>')
    sx, sy, ssz = bx + 24, by + 44, 64
    p.append(sprite_group(by_id["state-sick"], sx, sy, ssz))
    ax_ = sx + ssz + 56
    p.append(sprite_group(by_id["state-angel"], ax_, sy, ssz))
    p.append(harrow(sx + ssz + 8, ax_ - 8, sy + ssz / 2, color="#9aa1ad", head=8))
    p.append(f'<text x="{sx + ssz / 2}" y="{by + bh - 14}" text-anchor="middle" font-size="11" '
             f'fill="{MUTED}">sick</text>')
    p.append(f'<text x="{ax_ + ssz / 2}" y="{by + bh - 14}" text-anchor="middle" font-size="11" '
             f'fill="{MUTED}">angel · game over</text>')

    rx = bx + 356
    grade_min = FACTS["grades"]["minimumAverageCare"]
    sick_seconds = FACTS["timers"]["sickToAngelSeconds"]
    rules = [
        "1 · Egg → baby is fixed: Dawn → Ember · Moss → Sprout · Star → Twinkle. One egg grows into 3 children, 9 teens and 27 adults.",
        f"2 · Each baby, child and teen has 3 next forms. Branch colour = care grade for the stage just finished: green = good (avg ≥ {grade_min['good']}),",
        f"     amber = mixed (≥ {grade_min['mixed']}), red = poor (under {grade_min['mixed']}).",
        "3 · Child forms follow baby care. Each child has 3 teens (child care). Each teen has 3 adults (teen care).",
        "4 · Corner badges mark the road taken: left = baby care grade, right = child care grade. Body shape = newest grade.",
        f"5 · Perfect care (all three grades good) → Monarch replaces the all-good adult. Care 0 → sick; {sick_seconds} s at 0 → angel.",
    ]
    for i, line in enumerate(rules):
        p.append(f'<text x="{rx}" y="{by + 36 + i * 21}" font-size="11.2" fill="#4b5563">{line}</text>')

    p.append("</svg>")
    chart = "\n".join(p)
    import xml.etree.ElementTree as ET
    ET.fromstring(chart)  # fail the build if the SVG is not valid XML
    with open(os.path.join(HERE, "evolution-chart.svg"), "w") as f:
        f.write(chart)


# --------------------------------------------------------------------------
# manifest
# --------------------------------------------------------------------------
def manifest_sprite(sp):
    entry = {"id": sp["id"], "name": sp["name"], "stage": sp["stage"]}
    for key in ("lineage", "grade", "path"):
        if key in sp:
            entry[key] = sp[key]
    if "path" in sp:
        entry["traits"] = [
            TRAITS[stage][grade]["name"]
            for stage, grade in zip(("baby", "child", "teen"), sp["path"])
        ]
    entry["file"] = f"sprites/{sp['id']}.svg"
    return entry


def build_manifest():
    counts = {}
    for sp in SPRITES:
        if sp["stage"] == "adult" and sp.get("lineage") == "secret":
            continue  # Monarch is counted separately from the 81 tree adults
        counts[sp["stage"]] = counts.get(sp["stage"], 0) + 1

    transitions = {}
    # baby -> 3 children
    for lin, cfg in LINEAGES.items():
        transitions[cfg["baby"]] = {
            g: form_id("child", lin, (g,)) for g in GRADES
        }
    # each child -> 3 teens
    for lin in LINEAGES:
        for g1 in GRADES:
            parent = form_id("child", lin, (g1,))
            transitions[parent] = {
                g2: form_id("teen", lin, (g1, g2)) for g2 in GRADES
            }
    # each teen -> 3 adults
    for lin in LINEAGES:
        for g1, g2 in itertools.product(GRADES, repeat=2):
            parent = form_id("teen", lin, (g1, g2))
            transitions[parent] = {
                g3: form_id("adult", lin, (g1, g2, g3)) for g3 in GRADES
            }

    grade_min = FACTS["grades"]["minimumAverageCare"]
    sick_seconds = FACTS["timers"]["sickToAngelSeconds"]
    manifest = {
        "title": "Tamaphony simulator sprite set",
        "grid": {"width": 16, "height": 16, "background": "transparent"},
        "palette": PALETTE,
        "sprites": [manifest_sprite(sp) for sp in SPRITES],
        "evolution": {
            "summary": "Pick an egg. The egg fixes the lineage and the baby. Each baby, child and teen "
                       "has 3 next forms. At the end of each growing stage (baby, child, teen), the "
                       "time-weighted average care grade picks the next form: good -> first, mixed -> "
                       "second, poor -> third. So each egg grows into 3 children, 9 teens and 27 adults. "
                       "If all three growing-stage grades are 'good', the adult becomes the secret "
                       "Monarch. Joy does not affect growth.",
            "grades": GRADES,
            "grade_rule": {
                "good": f"average care >= {grade_min['good']}",
                "mixed": f"average care >= {grade_min['mixed']} and < {grade_min['good']}",
                "poor": f"average care < {grade_min['mixed']}",
            },
            "average_basis": FACTS["grades"]["basis"],
            "traits": {
                "rule": "Each growing stage adds one named trait from its time-weighted average "
                        "care grade: baby care -> baby trait, child care -> child trait, teen care -> teen trait.",
                "byStage": TRAITS,
            },
            "counts": {
                "eggs": counts.get("egg", 0),
                "babies": counts.get("baby", 0),
                "children": counts.get("child", 0),
                "teens": counts.get("teen", 0),
                "adults": counts.get("adult", 0),
                "secret": 1,
                "states": counts.get("state", 0),
            },
            "lineages": {
                lin: {
                    "label": cfg["label"],
                    "tone": cfg["tone"],
                    "egg": cfg["egg"],
                    "baby": cfg["baby"],
                    "forms": {
                        stage: [
                            form_id(stage, lin, path)
                            for path in itertools.product(GRADES, repeat=STAGE_DEPTH[stage])
                        ]
                        for stage in ("child", "teen", "adult")
                    },
                }
                for lin, cfg in LINEAGES.items()
            },
            "start": {cfg["egg"]: cfg["baby"] for cfg in LINEAGES.values()},
            "transitions": transitions,
            "special": {
                "rule": "all three growing-stage grades (baby, child, teen) are 'good'",
                "replaces": [form_id("adult", lin, ("good", "good", "good")) for lin in LINEAGES],
                "becomes": FACTS["special"]["monarch"]["sprite"],
            },
            "states": {
                "sick": FACTS["states"]["sickSprite"],
                "angel": FACTS["states"]["angelSprite"],
                "note": f"care level 0 -> state-sick; zero care for {sick_seconds} s -> state-angel "
                        f"(game over). Feeding before {sick_seconds} s revives; an egg cannot get sick.",
            },
        },
    }
    with open(os.path.join(HERE, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")


# --------------------------------------------------------------------------
# generated browser knowledge base
# --------------------------------------------------------------------------
def build_rules_js():
    text = (
        "// Generated from rules.json by build_sprites.py. Do not edit by hand.\n"
        "window.TamaphonyRules = "
        + json.dumps(RULES, indent=2, ensure_ascii=False)
        + ";\n"
    )
    with open(os.path.join(HERE, "rules.js"), "w") as f:
        f.write(text)


# --------------------------------------------------------------------------
# demo picker options (injected into lcd-demo.html)
# --------------------------------------------------------------------------
def route_text(path):
    return " → ".join(path)


def option_label(sp):
    stage, lin = sp["stage"], sp.get("lineage")
    if stage == "egg":
        return sp["name"]
    if stage == "baby":
        baby_lin = next(k for k, v in LINEAGES.items() if v["baby"] == sp["id"])
        return f'{sp["name"]} ({LINEAGES[baby_lin]["label"]})'
    if stage in ("child", "teen", "adult") and lin in LINEAGES:
        return f'{sp["name"]} ({LINEAGES[lin]["label"]} · {route_text(sp["path"])})'
    if sp["id"] == "adult-monarch":
        return "Monarch (perfect care)"
    return sp["name"]


def build_demo_options():
    path = os.path.join(HERE, "lcd-demo.html")
    with open(path) as f:
        html = f.read()
    start, end = "<!-- SPRITE_OPTIONS_START -->", "<!-- SPRITE_OPTIONS_END -->"
    if start not in html or end not in html:
        raise SystemExit("lcd-demo.html: SPRITE_OPTIONS markers not found")

    def opt(sp, selected=False):
        sel = " selected" if selected else ""
        return f'          <option value="{sp["id"]}"{sel}>{option_label(sp)}</option>'

    parts = []
    parts.append('        <optgroup label="Eggs">')
    for sp in SPRITES:
        if sp["stage"] == "egg":
            parts.append(opt(sp))
    parts.append("        </optgroup>")
    parts.append('        <optgroup label="Babies">')
    for sp in SPRITES:
        if sp["stage"] == "baby":
            parts.append(opt(sp))
    parts.append("        </optgroup>")
    for stage, title in (("child", "Children"), ("teen", "Teens"), ("adult", "Adults")):
        for lin, cfg in LINEAGES.items():
            items = [sp for sp in SPRITES if sp["stage"] == stage and sp.get("lineage") == lin]
            if not items:
                continue
            parts.append(f'        <optgroup label="{title} · {cfg["label"]} ({len(items)})">')
            for sp in items:
                parts.append(opt(sp, selected=(sp["id"] == "child-dawn-good")))
            parts.append("        </optgroup>")
    parts.append('        <optgroup label="Secret">')
    for sp in SPRITES:
        if sp["id"] == "adult-monarch":
            parts.append(opt(sp))
    parts.append("        </optgroup>")
    parts.append('        <optgroup label="States">')
    for sp in SPRITES:
        if sp["stage"] == "state":
            parts.append(opt(sp))
    parts.append("        </optgroup>")

    block = start + "\n" + "\n".join(parts) + "\n        " + end
    html = re.sub(re.escape(start) + r".*?" + re.escape(end), lambda _m: block, html, flags=re.S)

    # Refresh the static rule copy from rules.json (the page also repaints it at runtime).
    g = FACTS["grades"]["minimumAverageCare"]
    stages = FACTS["stages"]
    mess = FACTS["mess"]
    sleep = FACTS["sleep"]
    offline = FACTS["offline"]
    gauges = FACTS["gauges"]
    lineages = FACTS["lineages"]
    favorites = FACTS["favorites"]
    stuffy = FACTS["stuffy"]
    rhythm = FACTS["rhythm"]
    gentle = FACTS["gentlePlay"]
    play_limit = FACTS["playLimit"]
    live_average = FACTS["liveAverage"]
    checkpoints = FACTS["checkpoints"]
    memories = FACTS["memories"]
    pet_identity = FACTS["petIdentity"]
    pet_profiles = FACTS["petProfiles"]
    pet_history = FACTS["petHistory"]
    pet_preferences = FACTS["petPreferences"]
    pet_emotions = FACTS["petEmotions"]
    pet_initiative = FACTS["petInitiative"]
    mess_call = FACTS["messCall"]
    play_feed_joy = FACTS["play"]["feed"]["joyGain"]

    def time_short(sec):
        if sec >= 60:
            m, r = divmod(int(sec), 60)
            return f"{m} min" + (f" {r} s" if r else "")
        return f"{sec} s"

    care_warn = gauges["care"]["warnBelow"]
    joy_warn = gauges["joy"]["warnBelow"]
    call_text = (
        f"Care or Joy under {care_warn} → the pet calls; tap the pet to answer."
        if care_warn == joy_warn else
        f"Care under {care_warn} or Joy under {joy_warn} → the pet calls; tap the pet to answer."
    )
    def esc(text):
        return str(text).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    total_seconds = sum(
        stages[key]["playSeconds"] for key in FACTS["progression"]["order"]
        if isinstance(stages[key].get("playSeconds"), int)
    )
    stage_pills = "".join(
        '<span class="guide-stage"><b>' + esc(stages[key]["label"]) + '</b>' +
        (f'<small>{esc(time_short(stages[key]["playSeconds"]))}</small>'
         if isinstance(stages[key].get("playSeconds"), int) else '') +
        '</span>'
        for key in FACTS["progression"]["order"]
    )
    favorite_text = ", ".join(
        cfg["label"] + " loves " + favorites["byLineage"][lin]["label"] +
        " (" + ("Feed" if favorites["byLineage"][lin]["action"] == "feed" else "Play") + ")"
        for lin, cfg in lineages.items()
    )
    offline_text = (
        "If the page is closed, the pet stays in its stage and its growth timers pause (up to " +
        str(offline["maxSeconds"] // 3600) + " hours), but it still loses Care at " +
        f"{offline['careDecayMultiplier'] * FACTS['play']['careDecayPerSecond']:g} per second (" +
        f"{round(1 / offline['careDecayMultiplier'])} times slower) and can become an angel while you are away."
    )

    def guide_points(items):
        return '<ul class="guide-points">' + "".join("<li>" + esc(item) + "</li>" for item in items) + "</ul>"

    def guide_groups(groups):
        out = []
        for group in groups:
            out.append(
                '<section class="guide-section">' +
                (f'<h3 class="guide-heading">{esc(group["heading"])}</h3>' if group.get("heading") else '') +
                group.get("html", "") +
                (guide_points(group["points"]) if group.get("points") else '') +
                '</section>'
            )
        return "".join(out)

    def guide_card(title, *, groups=None, points=None, sub=None, kind=None, open_card=False):
        attrs = ' open' if open_card else ''
        if kind:
            attrs += f' data-kind="{kind}"'
        body = ''
        if sub:
            body += f'<p class="guide-sub">{esc(sub)}</p>'
        if groups:
            body += guide_groups(groups)
        if points:
            body += guide_points(points)
        return (
            f'<details class="guide-card"{attrs}>'
            f'<summary>{esc(title)}</summary>'
            f'<div class="guide-body">{body}</div>'
            f'</details>'
        )

    guide_cards = [
        guide_card(
            "How to play",
            open_card=True,
            groups=[
                {
                    "heading": "Growth",
                    "html": (
                        '<p class="guide-lead">New pets start as an egg. A full egg-to-adult run takes ' +
                        esc(time_short(total_seconds)) + '.</p>' +
                        '<div class="guide-stages" aria-label="Growth stages">' + stage_pills + '</div>'
                    ),
                },
                {
                    "heading": "Getting around",
                    "points": [
                        FACTS["appShell"]["tip"],
                        FACTS["saveFiles"]["tip"],
                        FACTS["discoveryAlbum"]["tip"],
                        "Open the cards below for Feed, Play, growth, sleep, offline time and the room.",
                    ],
                },
            ],
        ),
        guide_card(
            "Feed",
            kind="feed",
            sub="+ care over time, + a little joy",
            points=[
                "Feed fills the stomach; digestion adds Care over time.",
                f"Three quick Feeds make a {stuffy['seconds']} s tummy ache: Feed gives +{stuffy['feedJoyGain']} Joy instead of +{play_feed_joy} until it passes.",
                f"Feed {mess['feedsPerMess']} times → mess; tap the mess to clean it.",
            ],
        ),
        guide_card(
            "Play",
            kind="play",
            sub="+ joy, costs a little care",
            points=[
                f"Play starts a {rhythm['beats']}-hop rhythm toy: tap the pet or Play when it hops.",
                f"A good hit gives +{rhythm['goodJoyGain']} Joy; a miss gives +{rhythm['missJoyGain']} Joy.",
                f"Play has an {play_limit['cooldownSeconds']} s cooldown from the start of each round: Play is refused with \"{play_limit['message']}\" until it ends.",
                f"Ball is a calm Play choice: tap Ball, pat the pet while the ball rolls, and tap Stop any time to go back.",
                f"A pat gives +{gentle['joyPerPat']} Joy, with {gentle['patJoyCooldownSeconds']} s between Joy pats and up to {gentle['maxJoyPerSession']} Joy per session. Ball costs no Care and adds no sleepiness.",
                gentle["tip"],
            ],
        ),
        guide_card(
            "Growth, traits and memories",
            points=[
                f"Each growing stage teaches 1 named trait from its time-weighted average care: good ≥ {g['good']}, mixed ≥ {g['mixed']}, poor < {g['mixed']}.",
                "All three good → secret Monarch.",
                "Each trait also changes one small number.",
                live_average["tip"],
                f"Each lineage has a favorite: {favorite_text}.",
                f"A favorite gives +{favorites['joyBonus']} Joy and a happy bounce.",
                checkpoints["tip"],
                memories["tip"],
                pet_identity["tip"],
                pet_profiles["tip"],
                pet_history["tip"],
                pet_preferences["tip"],
                pet_emotions["tip"],
                pet_initiative["tip"],
                FACTS["hobby"]["tip"],
            ],
        ),
        guide_card(
            "Calls, sleep and offline time",
            points=[
                call_text,
                mess_call["tip"],
                f"After {sleep['sleepyAfterAwakeSeconds']} s awake, a {sleep['sleepSeconds']} s nap: Care drains slower, Joy refills; tap to wake.",
                FACTS["sleepDim"]["tip"],
                offline_text,
                FACTS["daycare"]["tip"],
            ],
        ),
        guide_card(
            "The room",
            points=[
                FACTS["roomProps"]["tip"],
                FACTS["roomToy"]["tip"],
                FACTS["petMovement"]["tip"],
                FACTS["messRoom"]["tip"],
                FACTS["lineHome"]["tip"],
                FACTS["floor"]["tip"],
                FACTS["grid"]["tip"],
            ],
        ),
    ]
    guide = "<!-- GUIDE_START -->\n" + "\n".join(guide_cards) + "\n<!-- GUIDE_END -->"
    html = re.sub(r'<!-- GUIDE_START -->.*?<!-- GUIDE_END -->', lambda _m: guide, html, count=1, flags=re.S)
    note = (
        "Stage grade from time-weighted average care: good ≥ " + str(g["good"]) +
        " · mixed ≥ " + str(g["mixed"]) + " · poor &lt; " + str(g["mixed"]) +
        ". Route shows baby → child → teen care grades. Perfect care (all three good) → Monarch."
    )
    html = re.sub(r'(<div class="jnote" id="gradesNote">).*?(</div>)',
                  lambda m: m.group(1) + note + m.group(2), html, count=1, flags=re.S)
    with open(path, "w") as f:
        f.write(html)


# --------------------------------------------------------------------------
# preview PNG (contact sheet) — pure Python, nearest neighbour
# --------------------------------------------------------------------------
def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def write_png(path, w, h, rows):
    raw = b"".join(b"\x00" + b"".join(bytes(px) for px in row) for row in rows)

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data +
                struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    png = (b"\x89PNG\r\n\x1a\n" +
           chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) +
           chunk(b"IDAT", zlib.compress(raw, 9)) +
           chunk(b"IEND", b""))
    with open(path, "wb") as f:
        f.write(png)


def build_preview():
    cols = 9
    rows_n = (len(SPRITES) + cols - 1) // cols
    cell, pad, scale = 100, 12, 5
    bg = hex_rgb("#f4f0e4")
    W, H = cols * cell, rows_n * cell
    img = [[bg for _ in range(W)] for _ in range(H)]
    for i, sp in enumerate(SPRITES):
        gx = (i % cols) * cell + pad
        gy = (i // cols) * cell + pad
        for y, row in enumerate(sp["rows"]):
            for x, ch in enumerate(row):
                if ch == ".":
                    continue
                rgb = hex_rgb(PALETTE[ch])
                for dy in range(scale):
                    line = img[gy + y * scale + dy]
                    for dx in range(scale):
                        line[gx + x * scale + dx] = rgb
    write_png(os.path.join(HERE, "preview.png"), W, H, img)


def draw_icon_grid(maskable=False):
    """Draw a 64x64 handheld-device icon with Ember on the screen."""
    paper = hex_rgb("#f4f0e4")
    ink = hex_rgb("#2b2f3a")
    rose = hex_rgb("#f4b8c8")
    lcd = hex_rgb("#a9c096")
    cream = hex_rgb("#fff8ec")
    img = [[paper for _ in range(64)] for _ in range(64)]

    if maskable:
        cx, cy, r_fill, r_edge = 32, 33.5, 20.6, 22.6
        sx, sy, sw, sh = 19, 18, 26, 24
        pet_x, pet_y = 24, 20
        key_y, key_xs, key_r = 48.5, (24, 32, 40), 2.2
    else:
        cx, cy, r_fill, r_edge = 32, 34, 24, 26
        sx, sy, sw, sh = 15, 16, 34, 30
        pet_x, pet_y = 24, 23
        key_y, key_xs, key_r = 52, (22, 32, 42), 2.4

    # Device body: ink outline with a rose fill.
    for y in range(64):
        for x in range(64):
            d2 = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2
            if d2 <= r_edge ** 2:
                img[y][x] = ink
                if d2 <= r_fill ** 2:
                    img[y][x] = rose

    # LCD screen: 2px ink border around the green screen.
    for y in range(sy, sy + sh):
        for x in range(sx, sx + sw):
            border = x < sx + 2 or x >= sx + sw - 2 or y < sy + 2 or y >= sy + sh - 2
            img[y][x] = ink if border else lcd

    # Baby Ember from the sprite set, centered on the screen.
    ember = next(sp["rows"] for sp in LITERAL if sp["id"] == "baby-ember")
    for y, row in enumerate(ember):
        for x, ch in enumerate(row):
            if ch != ".":
                img[pet_y + y][pet_x + x] = hex_rgb(PALETTE[ch])

    # Three buttons under the screen.
    for kx in key_xs:
        for y in range(64):
            for x in range(64):
                d2 = (x + 0.5 - kx) ** 2 + (y + 0.5 - key_y) ** 2
                if d2 <= (key_r + 0.9) ** 2:
                    img[y][x] = ink
                    if d2 <= key_r ** 2:
                        img[y][x] = cream
    return img


def build_icons():
    os.makedirs(ICON_DIR, exist_ok=True)
    any_icon = draw_icon_grid(maskable=False)
    mask_icon = draw_icon_grid(maskable=True)
    outputs = [
        ("icon-192.png", any_icon, 192),
        ("icon-512.png", any_icon, 512),
        ("icon-maskable-192.png", mask_icon, 192),
        ("icon-maskable-512.png", mask_icon, 512),
        ("apple-touch-icon.png", any_icon, 180),
    ]
    for name, grid, size in outputs:
        rows = []
        for y in range(size):
            gy = y * 64 // size
            line = []
            for x in range(size):
                gx = x * 64 // size
                line.append(grid[gy][gx])
            rows.append(line)
        write_png(os.path.join(ICON_DIR, name), size, size, rows)


def main():
    validate()
    os.makedirs(SPRITE_DIR, exist_ok=True)
    for name in os.listdir(SPRITE_DIR):
        if name.endswith(".svg"):
            os.remove(os.path.join(SPRITE_DIR, name))
    for sp in SPRITES:
        write_sprite(sp)
    build_rules_js()
    build_manifest()
    build_chart()
    build_preview()
    build_icons()
    build_demo_options()
    print(f"built {len(SPRITES)} sprites, manifest, chart, preview, icons and demo options")


if __name__ == "__main__":
    main()
