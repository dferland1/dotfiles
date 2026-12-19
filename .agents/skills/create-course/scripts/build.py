"""Inline the stylesheet and local images into one self-contained HTML file.

Usage: python3 -I build.py <source.html> <course.css> <image-dir> <output.html>
The source uses {{STYLE}} inside <style> and src="img/<file>" for images.
"""
import base64
import mimetypes
import re
import sys

src, css, imgdir, out = sys.argv[1:5]
html = open(src, encoding="utf-8").read().replace("{{STYLE}}", open(css, encoding="utf-8").read())


def inline(match: re.Match) -> str:
    path = f"{imgdir}/{match.group(1)}"
    mime = mimetypes.guess_type(path)[0] or "application/octet-stream"
    data = base64.b64encode(open(path, "rb").read()).decode()
    return f'src="data:{mime};base64,{data}"'


html = re.sub(r'src="img/([^"]+)"', inline, html)
open(out, "w", encoding="utf-8").write(html)
