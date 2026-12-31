#!/usr/bin/env python3
"""
Procedural Pixel-Art Asset Generator for Eclipse Chronicles (HD-2D Tactical SRPG).
Generates:
  - 8 chibi (big-head, small-body) 4-frame sprite sheets (256x64, 64x64 per frame)
  - 8 character portraits (96x96) for dialogue & HUD
  - 10 crisp pixel-art HD-2D terrain textures (32x32)
"""
import os
import math
import random
from PIL import Image, ImageDraw

BASE_DIR = "/home/antigravity/eclipse_chronicles/assets"
SPRITE_DIR = os.path.join(BASE_DIR, "sprites")
PORTRAIT_DIR = os.path.join(BASE_DIR, "portraits")
TEX_DIR = os.path.join(BASE_DIR, "textures")

os.makedirs(SPRITE_DIR, exist_ok=True)
os.makedirs(PORTRAIT_DIR, exist_ok=True)
os.makedirs(TEX_DIR, exist_ok=True)


def px_rect(draw, x0, y0, x1, y1, color, outline=None):
    draw.rectangle([x0, y0, x1, y1], fill=color, outline=outline)


def draw_chibi_frame(img, ox, cfg, frame_idx):
    """Draw a single 64x64 chibi character frame at horizontal offset ox."""
    d = ImageDraw.Draw(img)
    # Animation offsets per frame: 0=Idle, 1=Walk/Bounce, 2=Attack/Cast, 3=Guard/Hurt
    bob_y = [0, -3, -1, 1][frame_idx]
    lean_x = [0, 0, 4, -2][frame_idx]
    leg_l = [0, -2, -1, 0][frame_idx]
    leg_r = [0, 2, 1, 0][frame_idx]

    cx = ox + 32 + lean_x
    cy = 34 + bob_y

    outline = (24, 20, 34, 255)
    skin = cfg["skin"]
    skin_shadow = cfg["skin_shadow"]
    hair = cfg["hair"]
    hair_hi = cfg["hair_hi"]
    armor = cfg["armor"]
    armor_hi = cfg["armor_hi"]
    cape = cfg["cape"]
    accent = cfg["accent"]
    eye_col = cfg["eye"]

    # Ground shadow (subtle)
    d.ellipse([ox + 18, 55, ox + 46, 61], fill=(15, 12, 24, 95))

    # Back cape / cloak
    cape_swing = [0, 1, -3, 2][frame_idx]
    d.polygon([
        (cx - 10, cy + 2),
        (cx + 10, cy + 2),
        (cx + 14 + cape_swing, cy + 21),
        (cx - 14 + cape_swing, cy + 21),
    ], fill=cape, outline=outline)

    # Legs / boots (small chibi body)
    px_rect(d, cx - 7, cy + 16 + leg_l, cx - 2, cy + 23 + leg_l, armor, outline)
    px_rect(d, cx + 2, cy + 16 + leg_r, cx + 7, cy + 23 + leg_r, armor, outline)
    px_rect(d, cx - 7, cy + 20 + leg_l, cx - 2, cy + 23 + leg_l, accent)
    px_rect(d, cx + 2, cy + 20 + leg_r, cx + 7, cy + 23 + leg_r, accent)

    # Torso (compact chibi torso)
    px_rect(d, cx - 9, cy + 3, cx + 9, cy + 17, armor, outline)
    px_rect(d, cx - 6, cy + 5, cx + 6, cy + 12, armor_hi)
    # Belt & chest emblem
    px_rect(d, cx - 8, cy + 13, cx + 8, cy + 15, accent)
    px_rect(d, cx - 2, cy + 6, cx + 2, cy + 10, accent)

    # Pauldrons / shoulders
    px_rect(d, cx - 13, cy + 2, cx - 8, cy + 8, armor_hi, outline)
    px_rect(d, cx + 8, cy + 2, cx + 13, cy + 8, armor_hi, outline)

    # BIG CHIBI HEAD (approx 28x24 pixels — classic big-head small-body ratio!)
    hx0, hy0, hx1, hy1 = cx - 14, cy - 22, cx + 14, cy + 3
    # Hair back / base
    d.rounded_rectangle([hx0 - 2, hy0 - 3, hx1 + 2, hy1 + 1], radius=8, fill=hair, outline=outline)
    # Face
    d.rounded_rectangle([hx0 + 2, hy0 + 5, hx1 - 2, hy1 - 1], radius=6, fill=skin, outline=outline)
    # Face blush / chin shadow
    px_rect(d, hx0 + 3, hy1 - 3, hx1 - 3, hy1 - 2, skin_shadow)

    # Helmet / Hood / Hat variations
    headgear = cfg.get("headgear", "hair")
    if headgear == "helm":
        d.rounded_rectangle([hx0 - 2, hy0 - 4, hx1 + 2, hy0 + 10], radius=6, fill=armor, outline=outline)
        px_rect(d, cx - 10, hy0 + 1, cx + 10, hy0 + 4, armor_hi)
        # Horns or crest
        if cfg.get("horns"):
            d.polygon([(hx0 - 2, hy0 + 2), (hx0 - 9, hy0 - 8), (hx0 + 2, hy0 - 2)], fill=accent, outline=outline)
            d.polygon([(hx1 + 2, hy0 + 2), (hx1 + 9, hy0 - 8), (hx1 - 2, hy0 - 2)], fill=accent, outline=outline)
        else:
            d.polygon([(cx - 3, hy0 - 4), (cx, hy0 - 11), (cx + 3, hy0 - 4)], fill=accent, outline=outline)
        # Visor
        px_rect(d, cx - 9, hy0 + 9, cx + 9, hy0 + 14, (20, 16, 28, 255))
        # Glowing eyes inside visor
        px_rect(d, cx - 6, hy0 + 11, cx - 3, hy0 + 13, eye_col)
        px_rect(d, cx + 3, hy0 + 11, cx + 6, hy0 + 13, eye_col)
    else:
        # Expressive big anime/chibi eyes
        if frame_idx == 3:
            # Hurt/wince eyes ><
            d.line([cx - 8, hy0 + 12, cx - 4, hy0 + 14], fill=outline, width=2)
            d.line([cx - 8, hy0 + 16, cx - 4, hy0 + 14], fill=outline, width=2)
            d.line([cx + 8, hy0 + 12, cx + 4, hy0 + 14], fill=outline, width=2)
            d.line([cx + 8, hy0 + 16, cx + 4, hy0 + 14], fill=outline, width=2)
        else:
            # Left eye
            px_rect(d, cx - 8, hy0 + 11, cx - 4, hy0 + 17, eye_col, outline)
            px_rect(d, cx - 7, hy0 + 12, cx - 6, hy0 + 13, (255, 255, 255, 255))
            # Right eye
            px_rect(d, cx + 4, hy0 + 11, cx + 8, hy0 + 17, eye_col, outline)
            px_rect(d, cx + 5, hy0 + 12, cx + 6, hy0 + 13, (255, 255, 255, 255))
        # Hair bangs
        d.polygon([
            (hx0 - 1, hy0 + 6), (hx0 + 4, hy0 + 1), (cx - 2, hy0 + 9),
            (cx + 2, hy0 + 3), (cx + 7, hy0 + 9), (hx1 + 1, hy0 + 4),
            (hx1 + 2, hy0 - 3), (hx0 - 2, hy0 - 3)
        ], fill=hair, outline=outline)
        # Hair highlight
        px_rect(d, cx - 8, hy0 - 1, cx + 8, hy0 + 1, hair_hi)

        if headgear == "tiara":
            px_rect(d, cx - 7, hy0 + 2, cx + 7, hy0 + 4, accent, outline)
            px_rect(d, cx - 1, hy0, cx + 1, hy0 + 3, (120, 240, 255, 255))
        elif headgear == "hood":
            d.arc([hx0 - 4, hy0 - 6, hx1 + 4, hy1 + 4], 160, 20, fill=cape, width=5)
            d.polygon([(hx0 - 3, hy0 + 4), (cx, hy0 - 8), (hx1 + 3, hy0 + 4), (hx1, hy0 + 1), (cx, hy0 - 3), (hx0, hy0 + 1)], fill=cape, outline=outline)
        elif headgear == "witch_hat":
            d.ellipse([hx0 - 8, hy0 - 2, hx1 + 8, hy0 + 5], fill=armor, outline=outline)
            d.polygon([(hx0 - 1, hy0 + 1), (cx + 4, hy0 - 14), (hx1 + 2, hy0 + 1)], fill=armor, outline=outline)
            px_rect(d, hx0 + 1, hy0 - 1, hx1 - 1, hy0 + 1, accent)

    # Weapon & Shield rendering (animated in frame 2!)
    weapon = cfg["weapon"]
    wx = cx + 12 + (5 if frame_idx == 2 else 0)
    wy = cy + 6 + (-6 if frame_idx == 2 else 0)

    if weapon == "holy_sword":
        # Kite shield on left
        d.polygon([(cx - 16, cy + 5), (cx - 9, cy + 5), (cx - 9, cy + 16), (cx - 12, cy + 20), (cx - 16, cy + 16)], fill=armor_hi, outline=outline)
        px_rect(d, cx - 14, cy + 8, cx - 11, cy + 14, accent)
        # Radiant sword on right
        if frame_idx == 2:
            d.polygon([(wx - 2, wy + 2), (wx + 14, wy - 10), (wx + 16, wy - 7), (wx, wy + 5)], fill=(255, 245, 190, 255), outline=outline)
        else:
            px_rect(d, wx, wy - 14, wx + 3, wy + 4, (240, 248, 255, 255), outline)
        px_rect(d, wx - 2, wy + 2, wx + 5, wy + 4, accent, outline)
    elif weapon == "greatsword":
        # Massive dark eclipse greatsword
        if frame_idx == 2:
            d.polygon([(wx - 4, wy + 4), (wx + 15, wy - 14), (wx + 18, wy - 9), (wx, wy + 7)], fill=(90, 40, 130, 255), outline=outline)
            d.line([(wx, wy + 2), (wx + 14, wy - 10)], fill=(235, 70, 120, 255), width=2)
        else:
            px_rect(d, wx - 1, wy - 20, wx + 4, wy + 5, (75, 45, 105, 255), outline)
            px_rect(d, wx + 1, wy - 18, wx + 2, wy + 2, (235, 70, 120, 255))
        px_rect(d, wx - 4, wy + 3, wx + 7, wy + 6, accent, outline)
    elif weapon == "staff":
        px_rect(d, wx, wy - 14, wx + 2, wy + 12, (160, 115, 70, 255), outline)
        orb_r = 5 if frame_idx == 2 else 4
        d.ellipse([wx - orb_r + 1, wy - 18 - orb_r + 4, wx + orb_r + 1, wy - 18 + orb_r + 4], fill=accent, outline=outline)
        px_rect(d, wx, wy - 16, wx + 2, wy - 14, (255, 255, 255, 255))
    elif weapon == "daggers":
        # Twin shadow daggers
        d.polygon([(wx, wy + 2), (wx + 10, wy - 4), (wx + 8, wy + 3)], fill=(190, 130, 255, 255), outline=outline)
        lx = cx - 13 - (3 if frame_idx == 2 else 0)
        d.polygon([(lx, wy + 4), (lx - 9, wy - 2), (lx - 7, wy + 5)], fill=(190, 130, 255, 255), outline=outline)
    elif weapon == "bow":
        d.arc([wx - 6, wy - 10, wx + 6, wy + 12], 270, 90, fill=(135, 90, 55, 255), width=3)
        d.line([(wx, wy - 10), (wx, wy + 12)], fill=(220, 220, 230, 255), width=1)
        if frame_idx == 2:
            d.line([(wx - 4, wy + 1), (wx + 11, wy + 1)], fill=accent, width=2)
    elif weapon == "sword":
        px_rect(d, cx - 15, cy + 6, cx - 10, cy + 17, armor, outline)
        px_rect(d, wx, wy - 10, wx + 3, wy + 4, (190, 195, 210, 255), outline)
        px_rect(d, wx - 2, wy + 2, wx + 5, wy + 4, accent, outline)


