# Shopify App Store media, December 2026

Scripts that made the media package `OPS-Shopify-Media` (reviewer screencast, promotional video, images). The videos and images are not in the repository; the owner has them, and they are in the project files.

What is on the screens: the real application, running on the local sample server with invented USD data. The Playwright scripts walk through it and store each state. The cursor, zoom, voice and captions are added afterwards, and waiting time is shortened. Installation, permissions, Shopify's plan page and the return to OPS are a real screen recording from a development store.

| Step | File |
|---|---|
| Sample server | `../listing-2026-12/source/sample_store_usd.py` |
| Desktop and mobile images | `desk2.cjs`, `mob.cjs`, `st.cjs` |
| Bottom menu on a phone size | `navt.cjs` |
| Reviewer walkthrough | `rec.cjs`, `cards.cjs`, texts in `lines.json`, edited by `edit.py`, joined by `asm.py` |
| Real installation and plan recording | `real.py` |
| Promotional video | `promo.html`, `promo.cjs`, `clip.cjs`, texts in `plines.json`, `pmix.py`, `music.py`, `penc.py` |
| Voice and word times | `say.py` (Kokoro 82M, voice af_heart, Apache 2.0), `words.py` (faster-whisper) |

The accounts and keys in the scripts are the test values of `scripts/qa/local_qa_harness.py`; they open nothing outside that server.
