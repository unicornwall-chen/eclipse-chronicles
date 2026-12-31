#!/usr/bin/env python3
"""
High-Craft HD-2D Asset Generator for Eclipse Chronicles (v2).
Matches the Chapter 1 Concept Art Direction:
  - 10 unique 2.5-head-tall Chibi 4-frame sprite sheets (512x128, 128x128 per frame)
    with soft cel-shading, #181422 dark-violet outlines, glowing weapons & capes.
  - 10 detailed 128x128 character portraits with rim-lit studio framing.
  - 10 rich 64x64 HD-2D terrain tile textures (incl. tile_fortress_wall.png).
"""
import os
import math
import random
from PIL import Image, ImageDraw, ImageFilter

BASE_DIR = "/home/antigravity/eclipse_chronicles/assets"
SPRITE_DIR = os.path.join(BASE_DIR, "sprites")
PORTRAIT_DIR = os.path.join(BASE_DIR, "portraits")
TEX_DIR = os.path.join(BASE_DIR, "textures")

os.makedirs(SPRITE_DIR, exist_ok=True)
os.makedirs(PORTRAIT_DIR, exist_ok=True)
os.makedirs(TEX_DIR, exist_ok=True)

OUTLINE = (24, 20, 34, 255)


def shade(rgb, factor):
    return (
        max(0, min(255, int(rgb[0] * factor))),
        max(0, min(255, int(rgb[1] * factor))),
        max(0, min(255, int(rgb[2] * factor))),
        255 if len(rgb) == 3 else rgb[3],
    )


def draw_glow_line(img, p0, p1, glow_col, core_col, w_glow=9, w_core=3):
    glow_layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow_layer)
    gd.line([p0, p1], fill=(*glow_col[:3], 130), width=w_glow)
    glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(radius=2.2))
    img.alpha_composite(glow_layer)
    d = ImageDraw.Draw(img)
    d.line([p0, p1], fill=(*core_col[:3], 255), width=w_core)


