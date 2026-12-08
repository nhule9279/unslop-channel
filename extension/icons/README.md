# Extension icons

`icon.svg` is the source. The PNGs next to it are rendered from it at 16, 32, 48 and 128 px and are copied into the build as they are, so the build needs no image tools.

To redraw after changing the SVG, render each size with a headless browser (any tool that writes a transparent PNG at the exact size works), then run `npm run build:extension` and `npm test`.
