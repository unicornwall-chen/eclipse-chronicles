#!/usr/bin/env python3
"""
Pixel-Perfect HD-2D Terrain, Prop & VFX Texture Generator for Eclipse Chronicles.
Produces authentic 32x32 (and 64x64 prop/VFX) crisp pixel-art assets with
intentional pixel clusters, shading, bevels, and zero blurry anti-aliasing:
  - 10 pixel-perfect 32x32 terrain tiles in assets/textures/
  - 5 pixel-art 2.5D billboard environment props in assets/props/
  - 5 luminous pixel-art VFX textures (magic circles, slash arc, sparks) in assets/vfx/
"""
import os
import math
from PIL import Image, ImageDraw

BASE = "/home/antigravity/eclipse_chronicles/assets"
TEX_DIR = os.path.join(BASE, "textures")
PROP_DIR = os.path.join(BASE, "props")
VFX_DIR = os.path.join(BASE, "vfx")
for d in (TEX_DIR, PROP_DIR, VFX_DIR):
    os.makedirs(d, exist_ok=True)


def bayer4(x, y):
    m = (
        (0, 8, 2, 10),
        (12, 4, 14, 6),
        (3, 11, 1, 9),
        (15, 7, 13, 5),
    )
    return m[y & 3][x & 3] / 16.0


def set_px(px, x, y, col, w=32, h=32):
    if 0 <= x < w and 0 <= y < h:
        px[x, y] = col if len(col) == 4 else (*col, 255)


def draw_tuft(px, x, y, hi, mid, sh):
    # Classic JRPG 3-blade pixel grass tuft
    set_px(px, x - 1, y, sh)
    set_px(px, x, y, sh)
    set_px(px, x + 1, y, sh)
    set_px(px, x - 1, y - 1, mid)
    set_px(px, x, y - 1, hi)
    set_px(px, x + 1, y - 1, mid)
    set_px(px, x - 2, y - 2, hi)
    set_px(px, x, y - 2, hi)
    set_px(px, x + 2, y - 2, mid)


