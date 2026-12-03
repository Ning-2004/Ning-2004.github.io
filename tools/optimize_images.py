"""Make web-sized copies of the site's photos.

Usage (from the repository root):
    python3 tools/optimize_images.py           # only photos without web copies
    python3 tools/optimize_images.py --force   # redo everything

Needs Pillow (pip install pillow). Originals are never changed.
For every photo in images/photography/ it writes:
    images/photography/web/<name>-640.jpg    grid thumbnail
    images/photography/web/<name>-1800.jpg   large copy for the photo viewer
For every pet photo listed in PET_CROPS (images/pets/) it writes a square
    images/pets/web/<name>-600.jpg
It also refreshes the Stockholm banner, the link-preview image and the
portrait in images/web/. Location data (EXIF/GPS) is dropped; the colour
profile is kept so colours look right.
"""
import os
import sys

from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTOS = os.path.join(ROOT, "images", "photography")
GALLERY_OUT = os.path.join(PHOTOS, "web")
MISC_OUT = os.path.join(ROOT, "images", "web")
BANNER_SOURCE = "IMG_3308.jpeg"
EXTENSIONS = (".jpg", ".jpeg", ".png")
PETS = os.path.join(ROOT, "images", "pets")
PETS_OUT = os.path.join(PETS, "web")
# Square crop of each pet photo: (left, top, side) in source pixels.
PET_CROPS = {
    "dog-lake.jpg": (250, 120, 960),
    "cat-chair.jpg": (0, 0, 1500),
    "dog-path.jpg": (656, 0, 844),
    "cat-laptop.jpg": (0, 0, 1500),
}


def load(path):
    image = Image.open(path)
    icc = image.info.get("icc_profile")
    return ImageOps.exif_transpose(image).convert("RGB"), icc


def save(image, icc, path, quality):
    options = {"quality": quality, "optimize": True, "progressive": True}
    if icc:
        options["icc_profile"] = icc
    image.save(path, "JPEG", **options)


def fit_width(image, width):
    if image.width <= width:
        return image.copy()
    return image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)


def fit_box(image, size):
    copy = image.copy()
    copy.thumbnail((size, size), Image.LANCZOS)
    return copy


def main():
    force = "--force" in sys.argv
    os.makedirs(GALLERY_OUT, exist_ok=True)
    os.makedirs(MISC_OUT, exist_ok=True)

    for name in sorted(os.listdir(PHOTOS)):
        if not name.lower().endswith(EXTENSIONS):
            continue
        stem = os.path.splitext(name)[0]
        thumb_path = os.path.join(GALLERY_OUT, f"{stem}-640.jpg")
        full_path = os.path.join(GALLERY_OUT, f"{stem}-1800.jpg")
        if not force and os.path.exists(thumb_path) and os.path.exists(full_path):
            continue
        image, icc = load(os.path.join(PHOTOS, name))
        thumb = fit_width(image, 640)
        save(thumb, icc, thumb_path, 74)
        save(fit_box(image, 1800), icc, full_path, 80)
        print(f"{stem}: w: {thumb.width}, h: {thumb.height}")

    os.makedirs(PETS_OUT, exist_ok=True)
    for name, (left, top, side) in PET_CROPS.items():
        source = os.path.join(PETS, name)
        out_path = os.path.join(PETS_OUT, os.path.splitext(name)[0] + "-600.jpg")
        if not os.path.exists(source) or (not force and os.path.exists(out_path)):
            continue
        image, icc = load(source)
        square = image.crop((left, top, left + side, top + side)).resize((600, 600), Image.LANCZOS)
        save(square, icc, out_path, 80)
        print(f"{name}: 600 x 600")

    banner = os.path.join(PHOTOS, BANNER_SOURCE)
    if os.path.exists(banner):
        image, icc = load(banner)
        for width in (1200, 2400):
            save(fit_width(image, width), icc, os.path.join(MISC_OUT, f"stockholm-{width}.jpg"), 76)
        preview = ImageOps.fit(image, (1200, 630), Image.LANCZOS, centering=(0.5, 0.55))
        save(preview, icc, os.path.join(MISC_OUT, "og-image.jpg"), 80)

    portrait = os.path.join(ROOT, "images", "portrait.jpg")
    if os.path.exists(portrait):
        image, icc = load(portrait)
        save(fit_width(image, 720), icc, os.path.join(MISC_OUT, "portrait-720.jpg"), 82)

    print("Done.")


if __name__ == "__main__":
    main()
