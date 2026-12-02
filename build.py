#!/usr/bin/env python3
"""Inline src/ into one self-contained file: dist/index.html (fonts, pictures and scripts inside it)."""
import argparse, base64, json, pathlib, re

HERE = pathlib.Path(__file__).resolve().parent
SRC = HERE / 'src'
OUT = HERE / 'dist' / 'index.html'
FS = HERE / 'node_modules' / '@fontsource-variable'

LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
HEBREW = 'U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F'

FONTS = [
    ('FRL', 'frank-ruhl-libre/files/frank-ruhl-libre-hebrew-wght-normal.woff2', '300 900', HEBREW),
    ('FRL', 'frank-ruhl-libre/files/frank-ruhl-libre-latin-wght-normal.woff2', '300 900', LATIN),
    ('Heebo', 'heebo/files/heebo-hebrew-wght-normal.woff2', '100 900', HEBREW),
    ('Heebo', 'heebo/files/heebo-latin-wght-normal.woff2', '100 900', LATIN),
    ('JBM', 'jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2', '100 800', LATIN),
]


def font_css():
    out = []
    for fam, rel, wght, rng in FONTS:
        b64 = base64.b64encode((FS / rel).read_bytes()).decode()
        out.append("@font-face{font-family:'%s';font-style:normal;font-display:swap;font-weight:%s;"
                   "src:url(data:font/woff2;base64,%s) format('woff2');unicode-range:%s}" % (fam, wght, b64, rng))
    return ''.join(out)


def avatars(folder):
    """Players' photos media/players/pNN.webp (192 x 192), inlined when they exist; the page draws the rest."""
    out = {}
    for f in sorted(pathlib.Path(folder).glob('p[0-9][0-9].webp')):
        out[f.stem] = 'data:image/webp;base64,' + base64.b64encode(f.read_bytes()).decode()
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(OUT))
    ap.add_argument('--players', default=str(HERE / 'media' / 'players'))
    a = ap.parse_args()
    out_path = pathlib.Path(a.out)
    html = (SRC / 'index.html').read_text()
    html = html.replace('/*FONTS*/', font_css())
    html = re.sub(r'<link rel="stylesheet" href="([\w.-]+\.css)">', lambda m: '<style>\n' + (SRC / m.group(1)).read_text() + '</style>', html)
    av = avatars(a.players)
    html = html.replace('<script src="i18n.js"></script>', '<script>window.__AVATARS = ' + json.dumps(av) + ';</script>\n<script src="i18n.js"></script>')

    def js(m):
        code = (SRC / m.group(1)).read_text()
        return '<script>\n' + code.replace('</script', '<\\/script') + '</script>'
    html = re.sub(r'<script src="([^"]+)"></script>', js, html)
    media = HERE / 'media'
    cache = {}
    def img(m):
        n = m.group(1)
        if n not in cache:
            cache[n] = 'data:image/webp;base64,' + base64.b64encode((media / n).read_bytes()).decode()
        return cache[n]
    html = re.sub(r'\.\./media/([\w-]+\.webp)', img, html)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(html)
    print(f'{out_path} {out_path.stat().st_size / 1024:.0f} KB, {len(av)} player photo(s)')


if __name__ == '__main__':
    main()