CHARACTERS = {
    "hero_paladin": {
        "skin": (255, 224, 196, 255), "skin_shadow": (235, 192, 162, 255),
        "hair": (238, 200, 95, 255), "hair_hi": (255, 236, 155, 255),
        "armor": (225, 232, 244, 255), "armor_hi": (248, 250, 255, 255),
        "cape": (48, 105, 200, 255), "accent": (245, 195, 70, 255),
        "eye": (45, 130, 235, 255), "headgear": "hair", "weapon": "holy_sword",
    },
    "priestess_light": {
        "skin": (255, 228, 205, 255), "skin_shadow": (238, 198, 172, 255),
        "hair": (250, 225, 145, 255), "hair_hi": (255, 248, 205, 255),
        "armor": (245, 242, 235, 255), "armor_hi": (255, 253, 248, 255),
        "cape": (235, 185, 85, 255), "accent": (255, 215, 95, 255),
        "eye": (75, 195, 160, 255), "headgear": "tiara", "weapon": "staff",
    },
    "shadow_blade": {
        "skin": (245, 218, 198, 255), "skin_shadow": (218, 185, 165, 255),
        "hair": (205, 212, 230, 255), "hair_hi": (240, 245, 255, 255),
        "armor": (52, 42, 74, 255), "armor_hi": (82, 66, 114, 255),
        "cape": (88, 42, 130, 255), "accent": (195, 115, 255, 255),
        "eye": (195, 95, 255, 255), "headgear": "hood", "weapon": "daggers",
    },
    "arcane_mage": {
        "skin": (255, 225, 202, 255), "skin_shadow": (232, 192, 168, 255),
        "hair": (95, 135, 225, 255), "hair_hi": (150, 190, 255, 255),
        "armor": (46, 56, 112, 255), "armor_hi": (74, 92, 168, 255),
        "cape": (36, 44, 92, 255), "accent": (105, 225, 255, 255),
        "eye": (110, 220, 255, 255), "headgear": "witch_hat", "weapon": "staff",
    },
    "dark_knight": {
        "skin": (210, 190, 180, 255), "skin_shadow": (175, 155, 150, 255),
        "hair": (40, 34, 52, 255), "hair_hi": (75, 65, 95, 255),
        "armor": (44, 34, 62, 255), "armor_hi": (76, 58, 102, 255),
        "cape": (125, 26, 58, 255), "accent": (225, 70, 110, 255),
        "eye": (255, 75, 110, 255), "headgear": "helm", "horns": True, "weapon": "greatsword",
    },
    "dark_soldier": {
        "skin": (220, 200, 185, 255), "skin_shadow": (185, 165, 155, 255),
        "hair": (50, 45, 60, 255), "hair_hi": (85, 78, 98, 255),
        "armor": (62, 58, 78, 255), "armor_hi": (94, 88, 116, 255),
        "cape": (72, 36, 92, 255), "accent": (170, 95, 210, 255),
        "eye": (240, 110, 150, 255), "headgear": "helm", "horns": False, "weapon": "sword",
    },
    "dark_archer": {
        "skin": (235, 208, 190, 255), "skin_shadow": (205, 175, 158, 255),
        "hair": (68, 52, 82, 255), "hair_hi": (105, 84, 126, 255),
        "armor": (58, 52, 68, 255), "armor_hi": (86, 78, 102, 255),
        "cape": (64, 42, 84, 255), "accent": (160, 230, 110, 255),
        "eye": (210, 130, 255, 255), "headgear": "hood", "weapon": "bow",
    },
    "dark_mage": {
        "skin": (225, 205, 215, 255), "skin_shadow": (190, 170, 185, 255),
        "hair": (85, 45, 110, 255), "hair_hi": (130, 75, 165, 255),
        "armor": (42, 28, 66, 255), "armor_hi": (70, 48, 106, 255),
        "cape": (32, 20, 52, 255), "accent": (215, 80, 240, 255),
        "eye": (255, 100, 220, 255), "headgear": "hood", "weapon": "staff",
    },
}


