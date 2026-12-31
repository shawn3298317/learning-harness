"""Cut the page's figures out of source-images/ into the published img/ folder.

Run: uv run --with pillow python crop_figures.py
Coordinates are in a 2000x1125 space, whatever the real size of the source image.
"erase" polygons (baked-in arrows and labels) are filled by blending, column by
column, from the background just above to the background just below.
"""
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "artifacts" / HERE.name / "img"


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


FIGURES = {
    "ch2-1-sculpt": ("geometry", (60, 366, 652, 980), [rect(515, 600, 656, 758)]),
    "ch2-2-retopo": ("geometry", (704, 366, 1290, 980), [rect(700, 598, 817, 756), rect(1123, 598, 1302, 756)]),
    "ch2-3-bake": ("geometry", (1346, 385, 1940, 970), [[(1340, 594), (1350, 594), (1411, 677), (1350, 758), (1340, 758)]]),
    "ch2-4-rigging": ("rigging", (58, 300, 652, 1040), [rect(560, 600, 656, 686)]),
    "ch2-5-skinning": ("rigging", (790, 296, 1298, 1040), [[(1156, 634), (1206, 602), (1302, 602), (1302, 682), (1206, 682), (1156, 652)]]),
    "ch2-6-animation": ("rigging", (1348, 300, 1944, 1010), [[(1340, 600), (1368, 600), (1370, 580), (1437, 643), (1370, 706), (1368, 684), (1340, 684)]]),
    "ch3-naive": ("frame-budget", (42, 564, 842, 985), [rect(100, 614, 289, 726), rect(596, 614, 824, 708), rect(596, 856, 808, 950), rect(548, 832, 598, 878)]),
    "ch3-proxy": ("frame-budget", (1158, 564, 1958, 985), [rect(1190, 614, 1405, 726), rect(1719, 614, 1935, 726), rect(1714, 856, 1945, 950), rect(1670, 838, 1716, 878)]),
}


def erase(im, polygon, k):
    mask = Image.new("1", im.size)
    ImageDraw.Draw(mask).polygon([(x * k, y * k) for x, y in polygon], fill=1)
    x0, y0, x1, y1 = mask.getbbox()
    px, m = im.load(), mask.load()
    for x in range(x0, x1):
        ys = [y for y in range(y0, y1) if m[x, y]]
        if not ys:
            continue
        top, bottom = ys[0], ys[-1]

        def average(rows):
            cells = [px[c, r] for r in rows for c in range(max(0, x - 4), min(im.width, x + 5))]
            return [sum(c[i] for c in cells) / len(cells) for i in range(3)]

        a = average(range(top - 4, top - 1))
        b = average(range(bottom + 2, bottom + 5))
        for y in ys:
            t = (y - top) / max(1, bottom - top)
            px[x, y] = tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3))


for name, (source, box, erasures) in FIGURES.items():
    im = Image.open(HERE / "source-images" / f"{source}.jpeg").convert("RGB")
    k = im.width / 2000
    for polygon in erasures:
        erase(im, polygon, k)
    out = im.crop([round(v * k) for v in box])
    out.save(OUT / f"{name}.jpg", quality=90)
    print(name, out.size)