def draw_chibi_frame(img, ox, cfg, frame_idx):
    """Draw a high-craft 128x128 2.5-head-tall chibi sprite frame at x offset ox."""
    d = ImageDraw.Draw(img)
    bob_y = [0, -5, -2, 2][frame_idx]
    lean_x = [0, 1, 7, -4][frame_idx]
    leg_l = [0, -4, -2, 0][frame_idx]
    leg_r = [0, 4, 2, 0][frame_idx]

    cx = ox + 64 + lean_x
    cy = 72 + bob_y

    skin = cfg["skin"]
    skin_sh = shade(skin, 0.87)
    hair = cfg["hair"]
    hair_hi = cfg["hair_hi"]
    hair_sh = shade(hair, 0.72)
    armor = cfg["armor"]
    armor_hi = cfg["armor_hi"]
    armor_sh = shade(armor, 0.72)
    cape = cfg["cape"]
    cape_sh = shade(cape, 0.72)
    accent = cfg["accent"]
    eye_col = cfg["eye"]

    # Ground contact shadow
    d.ellipse([ox + 34, 112, ox + 94, 123], fill=(16, 12, 28, 105))

    # Flowing Back Cape
    swing = [0, 3, -7, 5][frame_idx]
    cape_pts = [
        (cx - 22, cy + 4), (cx + 22, cy + 4),
        (cx + 30 + swing, cy + 42), (cx + 12 + swing, cy + 37),
        (cx + swing, cy + 44), (cx - 14 + swing, cy + 37),
        (cx - 30 + swing, cy + 42)
    ]
    d.polygon(cape_pts, fill=cape, outline=OUTLINE)
    d.polygon([
        (cx - 18, cy + 8), (cx - 4, cy + 8),
        (cx - 12 + swing, cy + 35), (cx - 24 + swing, cy + 38)
    ], fill=cape_sh)
    # Gold cape trim
    d.line([(cx - 28 + swing, cy + 40), (cx + swing, cy + 42), (cx + 28 + swing, cy + 40)], fill=accent, width=2)

    # Boots / Armored Legs (compact chibi stance)
    for sx, ly in [(-12, leg_l), (4, leg_r)]:
        d.rounded_rectangle([cx + sx, cy + 30 + ly, cx + sx + 10, cy + 46 + ly], radius=3, fill=armor_sh, outline=OUTLINE, width=2)
        d.rectangle([cx + sx + 2, cy + 32 + ly, cx + sx + 7, cy + 38 + ly], fill=armor_hi)
        d.rectangle([cx + sx + 1, cy + 40 + ly, cx + sx + 9, cy + 44 + ly], fill=accent)

    # Torso / Robe / Cuirass
    is_robe = cfg.get("robe", False)
    if is_robe:
        d.polygon([
            (cx - 18, cy + 4), (cx + 18, cy + 4),
            (cx + 24, cy + 39), (cx - 24, cy + 39)
        ], fill=armor, outline=OUTLINE)
        d.polygon([(cx - 9, cy + 8), (cx + 9, cy + 8), (cx + 12, cy + 38), (cx - 12, cy + 38)], fill=armor_hi)
        d.line([(cx, cy + 10), (cx, cy + 36)], fill=accent, width=3)
        d.line([(cx - 22, cy + 37), (cx + 22, cy + 37)], fill=accent, width=3)
    else:
        d.rounded_rectangle([cx - 18, cy + 4, cx + 18, cy + 33], radius=6, fill=armor, outline=OUTLINE, width=2)
        d.rounded_rectangle([cx - 13, cy + 7, cx + 13, cy + 22], radius=4, fill=armor_hi)
        # Belt & Sun/Eclipse Emblem
        d.rectangle([cx - 17, cy + 25, cx + 17, cy + 30], fill=armor_sh, outline=OUTLINE)
        d.rectangle([cx - 5, cy + 24, cx + 5, cy + 31], fill=accent, outline=OUTLINE)
        d.polygon([(cx, cy + 9), (cx + 5, cy + 15), (cx, cy + 21), (cx - 5, cy + 15)], fill=accent)

    # Layered Pauldrons
    for side in (-1, 1):
        px0 = cx + (14 if side == 1 else -26)
        px1 = cx + (26 if side == 1 else -14)
        d.rounded_rectangle([px0, cy + 2, px1, cy + 16], radius=5, fill=armor_hi, outline=OUTLINE, width=2)
        d.line([(px0 + 2, cy + 13), (px1 - 2, cy + 13)], fill=accent, width=2)

    # === BIG EXPRESSIVE CHIBI HEAD (54x48px) ===
    hx0, hy0, hx1, hy1 = cx - 27, cy - 45, cx + 27, cy + 6

    # Back hair volume
    d.rounded_rectangle([hx0 - 4, hy0 - 5, hx1 + 4, hy1 + 3], radius=18, fill=hair_sh, outline=OUTLINE, width=2)
    d.rounded_rectangle([hx0 - 2, hy0 - 3, hx1 + 2, hy1 - 2], radius=16, fill=hair)

    # Special ponytail / braid
    if cfg.get("hairstyle") == "ponytail":
        d.polygon([(hx0 - 2, hy0 + 10), (hx0 - 18, hy0 + 16), (hx0 - 14, hy1 + 12), (hx0 - 2, hy1)], fill=hair, outline=OUTLINE)
    elif cfg.get("hairstyle") == "braid":
        d.ellipse([hx0 - 8, hy1 - 8, hx0 + 4, hy1 + 12], fill=hair, outline=OUTLINE, width=2)

    # Face base
    d.rounded_rectangle([hx0 + 4, hy0 + 10, hx1 - 4, hy1 - 1], radius=14, fill=skin, outline=OUTLINE, width=2)
    # Soft chin shadow & cheeks
    d.arc([hx0 + 6, hy1 - 12, hx1 - 6, hy1 - 2], 15, 165, fill=skin_sh, width=3)
    d.ellipse([hx0 + 9, hy0 + 32, hx0 + 16, hy0 + 36], fill=(245, 160, 155, 140))
    d.ellipse([hx1 - 16, hy0 + 32, hx1 - 9, hy0 + 36], fill=(245, 160, 155, 140))

    headgear = cfg.get("headgear", "hair")

    if headgear == "helm":
        # Full armored helmet
        d.rounded_rectangle([hx0 - 4, hy0 - 8, hx1 + 4, hy0 + 26], radius=14, fill=armor, outline=OUTLINE, width=2)
        d.rounded_rectangle([hx0 + 2, hy0 - 4, hx1 - 2, hy0 + 10], radius=8, fill=armor_hi)
        # Horns / Dragon Wings / Crest
        if cfg.get("horns"):
            d.polygon([(hx0 - 2, hy0 + 6), (hx0 - 18, hy0 - 16), (hx0 + 4, hy0 - 4)], fill=accent, outline=OUTLINE)
            d.polygon([(hx1 + 2, hy0 + 6), (hx1 + 18, hy0 - 16), (hx1 - 4, hy0 - 4)], fill=accent, outline=OUTLINE)
        elif cfg.get("wings"):
            d.polygon([(hx0 - 3, hy0 + 8), (hx0 - 17, hy0 - 12), (hx0 - 5, hy0 - 4), (hx0 + 2, hy0 + 4)], fill=accent, outline=OUTLINE)
            d.polygon([(hx1 + 3, hy0 + 8), (hx1 + 17, hy0 - 12), (hx1 + 5, hy0 - 4), (hx1 - 2, hy0 + 4)], fill=accent, outline=OUTLINE)
        else:
            d.polygon([(cx - 5, hy0 - 6), (cx, hy0 - 20), (cx + 5, hy0 - 6)], fill=accent, outline=OUTLINE)
        # Dark Visor slit + glowing eyes
        d.rounded_rectangle([cx - 19, hy0 + 18, cx + 19, hy0 + 30], radius=4, fill=(18, 14, 28, 255), outline=OUTLINE, width=2)
        d.polygon([(cx - 14, hy0 + 22), (cx - 5, hy0 + 24), (cx - 13, hy0 + 27)], fill=eye_col)
        d.polygon([(cx + 14, hy0 + 22), (cx + 5, hy0 + 24), (cx + 13, hy0 + 27)], fill=eye_col)
    else:
        # Expressive Big Anime Chibi Eyes
        if frame_idx == 3:
            d.line([(cx - 16, hy0 + 24), (cx - 8, hy0 + 28), (cx - 16, hy0 + 32)], fill=OUTLINE, width=3)
            d.line([(cx + 16, hy0 + 24), (cx + 8, hy0 + 28), (cx + 16, hy0 + 32)], fill=OUTLINE, width=3)
        else:
            for side in (-1, 1):
                ex = cx + side * 12
                ey = hy0 + 27
                d.rounded_rectangle([ex - 5, ey - 7, ex + 5, ey + 6], radius=4, fill=OUTLINE)
                d.rounded_rectangle([ex - 4, ey - 5, ex + 4, ey + 5], radius=3, fill=eye_col)
                d.ellipse([ex - 2, ey - 1, ex + 2, ey + 3], fill=shade(eye_col, 0.5))
                d.ellipse([ex - 3, ey - 5, ex, ey - 2], fill=(255, 255, 255, 255))
                d.ellipse([ex + 1, ey + 1, ex + 3, ey + 3], fill=(255, 255, 255, 220))
        # Cute small mouth / mask
        if cfg.get("mask"):
            d.polygon([(hx0 + 4, hy0 + 34), (hx1 - 4, hy0 + 34), (hx1 - 6, hy1 - 1), (hx0 + 6, hy1 - 1)], fill=armor_sh, outline=OUTLINE)
        else:
            d.arc([cx - 4, hy0 + 36, cx + 4, hy0 + 41], 10, 170, fill=(140, 82, 74, 255), width=2)

        # Layered Anime Bangs
        bangs = [
            (hx0 - 2, hy0 + 16), (hx0 + 8, hy0 + 6), (cx - 10, hy0 + 21),
            (cx - 3, hy0 + 9), (cx + 3, hy0 + 20), (cx + 12, hy0 + 8),
            (hx1 - 6, hy0 + 19), (hx1 + 3, hy0 + 10),
            (hx1 + 4, hy0 - 5), (hx0 - 4, hy0 - 5)
        ]
        d.polygon(bangs, fill=hair, outline=OUTLINE)
        # Hair sheen highlight band
        d.arc([hx0 + 6, hy0 - 1, hx1 - 6, hy0 + 16], 195, 345, fill=hair_hi, width=4)

        # Headgear overlays
        if headgear == "plume_helm":
            d.arc([hx0 - 5, hy0 - 10, hx1 + 5, hy0 + 18], 180, 360, fill=armor_hi, width=10)
            d.rounded_rectangle([hx0 - 3, hy0 - 12, hx1 + 3, hy0 + 7], radius=10, fill=armor_hi, outline=OUTLINE, width=2)
            d.line([(hx0, hy0 + 5), (hx1, hy0 + 5)], fill=accent, width=3)
            # White plume
            d.ellipse([cx - 14, hy0 - 24, cx + 6, hy0 - 8], fill=(245, 248, 255, 255), outline=OUTLINE, width=2)
        elif headgear == "hood_gold":
            d.arc([hx0 - 7, hy0 - 10, hx1 + 7, hy1 + 6], 150, 30, fill=armor_hi, width=11)
            d.arc([hx0 - 8, hy0 - 11, hx1 + 8, hy1 + 7], 155, 25, fill=accent, width=3)
            d.line([(cx - 12, hy0 + 6), (cx + 12, hy0 + 6)], fill=accent, width=3)
            d.ellipse([cx - 3, hy0 + 3, cx + 3, hy0 + 9], fill=(120, 245, 255, 255), outline=OUTLINE)
        elif headgear == "hood_dark":
            d.polygon([(hx0 - 7, hy0 + 14), (cx, hy0 - 16), (hx1 + 7, hy0 + 14), (hx1 + 2, hy0 + 4), (cx, hy0 - 6), (hx0 - 2, hy0 + 4)], fill=cape, outline=OUTLINE)
        elif headgear == "witch_hat":
            d.ellipse([hx0 - 16, hy0 - 4, hx1 + 16, hy0 + 12], fill=armor, outline=OUTLINE, width=2)
            d.polygon([(hx0 - 2, hy0 + 2), (cx + 10, hy0 - 28), (hx1 + 4, hy0 + 2)], fill=armor, outline=OUTLINE)
            d.line([(hx0 - 12, hy0 + 4), (hx1 + 12, hy0 + 4)], fill=accent, width=3)
            # Little gold stars on hat
            for sx, sy in [(cx - 4, hy0 - 8), (cx + 6, hy0 - 15), (cx + 2, hy0 - 4)]:
                d.ellipse([sx - 2, sy - 2, sx + 2, sy + 2], fill=accent)
            # Round scholar glasses
            d.ellipse([cx - 19, hy0 + 20, cx - 5, hy0 + 33], outline=accent, width=2)
            d.ellipse([cx + 5, hy0 + 20, cx + 19, hy0 + 33], outline=accent, width=2)
            d.line([(cx - 5, hy0 + 26), (cx + 5, hy0 + 26)], fill=accent, width=2)

    # === SIGNATURE WEAPONS WITH LUMINOUS GLOW ===
    weapon = cfg["weapon"]
    wx = cx + 24 + (10 if frame_idx == 2 else 0)
    wy = cy + 12 + (-10 if frame_idx == 2 else 0)

    if weapon == "holy_sword":
        # Kite shield on left
        d.polygon([(cx - 32, cy + 8), (cx - 16, cy + 8), (cx - 16, cy + 30), (cx - 24, cy + 39), (cx - 32, cy + 30)], fill=armor_hi, outline=OUTLINE)
        d.polygon([(cx - 29, cy + 12), (cx - 19, cy + 12), (cx - 19, cy + 28), (cx - 24, cy + 34), (cx - 29, cy + 28)], fill=cape)
        d.line([(cx - 24, cy + 14), (cx - 24, cy + 30)], fill=accent, width=2)
        d.line([(cx - 28, cy + 20), (cx - 20, cy + 20)], fill=accent, width=2)
        # Glowing Holy Sword
        tip = (wx + 24, wy - 20) if frame_idx == 2 else (wx + 6, wy - 32)
        draw_glow_line(img, (wx, wy), tip, (255, 220, 95), (255, 252, 225), w_glow=11, w_core=5)
        d.line([(wx - 6, wy + 2), (wx + 8, wy - 2)], fill=accent, width=4)
    elif weapon == "greatsword":
        tip = (wx + 28, wy - 24) if frame_idx == 2 else (wx + 4, wy - 40)
        draw_glow_line(img, (wx - 2, wy + 4), tip, (240, 45, 95), (85, 42, 115), w_glow=14, w_core=8)
        draw_glow_line(img, (wx, wy + 2), tip, (255, 80, 130), (255, 190, 210), w_glow=5, w_core=2)
        d.line([(wx - 10, wy + 6), (wx + 10, wy)], fill=accent, width=5)
    elif weapon == "sun_staff":
        d.line([(wx, wy + 26), (wx, wy - 28)], fill=(195, 150, 75, 255), width=5)
        # Radiant Sun Halo on top
        draw_glow_line(img, (wx, wy - 30), (wx, wy - 30), (255, 220, 90), (255, 255, 230), w_glow=22, w_core=10)
        d.ellipse([wx - 8, wy - 38, wx + 8, wy - 22], fill=accent, outline=OUTLINE, width=2)
        d.ellipse([wx - 4, wy - 34, wx + 4, wy - 26], fill=(255, 255, 240, 255))
    elif weapon == "daggers":
        # Twin glowing purple daggers
        draw_glow_line(img, (wx - 2, wy + 4), (wx + 18, wy - 8), (185, 75, 255), (240, 210, 255), w_glow=9, w_core=4)
        lx = cx - 24 - (6 if frame_idx == 2 else 0)
        draw_glow_line(img, (lx + 2, wy + 6), (lx - 18, wy - 6), (185, 75, 255), (240, 210, 255), w_glow=9, w_core=4)
    elif weapon == "codex":
        # Floating glowing grimoire + star wand
        d.rectangle([wx - 2, wy - 4, wx + 16, wy + 12], fill=(95, 58, 42, 255), outline=OUTLINE, width=2)
        d.rectangle([wx + 1, wy - 2, wx + 13, wy + 9], fill=(250, 238, 200, 255))
        draw_glow_line(img, (cx - 24, wy + 4), (cx - 28, wy - 20), (100, 225, 255), (235, 252, 255), w_glow=9, w_core=3)
    elif weapon == "lance":
        # Long gleaming Dragon Lance
        tip = (wx + 32, wy - 26) if frame_idx == 2 else (wx + 10, wy - 46)
        d.line([(wx - 8, wy + 24), tip], fill=(180, 195, 220, 255), width=4)
        draw_glow_line(img, (wx + 2, wy - 14), tip, (110, 205, 255), (245, 252, 255), w_glow=10, w_core=5)
    elif weapon == "bow":
        d.arc([wx - 10, wy - 22, wx + 12, wy + 22], 270, 90, fill=accent, width=4)
        d.line([(wx, wy - 21), (wx, wy + 21)], fill=(235, 240, 255, 255), width=2)
        if frame_idx == 2 or True:
            draw_glow_line(img, (wx - 6, wy), (wx + 20, wy), cfg["accent"], (255, 255, 230), w_glow=7, w_core=2)
    elif weapon == "dark_staff":
        d.line([(wx, wy + 26), (wx, wy - 26)], fill=(65, 42, 95, 255), width=5)
        draw_glow_line(img, (wx, wy - 30), (wx, wy - 30), (225, 70, 255), (255, 220, 255), w_glow=20, w_core=8)
    else:
        # Dark soldier sword + shield
        d.polygon([(cx - 30, cy + 10), (cx - 17, cy + 10), (cx - 17, cy + 32), (cx - 23, cy + 38), (cx - 30, cy + 32)], fill=armor, outline=OUTLINE)
        d.line([(wx, wy + 4), (wx + 12, wy - 22)], fill=(195, 200, 220, 255), width=5)
        d.line([(wx - 5, wy + 2), (wx + 7, wy - 2)], fill=accent, width=4)


