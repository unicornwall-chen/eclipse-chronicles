#!/usr/bin/env python3
"""
Production HD-2D Sprite & Portrait Processor for Eclipse Chronicles.
Extracts crisp transparent pixel-art sprites from solid chroma-key artwork,
removes edge spill cleanly, derives matching Dark-Empire pixel-art enemy variants,
builds 4-frame 512x128 animated sprite sheets, and crafts 256x256 framed portraits.
"""
import os
import glob
import math
import colorsys
from collections import deque
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ART_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/25f167b2-1a15-4c00-b76a-7337513f4cbd"
OUT_SPRITE_DIR = "/home/antigravity/eclipse_chronicles/assets/sprites"
OUT_PORTRAIT_DIR = "/home/antigravity/eclipse_chronicles/assets/portraits"

os.makedirs(OUT_SPRITE_DIR, exist_ok=True)
os.makedirs(OUT_PORTRAIT_DIR, exist_ok=True)

SOURCES = {
    "hero_paladin":    {"pattern": "sp_hero_paladin_*.jpg",    "key": "magenta", "align": "light",   "accent": (255, 224, 110)},
    "priestess_light": {"pattern": "sp_priestess_light_*.jpg", "key": "magenta", "align": "light",   "accent": (255, 232, 130)},
    "shadow_blade":    {"pattern": "sp_shadow_blade_*.jpg",    "key": "green",   "align": "dark",    "accent": (196, 98, 255)},
    "arcane_mage":     {"pattern": "sp_arcane_mage_*.jpg",     "key": "green",   "align": "neutral", "accent": (92, 224, 255)},
    "dragon_lancer":   {"pattern": "sp_dragon_lancer_*.jpg",   "key": "green",   "align": "light",   "accent": (120, 212, 255)},
    "holy_ranger":     {"pattern": "sp_holy_ranger_*.jpg",     "key": "magenta", "align": "light",   "accent": (255, 226, 108)},
    "dark_knight":     {"pattern": "sp_dark_knight_*.jpg",     "key": "green",   "align": "dark",    "accent": (255, 72, 112)},
}


def is_bg_pixel(r, g, b, key_mode, tol=88):
    if key_mode == "magenta":
        # Bright magenta: high R, low G, high B
        return (r > 155 and b > 155 and g < 135 and (min(r, b) - g) > 55) or (
            abs(r - 255) + abs(g - 0) + abs(b - 255) < tol * 2.1
        )
    else:
        # Bright green: high G, low R, low B
        return (g > 150 and r < 140 and b < 140 and (g - max(r, b)) > 52) or (
            abs(r - 0) + abs(g - 255) + abs(b - 0) < tol * 2.1
        )


def chroma_key_extract(path, key_mode):
    img = Image.open(path).convert("RGBA")
    # Downsample slightly first? Better to key at 512x512 for fast & ultra-clean edge detection
    img = img.resize((512, 512), Image.BILINEAR)
    w, h = img.size
    px = img.load()

    # 1. BFS Flood-Fill from all 4 borders so interior character colors are never accidentally punched out!
    visited = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if is_bg_pixel(r, g, b, key_mode):
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, a = px[x, y]
                if is_bg_pixel(r, g, b, key_mode):
                    visited[y][x] = True
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, a = px[nx, ny]
                if is_bg_pixel(r, g, b, key_mode):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # 2. Also remove enclosed interior background holes (between legs/arms/bowstring) that strongly match key color
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if key_mode == "magenta" and r > 185 and b > 185 and g < 90 and (min(r, b) - g) > 105:
                px[x, y] = (0, 0, 0, 0)
            elif key_mode == "green" and g > 185 and r < 95 and b < 95 and (g - max(r, b)) > 100:
                px[x, y] = (0, 0, 0, 0)

    # 3. Two-pass fringe cleanup + color despill on pixels bordering transparency
    for _ in range(2):
        to_clear = []
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                adj_trans = (
                    px[x - 1, y][3] == 0 or px[x + 1, y][3] == 0 or
                    px[x, y - 1][3] == 0 or px[x, y + 1][3] == 0
                )
                if adj_trans:
                    if key_mode == "magenta":
                        spill = min(r, b) - g
                        if spill > 24:
                            to_clear.append((x, y))
                        elif spill > 6:
                            # Despill magenta tint into clean dark outline/neutral
                            new_r = min(r, g + 18)
                            new_b = min(b, g + 18)
                            px[x, y] = (new_r, g, new_b, a)
                    else:
                        spill = g - max(r, b)
                        if spill > 24:
                            to_clear.append((x, y))
                        elif spill > 6:
                            new_g = min(g, max(r, b) + 12)
                            px[x, y] = (r, new_g, b, a)
        for x, y in to_clear:
            px[x, y] = (0, 0, 0, 0)

    # 4. Crop tightly to non-transparent bounding box
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    return img


