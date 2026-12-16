"""Make src/maui/board/pieces.js from a folder of SVG chess pieces.

    python -I tools/make_pieces.py <folder>

The folder holds kl.svg, qd.svg and so on: piece letter, then l(ight) or
d(ark). Only needed to change the piece set.
"""
import base64
import pathlib
import re
import sys

folder = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).parent.parent / "src" / "maui" / "board" / "pieces.js"

urls = []
for colour in "ld":
    for piece in "pnbrqk":
        text = (folder / f"{piece}{colour}.svg").read_text(encoding="utf-8")
        text = re.sub(r"<\?xml.*?\?>|<!DOCTYPE.*?>|<!--.*?-->", "", text, flags=re.S)
        if "<svg" not in text or "<script" in text:
            sys.exit(f"{piece}{colour}.svg is not a plain SVG picture")
        # A viewBox lets the 45x45 drawings scale.
        if "viewBox" not in text:
            text = text.replace("<svg", '<svg viewBox="0 0 45 45"', 1)
        text = re.sub(r">\s+<", "><", text).strip()
        urls.append("data:image/svg+xml;base64," + base64.b64encode(text.encode()).decode())

lines = ["// Chess pieces by Colin M.L. Burnett; licence in PIECES-LICENSE.txt.",
         "// Written by tools/make_pieces.py. 1-6 are white P N B R Q K, 7-12 black.",
         "export const PIECES = [null,"]
lines += [f"  '{u}'," for u in urls] + ["];", ""]
out.write_text("\n".join(lines), encoding="utf-8", newline="\n")
print(f"{out}: {len(urls)} pieces, {out.stat().st_size} bytes")
