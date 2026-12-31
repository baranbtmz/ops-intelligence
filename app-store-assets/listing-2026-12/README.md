# Shopify App Store listing, draft (SR-06)

Nothing here is loaded by the product. Open `index.html` for the preview. The texts to paste are in `listing-texts.md`.

| File | Use |
|---|---|
| `icon-1200.png` | App icon, 1200 x 1200 |
| `00-feature-image.png` | Feature image, 1600 x 900 |
| `01-` to `06-` | Desktop images, 1600 x 900 |
| `07-mobile.png`, `source/captures/mobile-*.png` | Mobile view, composed and plain |

To rebuild, from the repository root (needs the packages of `requirements_api.txt`, Playwright and Pillow):

1. `python app-store-assets/listing-2026-12/source/sample_store_usd.py` starts the sample store in US dollars on this machine.
2. In `source/`: `node capture.cjs desktop` (then `insights`, `planning`, `business`, `mobile`) and `H=690 NAME=scene-tall node render-scene.cjs`.
3. Change headings or layout in `source/images.html`, the icon in `source/icon.svg`, then `node export.cjs`. It fails when a text leaves its frame or covers a screen.
4. Change texts in `source/listing.json`, then `python build_page.py`. It fails above Shopify's length limits.

What differs from the product's own demo: dollar prices (lira prices divided by ten), English product names, one sales channel, and the demo bar, setup reminder and round shortcut buttons are hidden. Every calculation is the product's own.
