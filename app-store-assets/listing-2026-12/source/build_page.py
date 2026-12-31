"""Builds the preview page (index.html) and the plain text file (listing-texts.md) from listing.json, and checks Shopify's length limits.
Run from anywhere:  python build_page.py"""
import html, json
from pathlib import Path
from PIL import Image
S = Path(__file__).resolve().parent; D = S.parent
L = json.loads((S / "listing.json").read_text(encoding="utf-8")); e = lambda t: html.escape(str(t))
BANNED = ("best", "first app", "only app", "guarantee", "#1", "shopify", "%")
rows = [("name", L["name"]), ("introduction", L["introduction"]), ("details", L["details"])] + [("feature", {"text": f, "limit": 80}) for f in L["features"]["items"]]
for k, r in rows:
    assert len(r["text"]) <= r["limit"], (k, len(r["text"]))
for t in [r["text"] for _, r in rows] + [L["subtitle"]["text"]]:
    assert not any(b in t.lower() for b in BANNED), t
assert len(L["terms"]) <= 5
for i in L["images"]:
    assert Image.open(D / i["file"]).size == (1600, 900), i["file"]
assert Image.open(D / "icon-1200.png").size == (1200, 1200)
n = lambda r: f'{len(r["text"])}/{r["limit"]}'

md = [f"# OPS Intelligence: Shopify App Store listing draft (SR-06)\n\nDraft, not submitted. Images show an invented sample store.\n\n**App name** ({n(L['name'])}): {L['name']['text']}\n\n**App card subtitle:** {L['subtitle']['text']}\n\n**App introduction** ({n(L['introduction'])}): {L['introduction']['text']}\n\n**App details** ({n(L['details'])}): {L['details']['text']}\n\n## Features\n"]
md += [f"- {f} ({len(f)}/80)" for f in L["features"]["items"]]
md += ["\n## Search terms\n", ", ".join(L["terms"]), "\n## Category\n", f"Primary: {L['category']}\n\nSecondary: {L['category2']}", "\n## Links\n"] + [f"- {k}: {v}" for k, v in L["links"].items()]
md += ["\n## Image alt texts\n"] + [f"- `{i['file']}`: {i['alt']}" for i in L["images"]]
md += ["\n## Promotional video storyboard (SR-07, about 2 minutes)\n", "Shopify asks for a 2 to 3 minute promotional video with at most 25% screen recording. This plan has about 28 seconds. The reviewer's step-by-step screencast is a separate video.\n", "| Time | Picture | Text on screen | Kind |", "|---|---|---|---|"] + ["| " + " | ".join(r) + " |" for r in L["storyboard"]]
(D / "listing-texts.md").write_text("\n".join(md) + "\n", encoding="utf-8")