CHARACTERS = {
    "hero_paladin": {
        "skin": (255, 224, 198, 255), "hair": (240, 196, 86, 255), "hair_hi": (255, 238, 165, 255),
        "armor": (218, 226, 242, 255), "armor_hi": (246, 250, 255, 255), "cape": (42, 98, 198, 255),
        "accent": (246, 196, 72, 255), "eye": (42, 130, 235, 255),
        "headgear": "plume_helm", "weapon": "holy_sword", "bg": (38, 62, 108, 255)
    },
    "priestess_light": {
        "skin": (255, 228, 206, 255), "hair": (246, 218, 138, 255), "hair_hi": (255, 246, 200, 255),
        "armor": (246, 240, 226, 255), "armor_hi": (255, 252, 244, 255), "cape": (235, 195, 105, 255),
        "accent": (248, 206, 88, 255), "eye": (85, 190, 145, 255),
        "headgear": "hood_gold", "hairstyle": "braid", "robe": True, "weapon": "sun_staff", "bg": (84, 72, 46, 255)
    },
    "shadow_blade": {
        "skin": (246, 220, 202, 255), "hair": (215, 222, 240, 255), "hair_hi": (248, 250, 255, 255),
        "armor": (50, 40, 72, 255), "armor_hi": (84, 68, 118, 255), "cape": (78, 42, 122, 255),
        "accent": (198, 110, 255, 255), "eye": (196, 98, 255, 255),
        "headgear": "hood_dark", "mask": True, "weapon": "daggers", "bg": (56, 30, 82, 255)
    },
    "arcane_mage": {
        "skin": (255, 226, 204, 255), "hair": (76, 124, 218, 255), "hair_hi": (146, 196, 255, 255),
        "armor": (44, 58, 124, 255), "armor_hi": (76, 98, 182, 255), "cape": (32, 42, 96, 255),
        "accent": (248, 206, 96, 255), "eye": (82, 192, 255, 255),
        "headgear": "witch_hat", "robe": True, "weapon": "codex", "bg": (30, 44, 92, 255)
    },
    "dragon_lancer": {
        "skin": (252, 220, 194, 255), "hair": (188, 68, 56, 255), "hair_hi": (235, 118, 96, 255),
        "armor": (210, 222, 238, 255), "armor_hi": (244, 248, 255, 255), "cape": (182, 48, 56, 255),
        "accent": (246, 200, 78, 255), "eye": (255, 195, 70, 255),
        "headgear": "helm", "wings": True, "weapon": "lance", "bg": (78, 38, 52, 255)
    },
    "holy_ranger": {
        "skin": (255, 226, 204, 255), "hair": (78, 168, 118, 255), "hair_hi": (145, 224, 172, 255),
        "armor": (232, 236, 228, 255), "armor_hi": (250, 252, 246, 255), "cape": (52, 132, 96, 255),
        "accent": (250, 208, 86, 255), "eye": (64, 188, 128, 255),
        "headgear": "hair", "hairstyle": "ponytail", "weapon": "bow", "bg": (36, 78, 64, 255)
    },
    "dark_knight": {
        "skin": (210, 190, 185, 255), "hair": (36, 30, 48, 255), "hair_hi": (72, 62, 96, 255),
        "armor": (46, 36, 66, 255), "armor_hi": (84, 66, 116, 255), "cape": (142, 28, 58, 255),
        "accent": (235, 68, 108, 255), "eye": (255, 58, 92, 255),
        "headgear": "helm", "horns": True, "weapon": "greatsword", "bg": (74, 22, 46, 255)
    },
    "dark_soldier": {
        "skin": (218, 198, 186, 255), "hair": (52, 46, 64, 255), "hair_hi": (86, 78, 106, 255),
        "armor": (62, 56, 82, 255), "armor_hi": (98, 90, 128, 255), "cape": (76, 34, 98, 255),
        "accent": (176, 98, 224, 255), "eye": (245, 96, 148, 255),
        "headgear": "helm", "weapon": "sword", "bg": (48, 32, 68, 255)
    },
    "dark_archer": {
        "skin": (236, 210, 194, 255), "hair": (70, 52, 86, 255), "hair_hi": (112, 86, 134, 255),
        "armor": (56, 48, 72, 255), "armor_hi": (88, 76, 110, 255), "cape": (64, 38, 86, 255),
        "accent": (152, 236, 96, 255), "eye": (210, 124, 255, 255),
        "headgear": "hood_dark", "mask": True, "weapon": "bow", "bg": (44, 30, 62, 255)
    },
    "dark_mage": {
        "skin": (228, 208, 220, 255), "hair": (92, 48, 120, 255), "hair_hi": (146, 86, 186, 255),
        "armor": (44, 28, 70, 255), "armor_hi": (78, 52, 118, 255), "cape": (32, 18, 54, 255),
        "accent": (224, 86, 250, 255), "eye": (255, 96, 224, 255),
        "headgear": "hood_dark", "robe": True, "weapon": "dark_staff", "bg": (58, 24, 78, 255)
    },
}