def remap_dark_faction(src_img, variant):
    """Create cohesive dark-faction pixel-art enemy sprite by hue/value remapping."""
    out = src_img.copy()
    px = out.load()
    w, h = out.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 10:
                continue
            hue, sat, val = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
            # Preserve dark pixel outlines
            if val < 0.18:
                continue
            if variant == "dark_soldier":
                # Turn bright silver armor -> gunmetal violet, blue cape -> deep crimson-violet, gold sword -> crimson blade
                if sat < 0.22:
                    # Armor / metal -> dark slate-violet steel
                    nr, ng, nb = colorsys.hsv_to_rgb(0.74, 0.24, val * 0.56)
                elif 0.52 <= hue <= 0.72:
                    # Blue cape -> dark royal purple
                    nr, ng, nb = colorsys.hsv_to_rgb(0.78, min(1.0, sat * 0.95), val * 0.62)
                elif 0.08 <= hue <= 0.18:
                    # Gold / hair -> glowing crimson-magenta runes & dark iron hair
                    nr, ng, nb = colorsys.hsv_to_rgb(0.92, min(1.0, sat * 1.1), val * 0.82)
                else:
                    nr, ng, nb = colorsys.hsv_to_rgb(0.76, sat * 0.6, val * 0.65)
            elif variant == "dark_archer":
                # Turn emerald hair/cape -> deep shadow violet, white leather -> obsidian slate, gold bow -> glowing amethyst
                if 0.22 <= hue <= 0.48:
                    # Green -> midnight violet
                    nr, ng, nb = colorsys.hsv_to_rgb(0.77, min(1.0, sat * 0.85), val * 0.52)
                elif sat < 0.2:
                    # White tunic -> dark charcoal armor
                    nr, ng, nb = colorsys.hsv_to_rgb(0.73, 0.22, val * 0.48)
                elif 0.09 <= hue <= 0.18:
                    # Gold bow & arrow -> luminous magenta-purple energy
                    nr, ng, nb = colorsys.hsv_to_rgb(0.84, min(1.0, sat * 1.1), min(1.0, val * 0.95))
                else:
                    nr, ng, nb = colorsys.hsv_to_rgb(hue, sat * 0.75, val * 0.82)
            elif variant == "dark_mage":
                # Turn navy blue mage -> obsidian-crimson warlock with magenta crystal & purple flames
                if 0.50 <= hue <= 0.72:
                    # Blue hat/robe -> deep obsidian violet
                    nr, ng, nb = colorsys.hsv_to_rgb(0.79, min(1.0, sat * 0.95), val * 0.55)
                elif 0.45 <= hue < 0.56:
                    # Cyan wand crystal -> bright neon magenta
                    nr, ng, nb = colorsys.hsv_to_rgb(0.86, 0.95, min(1.0, val * 1.05))
                elif 0.08 <= hue <= 0.18:
                    # Gold stars/trim -> blood-orange eclipse gold
                    nr, ng, nb = colorsys.hsv_to_rgb(0.95, min(1.0, sat * 1.05), val * 0.92)
                else:
                    nr, ng, nb = colorsys.hsv_to_rgb(hue, sat * 0.8, val * 0.78)
            else:
                nr, ng, nb = r / 255.0, g / 255.0, b / 255.0
            px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
    return out


def build_4frame_sheet(clean_sprite, accent_rgb):
    """Build a crisp 512x128 4-frame HD-2D sprite sheet with idle, bounce, attack VFX, and hurt."""
    sheet = Image.new("RGBA", (512, 128), (0, 0, 0, 0))
    # Normalize height to ~106px inside 128x128 frame, keeping aspect ratio & pixel crispness
    sw, sh = clean_sprite.size
    scale = min(114.0 / sw, 108.0 / sh)
    nw, nh = max(1, int(round(sw * scale))), max(1, int(round(sh * scale)))
    base = clean_sprite.resize((nw, nh), Image.LANCZOS)

    def place(frame_img, frame_idx, dx=0, dy=0):
        fw, fh = frame_img.size
        px = frame_idx * 128 + (128 - fw) // 2 + dx
        py = 122 - fh + dy  # Grounded foot baseline at y=122
        # Subtle ground shadow ellipse
        sh_layer = Image.new("RGBA", (512, 128), (0, 0, 0, 0))
        sd = ImageDraw.Draw(sh_layer)
        sd.ellipse([frame_idx * 128 + 34, 114, frame_idx * 128 + 94, 125], fill=(14, 10, 24, 95))
        sheet.alpha_composite(sh_layer)
        sheet.alpha_composite(frame_img, (px, py))

    # Frame 0: Crisp Idle
    place(base, 0, 0, 0)

    # Frame 1: Lively HD-2D breath / hop bounce (slightly taller + lifted 3px)
    f1 = clean_sprite.resize((max(1, int(nw * 0.98)), max(1, int(nh * 1.03))), Image.LANCZOS)
    place(f1, 1, 0, -4)

    # Frame 2: Dynamic Attack lunge forward + glowing element slash arc
    f2 = base.rotate(-7, resample=Image.BICUBIC, expand=True)
    place(f2, 2, 7, -2)
    slash_layer = Image.new("RGBA", (512, 128), (0, 0, 0, 0))
    sd = ImageDraw.Draw(slash_layer)
    x0 = 2 * 128 + 68
    sd.arc([x0 - 24, 16, x0 + 52, 106], 295, 75, fill=(*accent_rgb, 215), width=8)
    slash_glow = slash_layer.filter(ImageFilter.GaussianBlur(radius=2.5))
    sheet.alpha_composite(slash_glow)
    sd2 = ImageDraw.Draw(slash_layer)
    sd2.arc([x0 - 20, 20, x0 + 48, 102], 300, 70, fill=(255, 255, 245, 245), width=3)
    sheet.alpha_composite(slash_layer)

    # Frame 3: Hurt / Guard recoil lean-back with bright hit flash
    f3 = base.rotate(9, resample=Image.BICUBIC, expand=True)
    f3 = ImageEnhance.Brightness(f3).enhance(1.38)
    place(f3, 3, -6, 1)

    return sheet


