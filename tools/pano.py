# A wide, soft-focus park by a lake, painted with numpy: the view beyond the far edge of the table in the hero.
# Light from the upper left (the copy side). Bands, as fractions of the height: trees to 0.36, water 0.36-0.50,
# lawn below, a bench on the lawn at 37 % of the width. A photograph with the same bands can replace this file.
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
rng = np.random.default_rng(11)
W, H = 3240, 600
def lerp(a, b, t): return a + (b - a) * t
def col(h): h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], float)
yy, xx = np.mgrid[0:H, 0:W].astype(float)
SH, LK = 0.355, 0.155          # far shore, depth of the water
shore = int(SH * H); lake_h = int(LK * H); top = shore + lake_h + 3
img = np.zeros((H, W, 3), float)
# sky
t = np.clip(yy / (SH * H), 0, 1)[..., None]
sky = lerp(col('#9CC8DE'), col('#F6E6BC'), t ** 0.75)
glow = np.exp(-(((xx - 0.10 * W) / (0.42 * W)) ** 2 + ((yy - 0.10 * H) / (0.50 * H)) ** 2))[..., None]
img[:] = sky + glow * (col('#FFEEC2') - sky) * 0.9
def layer(): return Image.new('RGBA', (W, H), (0, 0, 0, 0))
def comp(base, lay, blur=0):
    if blur: lay = lay.filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(lay, float); al = a[..., 3:4] / 255.0
    return base * (1 - al) + a[..., :3] * al
# far hills in haze
hz = layer(); d = ImageDraw.Draw(hz); pts = [(0, SH * H)]
for i in range(0, 25): pts.append((i * W / 24, (0.20 + 0.035 * np.sin(i * 0.7 + 0.8) + 0.015 * np.sin(i * 2.3)) * H))
pts += [(W, SH * H)]; d.polygon(pts, fill=(126, 162, 152, 255)); img = comp(img, hz, 9)
def crowns(n, y0, y1, r0, r1, dark, mid, light, seed, blur):
    g = np.random.default_rng(seed); lay = layer(); d = ImageDraw.Draw(lay)
    for x in np.sort(g.uniform(-0.02 * W, 1.02 * W, n)):
        r = g.uniform(r0, r1) * H; y = g.uniform(y0, y1) * H; k = g.uniform(0, 1)
        base = lerp(col(dark), col(mid), k)
        d.ellipse([x - r, y - r * 0.9, x + r, y + r * 1.3], fill=tuple(base.astype(int)) + (255,))
        for j in range(16):
            a = g.uniform(0, 2 * np.pi); rr = r * g.uniform(0.22, 0.5); q = g.uniform(0.35, 1.0)
            cx = x + np.cos(a) * r * 0.9 * q; cy = y + np.sin(a) * r * 0.85 * q
            lit = (-np.cos(a) * 0.6 - np.sin(a) * 0.8)   # left and up = lit
            c = lerp(col(mid), col(light), np.clip(0.45 + 0.5 * lit + g.uniform(-.15, .15), 0, 1)) if lit > -0.2 else lerp(col(dark), col(mid), g.uniform(0, .5))
            d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=tuple(c.astype(int)) + (235,))
    return lay.filter(ImageFilter.GaussianBlur(blur))
img = comp(img, crowns(70, 0.215, 0.30, 0.05, 0.085, '#3F6E55', '#5C8F6A', '#8DB582', 1, 6))
img = img + 0.20 * (col('#EDE6C8') - img) * ((yy[..., None] > 0.12 * H) & (yy[..., None] < SH * H))
img = comp(img, crowns(46, 0.17, 0.285, 0.075, 0.135, '#1F4A2C', '#3A7A43', '#8CBE5E', 2, 4.5))
def big(x, y, r, seed):
    g = np.random.default_rng(seed); lay = layer(); d = ImageDraw.Draw(lay)
    d.rectangle([x - r * 0.07, y, x + r * 0.07, (SH + 0.01) * H], fill=(44, 32, 24, 255))
    for j in range(50):
        a = g.uniform(0, 2 * np.pi); q = g.uniform(0, 1) ** 0.6; rr = r * g.uniform(0.16, 0.34)
        cx = x + np.cos(a) * r * q; cy = y - r * 0.25 + np.sin(a) * r * 0.72 * q
        lit = (-np.cos(a) * 0.6 - np.sin(a) * 0.8) * q
        c = lerp(col('#2C6A36'), col('#A2CC66'), np.clip(0.4 + 0.6 * lit + g.uniform(-.12, .12), 0, 1)) if lit > -0.15 else lerp(col('#143A22'), col('#255C30'), g.uniform(0, 1))
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=tuple(c.astype(int)) + (245,))
    return lay.filter(ImageFilter.GaussianBlur(3.2))
for x, y, r, s in [(0.035, 0.15, 0.20, 11), (0.47, 0.13, 0.19, 12), (0.80, 0.155, 0.17, 13), (0.985, 0.12, 0.22, 14)]:
    img = comp(img, big(x * W, y * H, r * H, s))
