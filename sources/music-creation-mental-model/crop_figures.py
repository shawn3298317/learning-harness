"""Cut illustrations out of source-images/, and paint over labels that were drawn wrong.

Run: uv run --with pillow python crop_figures.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "artifacts" / HERE.name / "img"
# name: (source, crop box, enlargement, patches)
# A patch is (box to cover, point whose color covers it), both in pixels of the crop.
FIGURES = {
    "tier-web": ("spectrum", (110, 272, 580, 448), 1, []),
    "tier-desk": ("spectrum", (765, 272, 1235, 448), 1, []),
    "tier-studio": ("spectrum", (1375, 266, 1935, 450), 1, []),
    # The notebook said "LYINGS"
    "stage-write": ("pipeline", (62, 295, 326, 442), 3, [((28, 36, 75, 56), (50, 58))]),
    # The end of the ruler was a broken "16"
    "stage-comp": ("micro-operations", (68, 290, 484, 514), 2, [((391, 6, 410, 21), (380, 12))]),
    "stage-pitch": ("micro-operations", (531, 290, 942, 514), 2, []),
    # Room names move to HTML, because "stereo guitar cabs" pointed at guitars. The torn doorway becomes a wall.
    "stage-rooms": ("micro-operations", (531, 664, 942, 874), 2, [
        ((180, 57, 275, 77), (178, 80)), ((28, 134, 106, 172), (60, 180)), ((168, 174, 290, 196), (160, 190)),
        ((314, 134, 395, 172), (350, 180)), ((82, 117, 127, 150), (60, 180)), ((80, 123, 128, 129), (40, 126)),
    ]),
    # The labels on the meter were not words
    "stage-master": ("pipeline", (1360, 300, 1610, 442), 3, [
        ((193, 119, 226, 131), (190, 125)), *[((220, y, 238, y + 6), (240, y + 3)) for y in (40, 59, 79, 98, 113)], ((181, 49, 192, 119), (178, 100)),
    ]),
}

for name, (source, box, scale, patches) in FIGURES.items():
    image = Image.open(HERE / "source-images" / f"{source}.jpg").convert("RGB").crop(box)
    draw = ImageDraw.Draw(image)
    for area, point in patches:
        draw.rectangle(area, fill=image.getpixel(point))
    if scale > 1:
        image = image.resize((image.width * scale, image.height * scale), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 60, 2))
    image.save(OUT / f"{name}.jpg", quality=90)
    print(name, image.size)