def build_portrait(clean_sprite, align):
    """Build a gorgeous 256x256 JRPG framed bust portrait zoomed onto the upper body/face."""
    port = Image.new("RGBA", (256, 256), (18, 14, 30, 255))
    pd = ImageDraw.Draw(port)

    # Atmospheric Light / Dark / Star vertical gradient studio backdrop
    if align == "light":
        top_c, bot_c, border_c = (44, 72, 124), (24, 32, 62), (245, 206, 112, 255)
    elif align == "dark":
        top_c, bot_c, border_c = (82, 28, 78), (24, 14, 38), (206, 118, 255, 255)
    else:
        top_c, bot_c, border_c = (34, 54, 114), (18, 24, 54), (122, 224, 255, 255)

    for y in range(256):
        t = y / 255.0
        r = int(top_c[0] * (1 - t) + bot_c[0] * t)
        g = int(top_c[1] * (1 - t) + bot_c[1] * t)
        b = int(top_c[2] * (1 - t) + bot_c[2] * t)
        pd.line([(6, y), (249, y)], fill=(r, g, b, 255))

    # Soft radial highlight behind head
    glow = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([40, 24, 216, 200], fill=(*border_c[:3], 60))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=22))
    port.alpha_composite(glow)

    # Zoomed upper-body crop centered nicely on character head & chest
    sw, sh = clean_sprite.size
    crop_h = int(sh * 0.72)
    bust = clean_sprite.crop((0, 0, sw, crop_h))
    bw, bh = bust.size
    scale = min(228.0 / bw, 228.0 / bh)
    nw, nh = max(1, int(bw * scale)), max(1, int(bh * scale))
    bust_scaled = bust.resize((nw, nh), Image.LANCZOS)
    port.alpha_composite(bust_scaled, ((256 - nw) // 2, 250 - nh))

    # Crisp ornate JRPG double bevel frame
    pd = ImageDraw.Draw(port)
    pd.rectangle([0, 0, 255, 255], outline=(16, 12, 26, 255), width=6)
    pd.rounded_rectangle([5, 5, 250, 250], radius=12, outline=border_c, width=4)
    pd.rounded_rectangle([11, 11, 244, 244], radius=9, outline=(255, 245, 210, 120), width=1)
    return port


def main():
    extracted = {}
    for name, cfg in SOURCES.items():
        matches = sorted(glob.glob(os.path.join(ART_DIR, cfg["pattern"])))
        if not matches:
            raise FileNotFoundError(f"No source image found for {name}")
        clean = chroma_key_extract(matches[-1], cfg["key"])
        extracted[name] = clean

        sheet = build_4frame_sheet(clean, cfg["accent"])
        sheet.save(os.path.join(OUT_SPRITE_DIR, f"{name}.png"))
        port = build_portrait(clean, cfg["align"])
        port.save(os.path.join(OUT_PORTRAIT_DIR, f"{name}.png"))
        print(f"[OK] {name}: extracted {clean.size} -> 512x128 sheet & 256x256 portrait")

    # Derive cohesive matching Dark Empire pixel-art grunts
    derived_specs = [
        ("dark_soldier", "hero_paladin", (215, 72, 130)),
        ("dark_archer",  "holy_ranger",  (196, 86, 255)),
        ("dark_mage",    "arcane_mage",  (232, 78, 255)),
    ]
    for name, base_name, accent in derived_specs:
        clean = remap_dark_faction(extracted[base_name], name)
        sheet = build_4frame_sheet(clean, accent)
        sheet.save(os.path.join(OUT_SPRITE_DIR, f"{name}.png"))
        port = build_portrait(clean, "dark")
        port.save(os.path.join(OUT_PORTRAIT_DIR, f"{name}.png"))
        print(f"[OK] {name} (dark-faction pixel variant of {base_name}) -> 512x128 sheet & 256x256 portrait")


if __name__ == "__main__":
    main()
