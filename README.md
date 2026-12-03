# Ning-2004.github.io

Personal website of Yuning Wang, served by GitHub Pages at <https://ning-2004.github.io/>.
Plain HTML, CSS and JavaScript; there is no build step.

## Files

| Path | What it holds |
| --- | --- |
| `index.html` | Page structure and all **English** text |
| `assets/js/i18n.js` | **Swedish** (`sv`) and **Traditional Chinese** (`zh-Hant`) text, and the photo list |
| `assets/js/main.js` | Language switch, dark mode, menu, photo viewer |
| `assets/css/style.css` | All styling (colours are set at the top) |
| `assets/cv_wang_yuning.pdf` | The CV linked from the page |
| `images/photography/` | Original photos (not loaded by the page) |
| `images/photography/web/`, `images/web/` | Web-sized copies the page uses |
| `tools/optimize_images.py` | Makes those web-sized copies |

## Editing text

Every translatable element in `index.html` has a key, for example
`<li data-i18n="exp_hko_p1">…English…</li>`. The Swedish and Chinese versions
live under the same key in `assets/js/i18n.js`. When you change an English
sentence, change its two translations too. If a key is missing, the page falls
back to English, and when you preview locally the browser console says which
key is missing.

## Languages

English is the default. Visitors switch with **EN / SV / 中文** in the header;
the choice is remembered. Links can open a language directly:
`?lang=sv` or `?lang=zh-Hant`.

## Adding a photo

1. Put the original in `images/photography/`.
2. Run `python3 tools/optimize_images.py` (needs Pillow: `pip install pillow`).
   It prints the thumbnail size, e.g. `IMG_1234: w: 640, h: 480`.
3. Add an entry to `photos` in `assets/js/i18n.js` with that size, the place
   and year, and a short description in all three languages.

## Preview locally

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.
