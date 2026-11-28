"""Build the single self-hosted variable font from the project's own text.

Source: Segoe UI Variable (Windows). Output: WOFF2, wght/opsz axes kept.
Only glyphs actually used in RU/ASCII strings are kept, so the file stays small.
Run: python scripts/subset_font.py
"""

from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE = Path(r"C:\Windows\Fonts\SegUIVar.ttf")
TARGET = ROOT / "public" / "fonts" / "signal-variable.woff2"
TEXT_GLOBS = ("*.html", "src/**/*.ts", "content/**/*.yml", "data/**/*.json", "public/**/*.txt")


def used_characters() -> set[str]:
    chars = {chr(c) for c in range(0x20, 0x7F)}
    for pattern in TEXT_GLOBS:
        for path in ROOT.glob(pattern):
            if "node_modules" in path.parts or "dist" in path.parts:
                continue
            try:
                chars.update(path.read_text(encoding="utf-8"))
            except (UnicodeDecodeError, OSError):
                continue
    return {c for c in chars if ord(c) >= 0x20}


def main() -> None:
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    font = TTFont(SOURCE)
    # OpenType layout is not used by the console; dropping it avoids the
    # device-variation store bug in Segoe UI Variable's GDEF table.
    for tag in ("GDEF", "GPOS", "GSUB", "MATH", "JSTF"):
        if tag in font:
            del font[tag]
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = []
    options.name_IDs = [1, 2, 4, 6]
    options.glyph_names = False
    options.hinting = False
    options.notdef_outline = True
    options.drop_tables += ["DSIG", "GDEF", "GPOS", "GSUB", "vhea", "vmtx", "VORG"]
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=[ord(c) for c in used_characters()])
    subsetter.subset(font)
    # Keep the weight axis (variable font), fix optical size to the console size.
    instantiateVariableFont(font, {"opsz": 14}, inplace=True, optimize=True)
    font.flavor = "woff2"
    font.save(TARGET)
    print(f"{TARGET}: {TARGET.stat().st_size} bytes")


if __name__ == "__main__":
    main()
