#!/usr/bin/env python3
"""Builds an animated GIF from a list of screenshots: make_gif.py frames.json out.gif [scale]
frames.json = [{"file": "a.png", "ms": 120}, ...]  (ms = how long the frame stays on screen in the GIF)
Needs Pillow. Equal neighbouring frames are merged, the colours are reduced to one shared palette."""
import json, sys
from PIL import Image, ImageChops

def main():
    frames = json.load(open(sys.argv[1]))
    out = sys.argv[2]
    scale = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
    imgs, durs = [], []
    for f in frames:
        im = Image.open(f["file"]).convert("RGBA")
        bg = Image.new("RGBA", im.size, (0, 0, 0, 255))   # round watches: transparent corners become black
        im = Image.alpha_composite(bg, im).convert("RGB")
        if scale != 1.0:
            im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.NEAREST)
        if imgs and ImageChops.difference(imgs[-1], im).getbbox() is None:
            durs[-1] += max(20, int(f["ms"]))
            continue
        imgs.append(im)
        durs.append(max(20, int(f["ms"])))   # GIF delays are in 10 ms steps, below 20 ms most viewers play at 100 ms
    if not imgs:
        sys.exit("no frames")
    pal = imgs[0].quantize(colors=255, method=Image.MEDIANCUT)
    q = [im.quantize(palette=pal, dither=Image.NONE) for im in imgs]
    q[0].save(out, save_all=True, append_images=q[1:], duration=durs, loop=0, optimize=False, disposal=1)
    print("wrote %s: %d frames, %.1f s" % (out, len(q), sum(durs) / 1000.0))

main()
