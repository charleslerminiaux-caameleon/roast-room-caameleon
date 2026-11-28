#!/usr/bin/env python3
"""Cut a fighter sprite sheet into the Roast Room's frames.

A sheet is one image of the same character in several poses on a flat dark background
(the style of the sheets in this repo: 16-bit beat-'em-up fighters, facing right).
This removes the background, finds each pose, and writes five PNGs to app/public/portraits/:

    <key>-base.png   standing ready          <key>-open.png   mouth wide open (talking)
    <key>-mid.png    mouth half open         <key>-blink.png  eyes closed
    <key>-face.png   a square head shot for the bars, the feed and the verdict

Every frame of every character shares one canvas size and stands on its bottom edge, so the
room can place them by their feet and they keep their relative sizes.

    python tools/cut_sprites.py <key> <sheet.png> --frames base,open,mid,blink [--scale 0.9]
        [--region x0,y0,x1,y1] [--tol 26] [--list out.png]

--frames are 0-based pose numbers, left to right then top to bottom. Run once with
--list out.png to see the numbered poses, then again with the ones you picked.
Needs Pillow, numpy and scipy (pip install pillow numpy scipy). The room itself needs none of them.
"""
import argparse, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

CANVAS = (400, 440)  # every frame, every character
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "public", "portraits")


def poses(path, region=None, tol=26):
    im = Image.open(path).convert("RGB")
    if region:
        im = im.crop(region)
    a = np.asarray(im).astype(int)
    corners = np.concatenate([a[:12, :12].reshape(-1, 3), a[-12:, -12:].reshape(-1, 3), a[:12, -12:].reshape(-1, 3)])
    bgc = np.abs(a - np.median(corners, axis=0)).sum(axis=2) <= tol
    lab, n = ndi.label(bgc)
    edge = (set(lab[0, :]) | set(lab[-1, :]) | set(lab[:, 0]) | set(lab[:, -1])) - {0}
    bg = np.isin(lab, list(edge))
    sizes = ndi.sum(bgc, lab, range(1, n + 1))
    bg |= np.isin(lab, [i + 1 for i, v in enumerate(sizes) if v > 500])  # gaps between legs and arms
    fg = ndi.binary_opening(~bg, iterations=1)
    lab2, n2 = ndi.label(fg)
    areas = ndi.sum(fg, lab2, range(1, n2 + 1))
    out = []
    for i, (sl, area) in enumerate(zip(ndi.find_objects(lab2), areas)):
        if area < 8000:
            continue
        m = lab2[sl] == i + 1
        px = np.asarray(im)[sl]
        h = m.shape[0]
        dark = px.max(axis=2) < 26
        for y in range(h - 1, int(h * 0.93), -1):  # the ground shadow under the feet
            row = m[y]
            if not row.any():
                continue
            if (dark[y] & row).sum() > 0.75 * row.sum():
                m[y] = False
            else:
                break
        rows, cols = np.where(m.any(axis=1))[0], np.where(m.any(axis=0))[0]
        m, px = m[rows[0]:rows[-1] + 1, cols[0]:cols[-1] + 1], px[rows[0]:rows[-1] + 1, cols[0]:cols[-1] + 1]
        out.append((sl[0].start // 300, sl[1].start, Image.fromarray(np.dstack([px, (m * 255).astype(np.uint8)]), "RGBA")))
    out.sort(key=lambda t: (t[0], t[1]))
    return [t[2] for t in out]


def crisp(im, colors=96):
    """Hard alpha and a small palette: smaller files, and no soft fringe on the dark street."""
    a = np.asarray(im).copy()
    a[..., 3] = np.where(a[..., 3] > 110, 255, 0)
    return Image.fromarray(a, "RGBA").quantize(colors, method=Image.Quantize.FASTOCTREE)


def place(pose, scale):
    w, h = max(1, round(pose.width * scale)), max(1, round(pose.height * scale))
    p = pose.resize((w, h), Image.LANCZOS)
    alpha = np.asarray(p)[..., 3] > 110
    feet = np.where(alpha[int(h * 0.9):].any(axis=0))[0]
    cx = (feet[0] + feet[-1]) / 2 if len(feet) else w / 2
    canvas = Image.new("RGBA", CANVAS, (0, 0, 0, 0))
    canvas.alpha_composite(p, (round(CANVAS[0] / 2 - cx), CANVAS[1] - h))
    return canvas


def face(frame):
    a = np.asarray(frame)[..., 3] > 110
    rows = np.where(a.any(axis=1))[0]
    top, h = rows[0], rows[-1] - rows[0]
    side = int(h * 0.3)
    head = np.where(a[top:top + max(3, int(h * 0.035))].any(axis=0))[0]
    cx = (head[0] + head[-1]) / 2 + side * 0.04
    x0 = int(max(0, min(frame.width - side, cx - side / 2)))
    y0 = max(0, top - int(side * 0.06))
    return frame.crop((x0, y0, x0 + side, y0 + side)).resize((96, 96), Image.LANCZOS)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("key"); ap.add_argument("sheet")
    ap.add_argument("--frames", default="0,1,1,0"); ap.add_argument("--scale", type=float, default=0.9)
    ap.add_argument("--region"); ap.add_argument("--tol", type=int, default=26); ap.add_argument("--list")
    ap.add_argument("--silhouette", action="store_true", help="write the frames as a dark mystery fighter")
    o = ap.parse_args()
    ps = poses(o.sheet, tuple(int(v) for v in o.region.split(",")) if o.region else None, o.tol)
    if not ps:
        sys.exit("cut_sprites: no pose found; try another --tol or --region")
    if o.list:
        sh = Image.new("RGB", (sum(p.width + 12 for p in ps), max(p.height for p in ps) + 24), (190, 60, 190))
        x = 0
        for i, p in enumerate(ps):
            sh.paste(p, (x, 24), p); ImageDraw.Draw(sh).text((x + 4, 4), str(i), fill="white"); x += p.width + 12
        sh.save(o.list); print(f"cut_sprites: {len(ps)} poses listed in {o.list}"); return
    idx = [int(v) for v in o.frames.split(",")]
    os.makedirs(OUT, exist_ok=True)
    made = {}
    for shape, i in zip(["base", "open", "mid", "blink"], idx):
        f = place(ps[i], o.scale)
        if o.silhouette:
            a = np.asarray(f).copy(); on = a[..., 3] > 110
            edge = on & ~ndi.binary_erosion(on, iterations=3)
            a[on] = (22, 16, 40, 255); a[edge] = (86, 70, 140, 255); a[~on] = 0
            f = Image.fromarray(a, "RGBA")
        made[shape] = f
        crisp(f).save(os.path.join(OUT, f"{o.key}-{shape}.png"), optimize=True)
    crisp(face(made["base"])).save(os.path.join(OUT, f"{o.key}-face.png"), optimize=True)
    print(f"cut_sprites: {o.key} ({', '.join(made)}, face)")


if __name__ == "__main__":
    main()