def add_tile_bevel(img, hi_a=42, sh_a=64):
    px = img.load()
    w, h = img.size
    for i in range(w):
        # Top highlight
        r, g, b, a = px[i, 0]
        px[i, 0] = (min(255, r + hi_a), min(255, g + hi_a), min(255, b + hi_a), a)
        # Bottom shadow
        r, g, b, a = px[i, h - 1]
        px[i, h - 1] = (max(0, r - sh_a), max(0, g - sh_a), max(0, b - sh_a), a)
    for j in range(1, h - 1):
        r, g, b, a = px[0, j]
        px[0, j] = (min(255, r + hi_a // 2), min(255, g + hi_a // 2), min(255, b + hi_a // 2), a)
        r, g, b, a = px[w - 1, j]
        px[w - 1, j] = (max(0, r - sh_a // 2), max(0, g - sh_a // 2), max(0, b - sh_a // 2), a)


def make_grass():
    img = Image.new("RGBA", (32, 32), (82, 140, 74, 255))
    px = img.load()
    pal = [(68, 120, 64), (82, 140, 74), (96, 158, 82), (118, 178, 94)]
    for y in range(32):
        for x in range(32):
            v = (math.sin(x * 0.45) + math.cos(y * 0.45)) * 0.25 + 0.5
            idx = 1 if v < bayer4(x, y) else 2
            if (x + y * 3) % 17 == 0:
                idx = 0
            px[x, y] = (*pal[idx], 255)
    for tx, ty in [(6, 8), (22, 7), (14, 18), (25, 24), (7, 27)]:
        draw_tuft(px, tx, ty, pal[3], pal[2], pal[0])
    # Tiny crisp pixel wildflowers
    for fx, fy, col in [(11, 6, (255, 238, 126)), (26, 14, (255, 248, 220)), (18, 27, (255, 224, 118))]:
        set_px(px, fx, fy, col)
        set_px(px, fx + 1, fy, (255, 255, 240))
        set_px(px, fx, fy + 1, pal[0])
    add_tile_bevel(img, 24, 42)
    img.save(os.path.join(TEX_DIR, "tile_grass.png"))


def make_forest():
    img = Image.new("RGBA", (32, 32), (48, 92, 56, 255))
    px = img.load()
    pal = [(34, 68, 42), (48, 92, 56), (62, 112, 66), (82, 134, 78)]
    for y in range(32):
        for x in range(32):
            v = (math.sin((x + y) * 0.35) * 0.3 + 0.5)
            idx = 0 if v < bayer4(x, y) * 0.85 else (1 if v < 0.72 else 2)
            px[x, y] = (*pal[idx], 255)
    # Fallen leaf & moss clusters
    for lx, ly in [(5, 6), (20, 11), (10, 22), (24, 26)]:
        draw_tuft(px, lx, ly, pal[3], pal[2], pal[0])
    for mx, my in [(15, 7), (26, 18), (6, 28)]:
        set_px(px, mx, my, (124, 88, 56))
        set_px(px, mx + 1, my, (96, 66, 42))
    add_tile_bevel(img, 18, 44)
    img.save(os.path.join(TEX_DIR, "tile_forest.png"))


def make_stone_cobble(filename, base_pal, mossy=False, rune=False):
    # Classic interlocking pixel-art stone blocks (4 rows of 8px)
    img = Image.new("RGBA", (32, 32), (*base_pal[1], 255))
    px = img.load()
    mortar, dark, mid, hi = base_pal
    for y in range(32):
        row = y // 8
        ly = y % 8
        offset = 8 if (row % 2 == 1) else 0
        for x in range(32):
            lx = (x + offset) % 16
            if ly == 0 or lx == 0:
                col = mortar
            elif ly == 1 or lx == 1:
                col = hi
            elif ly == 7 or lx == 15:
                col = dark
            else:
                # Subtle pixel texture per brick
                h_hash = ((x // 16 + row * 7) * 13 + x * 3 + y * 5) % 19
                col = hi if h_hash == 0 else (dark if h_hash in (1, 2) else mid)
            px[x, y] = (*col, 255)
    if mossy:
        for mx, my in [(2, 7), (3, 7), (3, 8), (18, 15), (19, 15), (19, 16), (8, 23), (9, 23), (25, 7)]:
            set_px(px, mx, my, (74, 124, 72))
            set_px(px, mx, my - 1, (98, 152, 86))
    if rune:
        # Pixel-perfect glowing ancient circle in center
        for y in range(32):
            for x in range(32):
                d = math.hypot(x - 15.5, y - 15.5)
                if 9.2 <= d <= 10.6 or 4.2 <= d <= 5.4:
                    px[x, y] = (176, 212, 238, 255)
                elif d < 2.2:
                    px[x, y] = (232, 248, 255, 255)
    add_tile_bevel(img, 20, 42)
    img.save(os.path.join(TEX_DIR, filename))


def make_bridge():
    # Crisp carved warm timber/stone bridge planks with iron rivets and side stone curbs
    img = Image.new("RGBA", (32, 32), (138, 102, 68, 255))
    px = img.load()
    for y in range(32):
        py = y % 6
        for x in range(32):
            if x < 3 or x >= 29:
                # Stone curb rails on bridge edges
                if y % 8 == 0:
                    col = (84, 78, 76)
                elif x in (0, 29):
                    col = (182, 174, 164)
                else:
                    col = (142, 134, 126)
            else:
                if py == 0:
                    col = (78, 52, 34)
                elif py == 1:
                    col = (174, 134, 92)
                elif py == 5:
                    col = (108, 76, 48)
                else:
                    grain = ((x * 5 + y * 3) % 11 == 0)
                    col = (124, 88, 58) if grain else (148, 110, 74)
                # Iron plank bolts
                if py == 3 and x in (5, 26):
                    col = (74, 72, 82)
            px[x, y] = (*col, 255)
    add_tile_bevel(img, 22, 40)
    img.save(os.path.join(TEX_DIR, "tile_bridge.png"))


def make_water():
    # Crisp 32x32 JRPG pixel-art turquoise flowing river with stylized white foam streaks
    img = Image.new("RGBA", (32, 32), (38, 112, 168, 255))
    px = img.load()
    pal = [(26, 84, 138), (38, 112, 168), (58, 148, 198), (118, 206, 236), (224, 248, 255)]
    for y in range(32):
        for x in range(32):
            w = math.sin((x * 0.45) + math.sin(y * 0.35) * 1.4)
            idx = 0 if w < -0.45 else (1 if w < 0.2 else 2)
            px[x, y] = (*pal[idx], 255)
    # Crisp pixel wave crests
    for wx, wy, length in [(4, 6, 7), (18, 11, 8), (8, 19, 9), (20, 26, 7), (2, 27, 5)]:
        for i in range(length):
            set_px(px, (wx + i) % 32, wy, pal[4] if 1 <= i <= length - 2 else pal[3])
            set_px(px, (wx + i) % 32, (wy + 1) % 32, pal[2])
    img.save(os.path.join(TEX_DIR, "tile_water.png"))


def make_light_altar():
    # Ornate white-gold pixel mandala on ivory marble
    img = Image.new("RGBA", (32, 32), (218, 206, 178, 255))
    px = img.load()
    for y in range(32):
        for x in range(32):
            dx, dy = x - 15.5, y - 15.5
            d = math.hypot(dx, dy)
            if x in (1, 30) or y in (1, 30):
                col = (212, 172, 76)
            elif x in (2, 29) or y in (2, 29):
                col = (146, 122, 82)
            elif 10.2 <= d <= 12.2 or 4.5 <= d <= 6.0:
                col = (255, 224, 96)
            elif d < 3.2:
                col = (255, 252, 224)
            elif (abs(dx) < 1.2 or abs(dy) < 1.2) and d < 12.5:
                col = (246, 206, 92)
            else:
                col = (232, 222, 196) if ((x // 4 + y // 4) % 2 == 0) else (206, 192, 162)
            px[x, y] = (*col, 255)
    add_tile_bevel(img, 30, 36)
    img.save(os.path.join(TEX_DIR, "tile_light_altar.png"))


def make_dark_rift():
    # Cracked obsidian basalt with blazing pixel-art violet/magenta fissure
    img = Image.new("RGBA", (32, 32), (42, 30, 62, 255))
    px = img.load()
    for y in range(32):
        for x in range(32):
            col = (48, 34, 70) if ((x // 4 + y // 4) % 2 == 0) else (36, 24, 54)
            if (x + y * 5) % 13 == 0:
                col = (26, 18, 42)
            px[x, y] = (*col, 255)
    # Jagged glowing pixel crack
    crack_pts = [
        (5, 4), (6, 5), (7, 6), (8, 8), (10, 9), (11, 11), (13, 12), (14, 14),
        (16, 16), (17, 17), (19, 18), (20, 20), (22, 22), (24, 24), (26, 27),
        (15, 15), (17, 13), (19, 11), (22, 10), (25, 8),
        (14, 16), (12, 19), (10, 22), (8, 25)
    ]
    for cx, cy in crack_pts:
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1):
                if ox == 0 and oy == 0:
                    continue
                set_px(px, cx + ox, cy + oy, (158, 48, 218))
    for cx, cy in crack_pts:
        set_px(px, cx, cy, (255, 148, 255))
    add_tile_bevel(img, 14, 48)
    img.save(os.path.join(TEX_DIR, "tile_dark_rift.png"))


def make_cliff():
    # Pixel-art grassy overhang lip (top 6px) + stratified brown/grey rock blocks
    img = Image.new("RGBA", (32, 32), (96, 80, 68, 255))
    px = img.load()
    for y in range(32):
        for x in range(32):
            overhang = 4 + (1 if (x % 5 in (1, 2)) else 0) + (1 if (x % 9 == 4) else 0)
            if y < overhang:
                col = (94, 152, 78) if y < 2 else (64, 112, 58)
            elif y == overhang:
                col = (44, 34, 30)  # Crisp shadow under grass lip
            else:
                ry = (y - 6) % 9
                rx = (x + (6 if ((y - 6) // 9) % 2 else 0)) % 12
                if ry == 0 or rx == 0:
                    col = (58, 46, 40)
                elif ry == 1 or rx == 1:
                    col = (122, 104, 88)
                else:
                    col = (96, 80, 68) if ((x + y) % 5 != 0) else (82, 68, 58)
            px[x, y] = (*col, 255)
    img.save(os.path.join(TEX_DIR, "tile_cliff.png"))


def make_pixel_props():
    # 1. Pixel-art Evergreen Pine Tree (48x64)
    img = Image.new("RGBA", (48, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    OL = (22, 18, 30, 255)
    # Shadow & trunk
    d.ellipse([12, 55, 36, 62], fill=(16, 14, 24, 95))
    d.rectangle([20, 44, 28, 59], fill=(102, 64, 40, 255), outline=OL)
    d.rectangle([21, 45, 23, 58], fill=(134, 88, 56, 255))
    # 3 layered pixel pine tiers
    tiers = [
        (6, 30, 42, 48, (34, 78, 46, 255), (52, 114, 62, 255)),
        (10, 18, 38, 36, (42, 96, 54, 255), (70, 138, 76, 255)),
        (15, 6, 33, 24, (54, 118, 64, 255), (96, 168, 92, 255)),
    ]
    for x0, y0, x1, y1, sh_c, hi_c in tiers:
        mid_x = (x0 + x1) // 2
        d.polygon([(mid_x, y0), (x1, y1), (x0, y1)], fill=sh_c, outline=OL)
        d.polygon([(mid_x, y0 + 2), (mid_x + (x1 - mid_x) // 2, y1 - 3), (x0 + 3, y1 - 3)], fill=hi_c)
    img.save(os.path.join(PROP_DIR, "prop_pine.png"))

    # 2. Weathered Ancient Ruins Pillar (32x48)
    img = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([5, 41, 27, 47], fill=(16, 14, 24, 90))
    d.rectangle([7, 38, 25, 44], fill=(136, 130, 148, 255), outline=OL)
    d.rectangle([10, 12, 22, 39], fill=(148, 142, 162, 255), outline=OL)
    d.rectangle([11, 13, 15, 38], fill=(182, 176, 196, 255))
    d.polygon([(9, 12), (16, 6), (23, 14), (23, 18), (9, 18)], fill=(166, 160, 180, 255), outline=OL)
    # Vine moss pixel detail
    for vx, vy in [(11, 22), (12, 23), (13, 24), (12, 25), (19, 31), (20, 32)]:
        d.point((vx, vy), fill=(76, 138, 76, 255))
    img.save(os.path.join(PROP_DIR, "prop_ruin_pillar.png"))

    # 3. Glowing Stone Bridge Lantern (32x48)
    img = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([7, 41, 25, 47], fill=(16, 14, 24, 90))
    d.rectangle([12, 22, 20, 44], fill=(112, 104, 100, 255), outline=OL)
    d.rectangle([13, 23, 15, 43], fill=(148, 140, 134, 255))
    # Lantern glow housing
    d.ellipse([6, 4, 26, 24], fill=(255, 220, 96, 75))
    d.rectangle([10, 10, 22, 22], fill=(255, 238, 145, 255), outline=OL)
    d.rectangle([13, 13, 19, 19], fill=(255, 255, 236, 255))
    d.polygon([(16, 4), (25, 11), (7, 11)], fill=(92, 86, 94, 255), outline=OL)
    img.save(os.path.join(PROP_DIR, "prop_lantern.png"))

    # 4. Radiant Light Altar Crystal (32x48)
    img = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([4, 6, 28, 34], fill=(255, 226, 100, 75))
    d.polygon([(16, 5), (24, 20), (16, 36), (8, 20)], fill=(255, 220, 88, 255), outline=OL)
    d.polygon([(16, 7), (16, 34), (10, 20)], fill=(255, 250, 210, 255))
    img.save(os.path.join(PROP_DIR, "prop_light_crystal.png"))

    # 5. Dark Eclipse Obelisk Shard (32x48)
    img = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([4, 6, 28, 36], fill=(185, 58, 255, 85))
    d.polygon([(16, 4), (25, 19), (19, 38), (13, 38), (7, 19)], fill=(86, 30, 128, 255), outline=OL)
    d.polygon([(16, 7), (21, 19), (16, 34), (12, 19)], fill=(224, 102, 255, 255))
    d.line([(16, 10), (16, 30)], fill=(255, 218, 255, 255), width=2)
    img.save(os.path.join(PROP_DIR, "prop_dark_shard.png"))


def make_vfx_textures():
    # Pixel-art Magic Circles (64x64) for Light, Dark, and Star spells
    specs = [
        ("vfx_circle_light.png", (255, 224, 96), (255, 252, 224)),
        ("vfx_circle_dark.png",  (196, 62, 255), (255, 150, 232)),
        ("vfx_circle_star.png",  (78, 218, 255), (232, 252, 255)),
    ]
    for fn, main_c, core_c in specs:
        img = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        d.ellipse([3, 3, 60, 60], outline=(*main_c, 240), width=3)
        d.ellipse([9, 9, 54, 54], outline=(*core_c, 210), width=1)
        d.ellipse([20, 20, 43, 43], outline=(*main_c, 220), width=2)
        # 6-point pixel star sigil inside circle
        pts1, pts2 = [], []
        for k in range(3):
            a1 = math.radians(k * 120 - 90)
            a2 = math.radians(k * 120 + 90)
            pts1.append((31.5 + math.cos(a1) * 24, 31.5 + math.sin(a1) * 24))
            pts2.append((31.5 + math.cos(a2) * 24, 31.5 + math.sin(a2) * 24))
        d.polygon(pts1, outline=(*core_c, 230))
        d.polygon(pts2, outline=(*main_c, 230))
        for k in range(8):
            ang = math.radians(k * 45)
            rx, ry = int(31.5 + math.cos(ang) * 27), int(31.5 + math.sin(ang) * 27)
            d.rectangle([rx - 1, ry - 1, rx + 1, ry + 1], fill=(*core_c, 255))
        img.save(os.path.join(VFX_DIR, fn))

    # Crisp Pixel Slash Crescent (64x64)
    img = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    px = img.load()
    for y in range(64):
        for x in range(64):
            d1 = math.hypot(x - 28, y - 32)
            d2 = math.hypot(x - 20, y - 32)
            if 18 <= d1 <= 29 and d2 >= 21 and x >= 18:
                core = (22 <= d1 <= 26 and d2 >= 24)
                px[x, y] = (255, 255, 255, 255) if core else (255, 236, 170, 210)
    img.save(os.path.join(VFX_DIR, "vfx_slash_arc.png"))

    # Pixel Star Spark Particle (16x16)
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.line([(8, 1), (8, 14)], fill=(255, 255, 255, 255), width=2)
    d.line([(1, 8), (14, 8)], fill=(255, 255, 255, 255), width=2)
    d.rectangle([6, 6, 9, 9], fill=(255, 255, 255, 255))
    img.save(os.path.join(VFX_DIR, "vfx_spark.png"))


def main():
    make_grass()
    make_forest()
    make_stone_cobble("tile_stone.png", [(78, 74, 76), (118, 114, 112), (144, 138, 134), (174, 168, 160)], mossy=False)
    make_stone_cobble("tile_ruins.png", [(64, 58, 74), (104, 98, 118), (130, 124, 146), (160, 154, 178)], mossy=True, rune=True)
    make_stone_cobble("tile_fortress_wall.png", [(38, 34, 48), (68, 62, 82), (88, 82, 106), (114, 106, 134)], mossy=True)
    make_bridge()
    make_water()
    make_light_altar()
    make_dark_rift()
    make_cliff()
    make_pixel_props()
    make_vfx_textures()
    print("Generated 10 pixel-perfect 32x32 terrain tiles, 5 pixel props, and 5 pixel VFX textures!")


if __name__ == "__main__":
    main()