def generate_sprites():
    for name, cfg in CHARACTERS.items():
        sheet = Image.new("RGBA", (256, 64), (0, 0, 0, 0))
        for f in range(4):
            draw_chibi_frame(sheet, f * 64, cfg, f)
        out_path = os.path.join(SPRITE_DIR, f"{name}.png")
        sheet.save(out_path)

        # Also create a 96x96 portrait cropped/scaled from frame 0 head/torso
        frame0 = sheet.crop((6, 2, 58, 54))
        portrait = Image.new("RGBA", (96, 96), (26, 22, 38, 255))
        pd = ImageDraw.Draw(portrait)
        # Subtle radial-like background tint
        bg_tint = (52, 68, 104, 255) if "dark" not in name else (68, 32, 66, 255)
        pd.rectangle([4, 4, 91, 91], fill=bg_tint, outline=(225, 195, 115, 255), width=2)
        scaled = frame0.resize((84, 84), Image.NEAREST)
        portrait.paste(scaled, (6, 8), scaled)
        portrait.save(os.path.join(PORTRAIT_DIR, f"{name}.png"))


def generate_tile_texture(filename, base_rgb, variants, pattern="noise"):
    random.seed(hash(filename) & 0xFFFF)
    img = Image.new("RGBA", (32, 32), (*base_rgb, 255))
    px = img.load()
    for y in range(32):
        for x in range(32):
            c = list(base_rgb)
            if pattern == "grass":
                if random.random() < 0.25:
                    c = list(random.choice(variants))
                if (x + y) % 7 == 0 and random.random() < 0.3:
                    c = list(variants[0])
            elif pattern == "stone":
                # Brick / cobble grid
                if y % 8 == 0 or (x + (4 if (y // 8) % 2 else 0)) % 8 == 0:
                    c = [max(0, v - 28) for v in base_rgb]
                elif random.random() < 0.2:
                    c = list(random.choice(variants))
            elif pattern == "bridge":
                if y % 4 == 0:
                    c = [max(0, v - 32) for v in base_rgb]
                elif random.random() < 0.2:
                    c = list(random.choice(variants))
            elif pattern == "water":
                wave = int(math.sin((x * 0.5) + (y * 0.35)) * 12)
                c = [min(255, max(0, v + wave)) for v in base_rgb]
                if (x + y * 2) % 13 == 0:
                    c = list(variants[0])
            elif pattern == "altar":
                dx, dy = abs(x - 15.5), abs(y - 15.5)
                dist = math.hypot(dx, dy)
                if 10 < dist < 13 or dist < 4:
                    c = list(variants[0])
                elif x in (0, 31) or y in (0, 31):
                    c = list(variants[1])
            elif pattern == "rift":
                dx, dy = abs(x - 15.5), abs(y - 15.5)
                if abs(dx - dy) < 2.2 and dx < 12:
                    c = list(variants[0])
                elif random.random() < 0.2:
                    c = list(variants[1])
            elif pattern == "cliff":
                if y < 4:
                    c = list(variants[0])
                elif (y % 6 == 0 and random.random() < 0.6) or random.random() < 0.15:
                    c = list(variants[1])
            px[x, y] = (*c, 255)
    # Subtle bevel border for crisp tactical grid readability
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 31, 31], outline=(0, 0, 0, 50))
    img.save(os.path.join(TEX_DIR, filename))


def generate_textures():
    generate_tile_texture("tile_grass.png", (92, 148, 82), [(115, 174, 96), (74, 124, 68), (132, 185, 108)], "grass")
    generate_tile_texture("tile_forest.png", (56, 104, 62), [(74, 130, 74), (40, 82, 48), (92, 148, 84)], "grass")
    generate_tile_texture("tile_stone.png", (152, 148, 142), [(170, 166, 158), (130, 126, 122)], "stone")
    generate_tile_texture("tile_ruins.png", (134, 128, 146), [(165, 158, 180), (105, 98, 118)], "stone")
    generate_tile_texture("tile_bridge.png", (142, 104, 68), [(162, 122, 82), (118, 84, 52)], "bridge")
    generate_tile_texture("tile_water.png", (48, 112, 168), [(110, 185, 235), (38, 92, 145)], "water")
    generate_tile_texture("tile_light_altar.png", (214, 198, 156), [(255, 228, 120), (185, 162, 112)], "altar")
    generate_tile_texture("tile_dark_rift.png", (56, 40, 78), [(195, 72, 230), (36, 24, 54)], "rift")
    generate_tile_texture("tile_cliff.png", (102, 88, 78), [(126, 112, 98), (78, 66, 58)], "cliff")


if __name__ == "__main__":
    generate_sprites()
    generate_textures()
    print("Generated all chibi sprites, portraits, and HD-2D terrain textures successfully.")
