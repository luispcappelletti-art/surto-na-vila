import os
import sys
from PIL import Image, ImageDraw

def main():
    if len(sys.argv) < 3:
        print("Usage: gen_icons.py <input_image> <android_res_dir>")
        sys.exit(1)

    src_path = sys.argv[1]
    res_dir = sys.argv[2]

    img = Image.open(src_path).convert("RGBA")
    w, h = img.size
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    img = img.crop((left, top, left + side, top + side))

    densities = {
        "mdpi": 48,
        "hdpi": 72,
        "xhdpi": 96,
        "xxhdpi": 144,
        "xxxhdpi": 192,
    }

    for density, size in densities.items():
        out_dir = os.path.join(res_dir, f"mipmap-{density}")
        os.makedirs(out_dir, exist_ok=True)

        # Standard square icon with subtle rounded corner
        sq = img.resize((size, size), Image.Resampling.LANCZOS)
        mask_sq = Image.new("L", (size * 2, size * 2), 0)
        d_sq = ImageDraw.Draw(mask_sq)
        radius = int(size * 2 * 0.18)
        d_sq.rounded_rectangle([0, 0, size * 2 - 1, size * 2 - 1], radius=radius, fill=255)
        mask_sq = mask_sq.resize((size, size), Image.Resampling.LANCZOS)
        out_sq = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        out_sq.paste(sq, (0, 0), mask_sq)
        out_sq.save(os.path.join(out_dir, "ic_launcher.png"), "PNG")

        # Round icon with antialiased circular mask
        mask_rd = Image.new("L", (size * 4, size * 4), 0)
        d_rd = ImageDraw.Draw(mask_rd)
        d_rd.ellipse([0, 0, size * 4 - 1, size * 4 - 1], fill=255)
        mask_rd = mask_rd.resize((size, size), Image.Resampling.LANCZOS)
        out_rd = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        out_rd.paste(sq, (0, 0), mask_rd)
        out_rd.save(os.path.join(out_dir, "ic_launcher_round.png"), "PNG")

    # Adaptive icon foreground (432x432 with ~18% safe-zone margin around central art)
    fg_dir = os.path.join(res_dir, "drawable-xxxhdpi")
    os.makedirs(fg_dir, exist_ok=True)
    canvas_size = 432
    inner_size = int(canvas_size * 0.72)  # leaves ~14% per side inside adaptive mask (full art visible!)
    inner = img.resize((inner_size, inner_size), Image.Resampling.LANCZOS)
    fg = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    offset = (canvas_size - inner_size) // 2
    # Soft circular mask on foreground so edges blend into background #102027
    mask_fg = Image.new("L", (inner_size * 2, inner_size * 2), 0)
    d_fg = ImageDraw.Draw(mask_fg)
    d_fg.rounded_rectangle([0, 0, inner_size * 2 - 1, inner_size * 2 - 1], radius=int(inner_size * 0.42), fill=255)
    mask_fg = mask_fg.resize((inner_size, inner_size), Image.Resampling.LANCZOS)
    fg.paste(inner, (offset, offset), mask_fg)
    fg.save(os.path.join(fg_dir, "ic_launcher_foreground.png"), "PNG")

    # Adaptive icon XMLs
    anydpi_dir = os.path.join(res_dir, "mipmap-anydpi-v26")
    os.makedirs(anydpi_dir, exist_ok=True)
    adaptive_xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
"""
    for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        with open(os.path.join(anydpi_dir, name), "w", encoding="utf-8") as f:
            f.write(adaptive_xml)

    # colors.xml, strings.xml, styles.xml
    values_dir = os.path.join(res_dir, "values")
    os.makedirs(values_dir, exist_ok=True)
    with open(os.path.join(values_dir, "colors.xml"), "w", encoding="utf-8") as f:
        f.write("""<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#102027</color>
    <color name="splash_bg">#0b101b</color>
</resources>
""")

    print("Generated all Android icons and adaptive resources successfully.")

if __name__ == "__main__":
    main()