ft = layer(); d = ImageDraw.Draw(ft); d.rectangle([0, (SH - 0.055) * H, W, SH * H], fill=(26, 58, 36, 235)); img = comp(img, ft, 5)
bk = layer(); d = ImageDraw.Draw(bk)
for i in range(190):
    x = rng.uniform(0, W); y = rng.uniform(0.05, SH - 0.02) * H; r = rng.uniform(4, 14)
    a = int(rng.uniform(40, 150) * (0.35 + 0.65 * (1 - x / W)))
    c = lerp(col('#FFF3C4'), col('#DFF2A0'), rng.uniform(0, 1)); d.ellipse([x - r, y - r, x + r, y + r], fill=tuple(c.astype(int)) + (a,))
img = comp(img, bk, 1.5)
# the lake
src = img[shore - int(lake_h * 2.2):shore][::-1]
mir = Image.fromarray(src.clip(0, 255).astype(np.uint8)).resize((W, lake_h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(3))
mir = np.asarray(mir.resize((W // 7, lake_h), Image.BICUBIC).resize((W, lake_h), Image.BICUBIC), float)
ty = (np.arange(lake_h) / lake_h)[:, None, None]
img[shore:shore + lake_h] = lerp(mir * 0.52 + col('#7FB2D4') * 0.48, col('#CFE6F0'), ty * 0.55)
gl = layer(); d = ImageDraw.Draw(gl)
for i in range(1500):
    x = rng.uniform(-0.02 * W, 0.75 * W) if rng.random() < .8 else rng.uniform(0, W)
    y = shore + rng.uniform(0.12, 0.95) * lake_h; l = rng.uniform(6, 36); a = int(rng.uniform(60, 210) * (0.3 + 0.7 * (1 - x / W)))
    d.line([x - l, y, x + l, y], fill=(255, 250, 226, a), width=int(rng.integers(1, 3)))
img = comp(img, gl, 0.9)
bank = layer(); d = ImageDraw.Draw(bank)
d.rectangle([0, shore - 3, W, shore + 2], fill=(34, 66, 40, 200)); d.rectangle([0, shore + lake_h - 2, W, shore + lake_h + 8], fill=(60, 106, 54, 255))
img = comp(img, bank, 2.0)
# the lawn
t = np.clip((yy - top) / (H - top), 0, 1)[..., None]
lawn = lerp(col('#78AC52'), col('#3B7A3A'), t ** 0.9)
lawn = lawn + (col('#BEDB70') - lawn) * (np.clip(1 - xx / (0.8 * W), 0, 1)[..., None] ** 1.4) * 0.30 * (1 - t * 0.6)
m = (yy >= top)[..., None]; img = np.where(m, lawn, img)
sh = layer(); d = ImageDraw.Draw(sh)
for i in range(24):
    x = rng.uniform(0, 1.05) * W; y = top + rng.uniform(0.03, 0.75) * (H - top); w = rng.uniform(0.035, 0.085) * W; h = rng.uniform(0.02, 0.06) * H
    d.ellipse([x - w * 0.4, y - h, x + w * 1.4, y + h], fill=(24, 66, 36, int(rng.uniform(55, 115))))
for i in range(30):
    x = rng.uniform(-0.05, 1.0) * W; y = top + rng.uniform(0.0, 0.8) * (H - top); w = rng.uniform(0.025, 0.07) * W; h = rng.uniform(0.012, 0.04) * H
    d.ellipse([x - w, y - h, x + w, y + h], fill=(212, 232, 124, int(rng.uniform(40, 95))))
img = np.where(m, comp(img, sh, 13), img)
# mown bands, faint, running away from the viewer
band = (np.sin((xx - W / 2) / (yy - top + 0.9 * H) * 22.0) > 0)[..., None]
img = np.where(m, img * np.where(band, 1.035, 0.975), img)
# the bench
bx, by, bw = 0.37 * W, top + 0.24 * (H - top), 0.047 * W
bn = layer(); d = ImageDraw.Draw(bn); wood, dark = (98, 66, 42, 255), (56, 38, 26, 255)
d.ellipse([bx - bw * 0.45, by + bw * 0.20, bx + bw * 0.85, by + bw * 0.36], fill=(18, 52, 30, 150))
for k in range(3): d.rectangle([bx - bw / 2, by - bw * (0.30 - 0.085 * k), bx + bw / 2, by - bw * (0.245 - 0.085 * k)], fill=wood)
d.rectangle([bx - bw / 2 - 3, by + bw * 0.02, bx + bw / 2 + 3, by + bw * 0.078], fill=wood)
for sx in (-0.44, 0.44): d.rectangle([bx + sx * bw - 4, by - bw * 0.31, bx + sx * bw + 4, by + bw * 0.25], fill=dark)
d.line([bx - bw / 2, by + bw * 0.02, bx + bw / 2, by + bw * 0.02], fill=(170, 128, 84, 255), width=2)
img = comp(img, bn, 1.3)
out = Image.fromarray(img.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3.4))
a = np.asarray(out, float) * np.array([1.03, 1.0, 0.94]) + 2 + rng.normal(0, 1.4, (H, W, 1))
out = Image.fromarray(a.clip(0, 255).astype(np.uint8))
small = out.resize((2160, 400), Image.LANCZOS)
small.save('park-pano.webp', 'WEBP', quality=76, method=6)
small.crop((300, 0, 1500, 400)).save('pano-crop.png')
import os; print(os.path.getsize('park-pano.webp'), 'bytes', small.size, 'far shore', SH, 'lawn from', round(top / H, 3), 'bench at x', 0.37)
