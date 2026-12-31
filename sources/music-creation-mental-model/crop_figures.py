"""Cut the three studio illustrations out of source-images/spectrum.jpg.

Run: uv run --with pillow python crop_figures.py
"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "artifacts" / HERE.name / "img"
FIGURES = {
    "tier-web": (110, 272, 580, 448),
    "tier-desk": (765, 272, 1235, 448),
    "tier-studio": (1375, 266, 1935, 450),
}

source = Image.open(HERE / "source-images" / "spectrum.jpg").convert("RGB")
for name, box in FIGURES.items():
    source.crop(box).save(OUT / f"{name}.jpg", quality=90)
    print(name, box)