imgs = L["images"]
fig = lambda i: f'<figure><a href="{i["file"]}"><img src="{i["file"]}" alt="{e(i["alt"])}" width="1600" height="900" loading="lazy"></a><figcaption><b>{e(i["need"])}</b><span>{e(i["role"])}. {e(i["proof"])}</span></figcaption></figure>'
page = f'''<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>OPS mağaza sayfası önizlemesi</title>
<meta name="claude:search" content="Preview of the draft Shopify App Store listing for OPS Intelligence: icon, feature image, six feature images, a mobile image, listing texts with character counts, a video storyboard and open points. Cream and gold brand look.">
<style>
@font-face{{font-family:Newsreader;src:url(fonts/newsreader-latin-wght-normal.woff2),url(../../assets/fonts/newsreader-latin-wght-normal.woff2);font-weight:200 800;unicode-range:U+0-FF,U+2000-206F,U+20AC}}
@font-face{{font-family:Newsreader;src:url(fonts/newsreader-latin-ext-wght-normal.woff2),url(../../assets/fonts/newsreader-latin-ext-wght-normal.woff2);font-weight:200 800;unicode-range:U+100-2FF}}
@font-face{{font-family:"DM Sans";src:url(fonts/dm-sans-latin-wght-normal.woff2),url(../../assets/fonts/dm-sans-latin-wght-normal.woff2);font-weight:100 1000;unicode-range:U+0-FF,U+2000-206F,U+20AC}}
@font-face{{font-family:"DM Sans";src:url(fonts/dm-sans-latin-ext-wght-normal.woff2),url(../../assets/fonts/dm-sans-latin-ext-wght-normal.woff2);font-weight:100 1000;unicode-range:U+100-2FF}}
*{{box-sizing:border-box;min-width:0}}
body{{margin:0;color-scheme:light;background:#FBF7EF;color:#17140E;font:17px/1.55 "DM Sans",sans-serif;overflow-x:clip}}
h1,h2{{font-family:Newsreader,serif;font-weight:580;letter-spacing:-.022em;line-height:1.05;margin:0;text-wrap:balance}}
h1{{font-size:clamp(34px,5vw,52px)}}h2{{font-size:clamp(28px,3.6vw,38px);margin-bottom:22px}}
p{{margin:0}}a{{color:#7D5A17}}a:focus-visible{{outline:3px solid #C9963A;outline-offset:3px}}
img{{display:block;width:100%;height:auto}}
section,header{{padding:clamp(36px,6vw,72px) max(16px,calc((100vw - 1200px)/2))}}
header{{display:grid;grid-template-columns:120px 1fr;gap:28px;align-items:center;padding-bottom:28px}}
header img{{border-radius:26px}}header p{{font-size:20px;color:#4A463C;margin-top:8px}}
.note{{padding-block:0 28px;color:#5F574A;font-size:15px}}
#hero{{padding-block:0}}#hero img,figure img{{border-radius:18px;box-shadow:0 0 0 1px #E3D9C6}}
.row{{display:grid;grid-template-columns:1fr 1fr;gap:36px 28px}}
figure{{margin:0}}figcaption{{padding:12px 4px 0}}figcaption b{{display:block;font-weight:650}}figcaption span{{color:#5F574A;font-size:15px}}
.copy{{background:#F3EAD6;display:grid;grid-template-columns:3fr 2fr;gap:24px 56px}}.copy h2{{grid-column:1/-1;margin:0}}
dl{{margin:0}}dt{{font-weight:650;font-size:15px;color:#7D5A17;margin-top:20px}}dt:first-child{{margin-top:0}}dt i{{font-style:normal;font-weight:450;color:#5F574A}}dd{{margin:3px 0 0;overflow-wrap:anywhere}}dd li{{margin:4px 0}}ul{{margin:0;padding-left:20px}}
.board{{list-style:none;margin:20px 0 0;padding:0;border-top:1px solid #DDD0B5}}.board li{{display:grid;grid-template-columns:56px 5fr 4fr 150px;gap:18px;padding:13px 0;border-bottom:1px solid #DDD0B5}}.board b{{font-variant-numeric:tabular-nums}}.board span{{color:#5F574A;font-size:15px}}
#open{{background:#241F18;color:#F6EFE0}}#open div{{display:grid;grid-template-columns:1fr 1fr;gap:26px 48px}}#open h3{{font-size:18px;margin:0 0 4px;color:#F4C55F}}#open p{{font-size:16px}}
@media(max-width:760px){{.row,.copy,#open div{{grid-template-columns:1fr}}header{{grid-template-columns:76px 1fr;gap:16px}}header img{{border-radius:17px}}header p{{font-size:17px}}.board li{{grid-template-columns:48px 1fr}}.board li>:nth-child(n+3){{grid-column:2}}}}
</style></head><body>
<header><img src="icon-1200.png" alt="App icon: a three-floor building whose middle floor is lit in gold" width="1200" height="1200"><div><h1>{e(L["name"]["text"])}</h1><p lang="en">{e(L["subtitle"]["text"])}</p></div></header>
<section class="note">Taslak, başvuru gönderilmedi. Bu sayfa varlıkları bir arada gösterir, mağazadaki gerçek yerleşim değildir. Ekranlar gerçek uygulamadan alındı; mağaza ve rakamlar uydurma örnek veridir.</section>
<section id="hero"><a href="{imgs[0]["file"]}"><img src="{imgs[0]["file"]}" alt="{e(imgs[0]["alt"])}" width="1600" height="900"></a></section>
<section><h2>Altı görsel, altı farklı soru</h2><div class="row">{"".join(fig(i) for i in imgs[1:7])}</div></section>
<section style="padding-top:0"><h2>Mobil görünüm</h2>{fig(imgs[7])}</section>
<section class="copy"><h2>Listeleme metinleri</h2><dl lang="en">
<dt>App introduction <i>{n(L["introduction"])}</i></dt><dd>{e(L["introduction"]["text"])}</dd>
<dt>App details <i>{n(L["details"])}</i></dt><dd>{e(L["details"]["text"])}</dd>
<dt>Features <i>en fazla 80 karakter, en uzunu {max(map(len,L["features"]["items"]))}</i></dt><dd><ul>{"".join(f"<li>{e(f)}</li>" for f in L["features"]["items"])}</ul></dd></dl>
<dl><dt>Uygulama adı <i>{n(L["name"])}, değişmedi</i></dt><dd>{e(L["name"]["text"])}</dd><dt>Arama terimleri <i>5/5</i></dt><dd lang="en">{e(", ".join(L["terms"]))}</dd><dt>Ana kategori</dt><dd lang="en">{e(L["category"])}</dd><dt>İkinci kategori</dt><dd lang="en">{e(L["category2"])}</dd><dt>Bağlantılar</dt><dd>{"<br>".join(f'<a href="{e(v)}">{e(k)}</a>' if v.startswith("http") else e(v) for k,v in L["links"].items())}</dd></dl></section>
<section><h2>Tanıtım videosu planı (SR-07)</h2><p>Yaklaşık 2 dakika, bunun 28 saniyesi ekran kaydı. Shopify 2-3 dakikalık tanıtım videosu ve en fazla %25 ekran kaydı öneriyor. İnceleyicinin adım adım demo videosu ayrı hazırlanacak.</p>
<ol class="board">{"".join(f'<li><b>{e(a)}</b><div>{e(b)}</div><div lang="en">{e(c)}</div><span>{e(d)}</span></li>' for a,b,c,d in L["storyboard"])}</ol></section>
<section id="open"><h2>Başvurudan önce kapanması gerekenler</h2><div>{"".join(f"<article><h3>{e(a)}</h3><p>{e(b)}</p></article>" for a,b in L["open"])}</div></section>
</body></html>'''
(D / "index.html").write_text(page, encoding="utf-8")
print("limits ok;", n(L["introduction"]), n(L["details"]), [len(f) for f in L["features"]["items"]])