def generate_sprites():
    for name, cfg in CHARACTERS.items():
        sheet = Image.new("RGBA", (512, 128), (0, 0, 0, 0))
        for f in range(4):
            draw_chibi_frame(sheet, f * 128, cfg, f)
        sheet.save(os.path.join(SPRITE_DIR, f"{name}.png"))

        # High-craft 128x128 Portrait with gold bevel frame & vignette
        frame0 = sheet.crop((14, 4, 114, 104))
        port = Image.new("RGBA", (128, 128), (20, 16, 32, 255))
        pd = ImageDraw.Draw(port)
        pd.rounded_rectangle([4, 4, 123, 123], radius=10, fill=cfg["bg"], outline=(232, 194, 106, 255), width=3)
        scaled = frame0.resize((110, 110), Image.LANCZOS)
        port.alpha_composite(scaled, (9, 10))
        pd.rounded_rectangle([4, 4, 123, 123], radius=10, outline=(232, 194, 106, 255), width=3)
        port.save(os.path.join(PORTRAIT_DIR, f"{name}.png"))


def generate_hd_tile(filename, base_rgb, variants, pattern="grass"):
    random.seed(hash(filename) & 0xFFFF)
    S = 64
    img = Image.new("RGBA", (S, S), (*base_rgb, 255))
    px = img.load()
    for y in range(S):
        for x in range(S):
            c = list(base_rgb)
            if pattern == "grass":
                n = math.sin(x * 0.25) * math.cos(y * 0.22) * 8
                c = [max(0, min(255, int(v + n))) for v in c]
                if random.random() < 0.16:
                    c = list(random.choice(variants))
            elif pattern == "forest":
                n = math.sin(x * 0.2) * math.sin(y * 0.2) * 10
                c = [max(0, min(255, int(v + n))) for v in c]
                if random.random() < 0.2:
                    c = list(random.choice(variants))
            elif pattern == "stone":
                by = y % 16
                bx = (x + (8 if (y // 16) % 2 else 0)) % 16
                if by == 0 or bx == 0:
                    c = [max(0, v - 38) for v in base_rgb]
                elif by == 1 or bx == 1:
                    c = [min(255, v + 18) for v in base_rgb]
                elif random.random() < 0.18:
                    c = list(random.choice(variants))
            elif pattern == "bridge":
                by = y % 8
                if by == 0:
                    c = [max(0, v - 36) for v in base_rgb]
                elif by == 1:
                    c = [min(255, v + 16) for v in base_rgb]
                elif x in (2, 3, 60, 61):
                    c = list(variants[0])
                elif random.random() < 0.16:
                    c = list(random.choice(variants))
            elif pattern == "water":
                wave = int(math.sin(x * 0.28 + math.sin(y * 0.18) * 1.6) * 16 + math.cos(y * 0.35) * 8)
                c = [min(255, max(0, v + wave)) for v in base_rgb]
                if (x + int(math.sin(y * 0.3) * 4) + y * 2) % 19 == 0:
                    c = list(variants[0])
            elif pattern == "altar":
                dx, dy = x - 31.5, y - 31.5
                dist = math.hypot(dx, dy)
                if 20 < dist < 24 or 8 < dist < 11 or dist < 4:
                    c = list(variants[0])
                elif abs(dx) < 1.8 or abs(dy) < 1.8:
                    c = list(variants[1])
            elif pattern == "rift":
                dx, dy = x - 31.5, y - 31.5
                zig = math.sin(dx * 0.35) * 3.0
                if abs(dy - dx * 0.65 - zig) < 2.6 or abs(dy + dx * 0.55 + zig) < 2.0:
                    c = list(variants[0])
                elif random.random() < 0.18:
                    c = list(random.choice(variants[1:]))
            elif pattern == "cliff":
                if y < 6:
                    c = list(variants[0])
                elif y < 10:
                    c = [max(0, v - 18) for v in variants[0]]
                elif (y % 12 == 0 and random.random() < 0.7) or random.random() < 0.15:
                    c = list(variants[1])
            px[x, y] = (*c, 255)

    d = ImageDraw.Draw(img)
    if pattern == "grass":
        # Tiny wildflowers & grass blades
        for _ in range(10):
            fx, fy = random.randint(6, 57), random.randint(6, 57)
            d.point((fx, fy), fill=(255, 240, 145, 255))
            d.point((fx + 1, fy), fill=(255, 255, 220, 255))
    elif pattern == "stone" and "ruins" in filename:
        # Carved ancient glyph ring
        d.ellipse([14, 14, 50, 50], outline=(186, 178, 206, 180), width=2)
        d.ellipse([22, 22, 42, 42], outline=(120, 168, 130, 190), width=2)
    # Subtle soft tactical grid bevel
    d.rectangle([0, 0, S - 1, S - 1], outline=(0, 0, 0, 48))
    d.line([(1, 1), (S - 2, 1)], fill=(255, 255, 255, 32))
    img.save(os.path.join(TEX_DIR, filename))


def generate_textures():
    generate_hd_tile("tile_grass.png", (86, 144, 78), [(108, 168, 92), (68, 120, 64), (126, 182, 104)], "grass")
    generate_hd_tile("tile_forest.png", (52, 98, 60), [(68, 122, 72), (38, 76, 46), (86, 138, 78)], "forest")
    generate_hd_tile("tile_stone.png", (146, 140, 134), [(166, 160, 152), (122, 118, 114)], "stone")
    generate_hd_tile("tile_ruins.png", (128, 122, 142), [(158, 152, 176), (98, 92, 112), (82, 118, 86)], "stone")
    generate_hd_tile("tile_bridge.png", (144, 118, 88), [(178, 154, 122), (116, 94, 68)], "bridge")
    generate_hd_tile("tile_water.png", (42, 122, 176), [(146, 222, 248), (34, 98, 152)], "water")
    generate_hd_tile("tile_light_altar.png", (212, 196, 158), [(255, 232, 118), (242, 206, 96)], "altar")
    generate_hd_tile("tile_dark_rift.png", (50, 34, 72), [(212, 78, 255), (34, 22, 52), (138, 42, 186)], "rift")
    generate_hd_tile("tile_cliff.png", (98, 84, 74), [(78, 122, 66), (72, 60, 52)], "cliff")
    generate_hd_tile("tile_fortress_wall.png", (84, 78, 96), [(106, 100, 122), (62, 56, 72)], "stone")


if __name__ == "__main__":
    generate_sprites()
    generate_textures()
    print(f"Generated {len(CHARACTERS)} high-craft 512x128 chibi sheets, portraits, and 10 64x64 HD-2D terrain tiles!")
