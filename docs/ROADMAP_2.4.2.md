# OPS ana yol haritası (Experience 2.4.2 ve sonrası)

Kaynak: Baran'ın 30 Aralık 2026 tarihli ana geliştirme planı. Bu dosya sıradaki işi seçmek için tek yerdir. Durum tablosu her paketten sonra güncellenir; dosya, test ve yayın ayrıntısı `PROGRESS.md` içindedir. Yeni oturum: önce bu tabloyu, sonra `PROGRESS.md` ilk satırını oku, "Sıradaki" olandan devam et. Projeyi yeniden analiz etme.

Durumlar: **Yayında** = kod canlı ve testli. **Kısmi** = bir bölümü canlı, eksiği yazılı. **Dış onay** = Shopify'ı ya da Baran'ı bekliyor. "Yayında", gerçek mağazada doğrulandı demek değildir.

| Sıra | Paket | Durum | Kanıt | Açık kalan |
|---|---|---|---|---|
| 1 | 06A Müşteri verisi koruma (PCD) | Yayında, dış onay | PR 48, `f24af86` | `shopify app deploy`; yedek, iki adımlı giriş ve personel erişimi kanıtı Baran'da; formun gönderimi |
| 2 | 05A Günlük özet ve stok güveni | Yayında | PR 50 `a83002b`, `test_stock_and_shares.py` | Tedarikçi girilince adet teslim süresini içeriyor (05B2); 14 günlük uyarı OPS varsayımı |
| 3 | 06B Shopify veri mutabakatı | Kısmi: test mağazasıyla karşılaştırıldı | PR 50 `a83002b`, PR 51 `9acc846`, PR 52 `3f6f1f2`, `test_shopify_reconciliation.py` | Vergi, indirim, iade, iptal ve hediye kartı için test siparişi; `read_customers` yeniden yetki; `read_all_orders` onayı gelmedi |
| 4 | 06C Yayın, listeleme, başvuru | Kısmi: hazırlık yapıldı, başvuru yok | PR 54 `7ff6c81`: güncel uygunluk tablosu, inceleyici yönergesi, örnek mağaza seçilen dilde; listeleme taslağı `claude/project-thread-t70v7w` | 06B kanıtı, sonra `shopify app deploy` (Baran'ın onayı ve hesabı), tarih ve portal kontrolü |
| 5 | 01 Durum bildirimi, hesap ayrımı, sol panel | Yayında | PR 41, `57c2a02` | Gerçek Safari ve telefon denenmedi |
| 6 | 02 Ayarlar, mağaza merkezi, demo | Yayında | PR 42, `d301d64` | Demoda giriş, ödeme ve kampanya adımı denenemez |
| 7 | 03 Ana sayfa sahnesi | Yayında | PR 42, `d301d64` | Gerçek Safari ve telefon denenmedi |
| 8 | 04 Benim OPS'im | Yayında | PR 44 `a26bcdb`, PR 45 `d011a62`, PR 55 `71f7bba` (logo, konu başına uyarı) | Gerçek Safari ve telefon denenmedi |
| 9 | 07 Shopify içi ekran ve hız | Kısmi | PR 47, 49; tek düğme, dil geçişi, örnek mağaza ve WebKit testi PR 51 `9acc846` | Gerçek Shopify Admin'de hız ölçümü ve telefon denemesi |
| 10 | 05B1 Talep tahmini | Yayında, PR 56 `411b9a2` | `forecast_demand`, `test_demand_forecast.py`, `forecast.spec.mjs` | Gerçek mağazanın sonraki satışlarıyla karşılaştırma; sezon ve kampanya hesaba katılmıyor |
| 11 | 05B2 Stok ve tedarik planı | Yayında, PR 57 `2a2d945` | `supply_plan.py`, `test_supply_plan.py`, `supply_plan.spec.mjs` | Günlük özet uyarısı hâlâ 14 gün; raf ömrü, tedarikçi kapasitesi ve değişken teslim süresi yok |
| 12 | 05C1 Finans içgörüleri | Yayında, PR 58 `eac6b88` | `order_report.py`; kâr tablosu PR 45; vergi ve indirim PR 50; kargo PR 52 | Vergili, iadeli ve hediye kartlı gerçek sipariş |
| 13 | 05C2 Müşteri içgörüleri | Yayında, PR 59 `e415592` | `customer_insights.py`, `test_customer_insights.py`, `customer_insights.spec.mjs` | Müşteri izni olan gerçek mağaza ve gerçek reklam hesabı; 60 günden eski siparişler için `read_all_orders` |
| 14 | 05D Üretim planlama | Başlamadı | | Önce kullanıcı ihtiyacı |
| 15 | 08A Hafıza ve günlük | Yayında, PR 60 `078477d` | `decision_effect.py`, `test_memory_journal_08a.py`, `journal_effect.spec.mjs` | Karar karşılaştırması son 90 günle sınırlı; gerçek mağazada denenmedi |
| 16 | 08B Gelişim ve görevler | Yayında, PR 61 `eba9e64` | `ops_hq_v2.py`, `test_progress_08b.py`, `progress_measured.spec.mjs` | Gerçek mağazada denenmedi; yalnızca satış etkisi ölçülüyor |
| 17 | 08C Circle | Yayında, PR 62 `bedb0b9` | `main.py`, `ops_hq_v2.py`, `test_ops_circle.py`, `ops_circle.spec.mjs` | Canlıda henüz üye içeriği yok; gerçek üyelerle denenmedi |
| 18 | 08D Kurucu paneli (HQ) | Yayında, PR 63 `d0629a4` | `ops_hq_records.py`, `ops_hq_founder.py`, `ops-hq.js`, `test_ops_hq_records_08d.py`, `ops_hq.spec.mjs` | Canlı panelde kurucu hesabıyla denenmedi; pazar büyüklüğü ve giderleri kurucu girer |
| 19 | 08E Marka ve pazarlama | Yayında, PR 63 `d0629a4` | `ops_hq_records.py`, `marketing.js`, `test_ops_hq_records_08d.py`, `ops_hq.spec.mjs` | Gerçek kampanya yok; kampanyadan ödeyen müşteriye kadar izleme yok; gerçek müşteri yorumu için izinli kaynak gerekiyor |

Repoda "Paket 06" adıyla çıkan PR 46, bu plandaki 06 değildir; 05'ten kalan parçalardır.

**Sıradaki:** 06B'nin vergi, indirim ve iade siparişleri ile `read_customers` izni (Baran). 07'nin kalanı gerçek Shopify panelini ve telefonu gerektiriyor. 08 tamamlandı; 05D için önce bir kullanıcı ihtiyacı gerekiyor.

Yayın kuralı: güvenli ve doğrulanmış web yayını için onay beklenmez. `shopify app deploy`, App Store başvurusu, üretim veritabanı değişikliği ve Shopify izin değişikliği ayrı onay ister.

---

Aşağısı planın kendisidir. Depo herkese açık olduğu için ağ adresleri ve destek numarası çıkarıldı; tam metin proje dosyalarındadır.

# OPS Experience 2.4.2 — Focus & Ownership
**30 Aralık 2026 · Kullanım yöntemi:** Claude Sonnet / Medium. Her seferinde yalnız bir paketi gönder. Bu dosyanın tamamını geliştirme görevi olarak gönderme. Önceki 2.4.1 kapsamını ve resmi testleri koru. Referans: son doğrulanan canlı SHA 9cc4069; başlamadan main ve hedef branch'i kontrol et. Bu paketlerde yeni bir mimari veya veritabanı migration'ı varsayma.

## 30 Aralık 2026 — Güncel durum, yeni öncelikler ve paket sırası
**23:14 TSİ.** Önceki Paket 01–05 ve ortak çalışma protokolü yürürlüktedir. Paket 01 kullanıcı tarafından tamamlandı sanılıyor; güncel SHA/kanıt yok, kapatma. Önceki canlı SHA tarihsel, yeni main ve deploy SHA'sı teyit edilmeli. Bu dosyanın tümünü Claude'a tek görev olarak verme.

### Doğrulanan ilerleme ve açık noktalar
- Shopify IP izin listesi: ülke kuralı düzeltildi, politika testinde 6→0 engel ve ardından 12 başarılı GraphQL isteği görüldü. Ağ ayrıntıları depoda tutulmaz.
- Kimlik doğrulaması onaylandı, iş ortaklığı durumu İyi (Baran teyidi). PCD 16/16 Taslak, beyanların hepsi doğrulanmış değil. Claude'a 06A gönderildi; yeniden başlatma. read_all_orders talebi gönderildi; onay henüz teyit edilmedi (TOML'da scope yok). Navigation SVG hazır, yüklendiği teyit edilmedi.
- Shopify dev mağazası ops-intelligence.myshopify.com: 26 civarı ürün/SKU, 10 hazır draft sipariş, sentetik test verisi; gerçek ödeme yok. D1 sonrasında 1 sipariş, 224,83 USD satış, 119,92 USD katkı kârı, %53,3; sonraki ekranda 2 sipariş, 3.025 USD satış, 1.858 USD katkı kârı, %61,4; 8 kritik SKU. Oranlar tutarlı; Shopify'da kaç draft tamamlandığı, işlem kuru ve gerçek maliyetler henüz tam mutabık değil. Reklam/vergi bilinmiyor. Test mağazasının canlı API akışı, gerçek müşteriden alınan ticari veri veya web sentetik demo ile aynı şey değildir.
- Dev Dashboard Duraklatıldı. Depo docs/SHOPIFY_COMPLIANCE_MATRIX.md önceki 2.1.4 customer sync ve 2 Ocak 2027 yeniden başvuru tarihi kaydediyor. Resmi e-postanın tam metni tekrar bulunamadı; portal ve e-posta şartlarını başvuru öncesi teyit et. Başarılı IP bağlantısı App Store onayı veya PCD onayı değildir.

**Önerilen sıra:** 06A (devam ediyor) → 06B ve 05A (Shopify doğruluk/veri güveni) → 06C (Shopify yayın/inceleme; dış onaylar beklenirken bağımsız işler devam) → önceki 01–04 açık tasarım işleri ve 07 (ilgili güvenlik kusurları öncelikli), ardından 05B–D ve 08. Aynı dosyada eşzamanlı çakışma olmasın. Kullanıcı web yayınlarının gereksiz durmamasını istiyor; yalnız ilgili kritik güvenlik/finans/tenant hatası ve gerçek review şartları bloklayıcı. Her alt paket ayrı görev; 5–10 dk hedefli test, 15–30 dk ara rapor, aynı kök nedene en fazla iki düzeltme, release CI bir defa. Kanıt yoksa “tamamlandı” işareti yok.

## Kanıt / öncelik
- Kullanıcı ekranında hata bandı sayfayla birlikte geliyor. Kaynak: ops-design.css:658, .od-notice position:sticky; top:82px; z-index:30. ops-exp2.js:682–684 sync_error olduğunda lastError belirliyor ancak aynı hata başarılı refresh sonrası kendiliğinden temizlenmiyor. 2322–2329 global banner. Gerçek hata sebebi ve sync zamanı ayrıca kontrol edilmeli.
- Ayarlarda “Açık hesap Demo”, “Henüz bağlı mağaza yok” ve gerçek oturum/bağlı mağaza sayısını gösteren eski kart aynı anda görülüyor. Bunun bir veri sızıntısı olduğu kesinleşmemiştir. account-connect.js:972–1004 refresh() çoklu yanıtlarını oturumun değişmediğini doğrulamadan ekrana yazar; :1058–1063 token değiştiğinde eski durum yalnızca token boşsa temizlenir. Bu, eski yanıtın yeni oturumda görünmesine yol açabilecek somut bir yarış riskidir. ops-exp2.js:2145–2153 mağaza özeti ayrı kaynak olan profit.connected_channels'dan; :2211 yeni Ayarlar ile eski slot birlikte kullanılıyor. 
- Sol panel: ops-design.css:27–28,107 mevcut krem ve çok açık border; mobil alt menü korunmalı.
- Ana sayfa: home.css:52–90 sticky stage, negatif chapter margin ve hero dock; marketing.js:357–424 gerçek sahne alanı, ölçümler ve scroll; home-scene.js:278 kamera offset. Görselde dock 3D işletmenin üzerine geliyor ve büyük boşluk var. Yalnız başlangıç/bitiş değil geçiş kareleri de düzeltilecek.
- Demo: index.html:68/136 app.html?demo=1; auth-gate.js:712–737 demo oturumu, :757–775 gerçek alana dönüş. Bu tam demo için mevcut giriş rotasıdır. Store bağlantılarının canlı durumu ile sentetik demo durumunu karıştırmamak gerekir.
- Planning: analytics_ie_engine.py:96 satış tahmini, :153–184 safety stock, ROP ve koşullu EOQ, :303 senaryo, :869–914 makro senaryo/sabit gider varsayımı zaten var. Sıfırdan aynı matematiği yazmak yerine kapsam, birim, doğruluk ve kullanıcı deneyimi geliştirilecek.

## Paket 01 — Dashboard: durum bildirimi, hesap tutarlılığı ve sol panel
**P0 hesap izolasyonu / P1 tasarım. Kullanıcı Paket 01'in tamamlanmış olabileceğini bildirdi; güncel kanıt/SHA teyidi bekleniyor, yeniden göndermeden önce kontrol et.**
Sadece ops-exp2.js, ops-design.css, account-connect.js ve doğrudan ilgili shell/QA dosyalarını incele.
1. Büyük yapışkan kırmızı hata bandını kaldır; hatayı saklama. Mağaza senkronizasyon sorunu mağaza durumunda ve KPI/özet alanının üstünde akış içinde, küçük ve net görünsün. “Son güncelleme”, “Yeniden dene”, izin yoksa “Bağlantıyı yenile”. Başarılı sync eski sync_error'ı temizlesin; unrelated hata silinmesin. Başarı mesajı geçici, işlemin yanına yakın; kritik hata kullanıcı aksiyonuna kadar erişilebilir. Hata kapanınca her render/60sn sync ile tekrar modal gibi açılmasın; gerçek durum değişirse yeniden bildir.
2. account-connect refresh için request/session generation + token/store scope kontrolü ve gerekirse abort; oturum değişiminde eski stores/marketplaces/quota/email/analysis ve DOM temizlensin. Geç gelen response reddedilsin. “Demo” ile gerçek hesap aynı anda görünmesin. Kaynak API'deki bağlantı durumu “bağlı ama veri alınamıyor” ile “mağaza yok” olarak ayrılmalı. Kayıp müşterileri/siparişleri 0 uydurma. Bu kod riski giderilmeden güvenli kabul yok. 
3. Sol sidebar yüzeyini içerikten belirgin ayır: örnek light sidebar #ECE5D9, main #FAF9F6, yan çizgi #D6CBBB; dark #1C1B18 ile #242320, çizgi #49443A. Mevcut OPS gold ve anlaşılır ikonlar. Renkler testte kontrastı karşılamalı. 260px civarı açık, 64–76px ikon rayı; üstte ok/panel ikonlu daralt-aç kontrolü, erişilebilir isim ve tooltip. Odak alanı için ana içerik alanı gerçekten genişlesin (sabit max-width/offset yeniden hesapla), grafikler ve 3D resize; mobilde mevcut bottom nav/drawer korunur. Cihaz bazında tercihi tut, tüm kullanıcılar için zorlamadan. Her ana ve sabitli analiz erişilebilir; logo, ayarlar, slogan ve yasal bağlantılar kaybolmaz.
Kabul: (1) Scroll/route değişiminde sync mesajı içeriği örtemez; başarılı sync mesajı temizler. (2) gecikmiş gerçek hesap yanıtı → demo ve demo → gerçek, reload, logout; hiçbir önceki mağaza/kimlik/plan gösterilemez. (3) açık/kapalı sidebar 1440 ve 1280, dar viewport 390; no overflow, keyboard; light/dark; Türkçe, mevcut EN/DE string pattern. (4) mevcut navigasyon/pins/3D işlevleri çalışır. 
Hedefli test: account_switch + ilgili settings/demo veya yeni küçük regression spec; responsive_demo/readability yalnız etkilenen senaryolar. Python değişmezse yeniden yerel tam pytest çalıştırma; release CI zorunlu. Güvenlik/tenant testini atlama. Konu başına iki kanıta dayalı düzeltme sınırı.

### Paket 01 ek kural — İstek iptali ve zaman aşımı
- Mevcut fetch/refresh altyapısına scope + request generation kontrolü ve AbortController ekle/yeniden kullan. Hesap/mağaza değişimi, demo giriş/çıkışı, logout ve ilgili ekranın artık ihtiyaç duymadığı isteklerde eski okumaları iptal et; yeni bağlama eski cevap/hata yazma. Aynı hesap/mağaza/parametreye ait eşzamanlı okumaları birleştir. Dil/para birimi değişiminde yalnız etkilenmiş istekleri iptal et.
- Başlangıç hedefleri (mevcut süreleri ölçüp uyumlu hale getir): bağlantı/durum okumaları 10–15 sn; genel bakış ve standart veri okumaları 20 sn. Ağır analiz ve senkronizasyon için varsa mevcut asenkron iş durumunu kullan; kullanıcı arayüzü diğer işlemleri engellemesin. 30–60 sn bekleme sınırına ulaşınca sadece beklemeyi sonlandırıp işin durumunu izlet; gerçek sunucu iptali destekleniyorsa ayrıca iptal et. API yazma/finans işlemlerine körlemesine aynı süreyi uygulama.
- Bekleme uzun sürerse “Verileri hazırlıyoruz” ve uygun yerde “Beklemeyi durdur”; iptalde yüklenme göstergesi ve kontrol durumu toparlansın. Abort edilen eski isteği hata gibi gösterme. Zaman aşımında: “Veriler beklenenden uzun sürüyor. Yeniden deneyebilirsin.” Aynı scope için son doğrulanmış veriyi tarih/eski veri etiketiyle koru; yeni hesaba asla taşıma. 401/403, çevrimdışı, geçici servis hatası ve eksik veri ayrı durumlar olsun.
- Yalnız geçici ve güvenli/idempotent GET hatalarında en fazla bir otomatik yeniden deneme; kısa artan bekleme, jitter ve varsa Retry-After koşuluna uy. Aynı anda ikinci istek açma. Kullanıcının iptali, izin hatası veya auth hatası otomatik tekrar edilmez. Süre dolduğunda sonsuz spinner/polling kalmaz; manuel yeniden deneme mümkün.
- Yazma isteğinin iptal/zaman aşımı sunucuda işlemin durduğunu kanıtlamaz. Otomatik tekrar gönderme; mevcut idempotency/iş kimliği ve yetkili durum sorgusu ile sonucu doğrula. “İşlem iptal edildi” yalnız sunucudan teyit alındığında; aksi halde “Bekleme durduruldu; işlem durumu kontrol ediliyor.” Bu pakette yeni backend/migration başlatma; desteklenmeyen gerçek iptali sonraki görev olarak kaydet.
- Kabul: kontrollü gecikme ile gerçek hesap → demo yarış testi; istek iptali, timeout, tek retry, yeniden deneme sonrası başarı, spinner toparlanması ve eski verinin izolasyonu. Mevcut testlerin ilgili vakalarını kullan; eksik kalan durum için küçük deterministik regresyon testi. Gerçek üretim işlemlerine gecikme/hata enjeksiyonu yapma.

## Paket 02 — Ayarlar & Mağaza Merkezi + demo deneyimi
**P1. Paket 01 tamamlandıktan sonra.**
Sadece renderSettings/storeSummary, account-connect legacy slot ve ilgili CSS/demoya bak. 
- Görsel plan: En üstte mağaza adı ve platform, doğru bağlantı durumu, son eşitleme, izinler; sağda tek ana eylem. Bağlı, bağlantı yok, izin eksik, geçici hata, yükleniyor, demo durumlarının tek doğru sunumu. Bilgileri aynı sayfada iki kez tekrar etme. Eski siyah/altın promo banner ile legacy hesap kartını tekrarlamak yerine tutarlı OPS kartına entegre et; mevcut OAuth, mağaza ekle/çıkar, refresh, plan/limit/permissions, billing, privacy işlevlerini koru.
- Ayarlar: Shopify öncelikli mağaza kartları, bağlanma rehberi, düzenli tercih kontrolleri (dil/para/tema/hızlı not), abonelik ve veri/gizlilik. İzin kodları yerine anlaşılır metin + gerektiğinde teknik ayrıntı. Kaynak/tarih ve bağlantı doğruluğu. Modern platform logo/isimleri yalnız yetkili/uygun kullanım.
- Demo: mevcut app.html?demo=1 rotasını kullan. Üstte açık “Örnek mağaza — 12 aylık sentetik veri”, sabit gerçek alana dönüş ve demo reset (istekli, yalnız demo). Gerçek OAuth, billing, ödeme, kampanya ve kişisel veri çağrısı yapılmamalı; gerçek entegrasyon düğmeleri demo rehberini gösterir, yapılmış işlem gibi göstermez.
- Tam tur: genel bakış, 3D'nin beş modu, finans, ürün kârı, vergi, stok, tahmin, reklam, müşteri, pazar, senaryo, rapor, AI, aksiyon, hafıza, gelişim, günlük, Circle; her ekran örnek tutarlı veri ve tıklanabilir örnek aksiyon. Demo gerçek kullanıcı KVKK/izinlerini baypas etmez. HQ sadece rol ayrı demo önizlemesi. Her ekranın tüm özelliklerinin desteklendiğini iddia etmeden mevcut demo boşluklarını kaydet.
Kabul: 3 durum connected/disconnected/demo + reauth/loading/error test; demo hesabında gerçek kimlik/mağaza/veri yok; kart değerleri birbirini tutar; 1440 ve 390, EN/DE çeviri. Test: settings_brief_3d ilgili ayar vakası, account_switch, demo_experience ilgili smoke, backend değişirse test_exp24_demo ve isolation hedefli. 
Not: Shopify gerçek API entegrasyon testi mevcut ops-intelligence.myshopify.com dev mağazasında başlatıldı; dashboard sentetik demo ayrı, üretim mağazasında test yapma.

## Paket 03 — Ana sayfa: Scroll sahnesi ve odak
**P1. Paket 02'den sonra.**
Yalnız home.css, marketing.js, home-scene.js, index.html ve home_page/layout testlerini incele.
- Mevcut 3D işletme şehri, sahneler, hareket, metinler ve fiyatlandırma/CTA'lar korunacak. Üç ayrı alan: başlık/metin, sahne, etkileşim dock'u. Dock sahnenin altında veya kenarında kendi alanında, 3D model/paranın/etiketlerin üzerinde değil. Ana sayfanın navigasyonu sahneye örtülmez. 3D gerçek canvas rect'i, dock rect'i ve metin rect'i birlikte ölçülsün; ayrı safe rect. 
- Sticky scroll geçişleri tamamen kontrollü: başlık → sahne → finans anlatımı. Büyük işlevsiz boşluk yok; kısmi geçişlerde hero copy ve dock üst üste binmiyor; kamera sahneyi yatay/dikey ortalar. Desktop 1280×720 ve 1440×900, Safari görünür alanı (adres barı ve 100svh/dvh). 390 mobilde metin ve görsel normal akış; tüm örneklerde dock wrap, etiketler taşmaz.
- Bütün metin opak/yumuşak arka yüzey; animasyon yazıya taşmasın. Reduced-motion/no-WebGL için eşdeğer kaliteli poster. Sayfada dark mode yok; SVG/3D yok edilmez; scrollbar hareketi ve aksesuarlar çakışmaz.
Kabul: 0/25/50/75/100% ve bölüm sınırlarında otomatik screenshot/rect testleri, 1280×720, 1440×900, 390; görünür metin/CTA ve sahne çakışmıyor; home_page hedefli TR ve WebKit Safari motoru smoke, EN/DE en uzun metin için mevcut vaka. Görsel baselines'ı sırf testi geçsin diye yenileme.

## Paket 04 — “Benim OPS'im” kişiselleştirme (kullanıcının kontrolü)
**P2. Önce erişim/tasarım hataları kapatılsın.**
Amaç fazla manuel form değil, kullanıcının kendi işletme alanını şekillendirmesi:
- Mevcut pin mekanizmasını geliştir: sıralama, görünürlük, favori KPI, eski varsayılan düzeni geri yükleme. İlk aşamada mevcut tercih verilerini kullan. Drag-drop varsa klavye/dokunmatik alternatif, her sayfa erişilebilir kalsın.
- İşletmemin kimliği: mağaza/marka adı, logo (varsa ve izinliyse), hedef, önem verdiği konu (kâr/stok/nakit/müşteri/büyüme). 3D bina adı, hedef katı ve renkler kişiselleştirilebilir, gerçek finansal rakam değiştirilemez. Daily Brief içeriği kendi önceliğine göre; istemediği bölüm veya bildirimi azaltabilsin.
- “Sen karar ver, OPS hesaplasın”: ürün fiyatı, maliyet, reklam bütçesi, tedarik süresi/servis seviyesi gibi senaryo kontrolleri; baseline vs değişiklik ve tahmin güveni. Gerçeğe uygulama, ödeme ya da sipariş verme otomatik olmasın. Kendi senaryosunu kaydedip geri açabilsin.
- İşletme Hafızası: otomatik öğrenme + kullanıcının düzeltmesi/onayı, neden bu öneri ve hangi girdiler kullanıldı. Veriyi silme/dışa aktarma, öğrenmeyi kapatma. Circle görev, ödül ve kıyaslama opt-in; kullanıcıyı manipülatif biçimde bağlama yok.
Kabul: tercih kaydet/yükle, restore default, iki hesap/cihaz, değişmeyen gerçek veriler; ilgili testler, action evidence/memory/persistence. Bu bölüm 4A (dashboard kişiselleştirme) ve 4B (öneri/plan etkileşimi) olarak ayrılabilir. Yeni backend kapsamı varsa ayrı migration ve test planı gerekir.

## Paket 05 — OPS Planning Intelligence / rakip farkları (05A öncelikli; 05B–D aşamalı)
İlk olarak mevcut fonksiyonların testli envanteri; yeni motor gerektirmeden mevcut hesapları daha görünür yap.
1. Finans temeli: sabit giderler, düzenli maliyet, sipariş/SKU bazında kâr ve katkı kârı ayrımı, P&L dışa aktarma; kullanıcı girdisi ve kaynak doğruluğu.
2. Özelleştirilebilir KPI ve raporlar, kaydedilen görünüm, karşılaştırma tarihi, belirlenen eşiğe göre uyarı; grafik ve rapor önerisi.
3. SKU talep tahmini (yeterli geçmiş, sezonsallık/rolling backtest ve güven aralığı), stok kapsama, stokout/overstock, lead time, ROP, safety stock, EOQ/holding cost. Mevcut analytics_ie_engine.py fonksiyonlarını denetle, yinelenen formül yazma. Kısıtlar: MOQ, paket boyu, açık PO, stok pozisyonu, tedarik süresi, nakit/bütçe. 
4. Satın alma taslağı / takvim, senaryodan aksiyona; gerçek sipariş onay gerektirir. MRP üretim müşterileri için sonraki faz.
5. Müşteri cohort/LTV, CAC geri kazanım, segment/tekrar satın alma, tanımlar ve tarih. Attribution: model belirtilmeden ROAS/true net profit iddia etme; yeni tracking/izin ayrı proje.
6. Yapay zekâ asistanını yalnız sohbet değil, veri temelli karar + sonuç ölçüm döngüsü olarak güçlendir.

### 05A — Daily Brief ve Aksiyon Merkezi: gerçek hesap / veri güveni (P0/P1)
**Kaynak kanıtı 30.12 main:** main.py /shopify/app/overview ilk 3 daily_brief maddesini döndürür; o akışta LLM çağrısı yok. ops_hq_v2.py build_daily_brief L301–357, profit_digest.py stok hesabı L631–662, sayaç L954–956, analytics_ie_engine.py revenue_share_pct L47–50. 27 tahmini maliyetli SKU, 8 kritik/out_of_stock SKU ve brüt ürün satış payı dinamik, reklam için hardcode değil. Mevcut `skus` yanıtı ilk 100 satırla sınırlı; büyük katalogda bu alt kümeyle hesaplanan payı tüm katalog payı gibi verme riski var.
- Ürün/varyant/SKU sayısını doğru isimlendir, aynı ürün varyantlarını karıştırma. Gerçek maliyet/tahmini maliyet kaynağını ayrı göster; tahmini katkı kârı kesin kâr değildir, sabit giderler ve bilinmeyen reklam/kargo/komisyon ayrımı. “Kâr hesabı iyileşir”, hiçbir zaman bütün maliyet bilinmeden %100 doğruluk vaadi verme.
- Kritik stok ve bitmiş stok ayrı; 14 gün kritik / 30 gün uyarı ile 30 gün hedef stok şu an sabit varsayımlar. Stokta yok + hiç satış yokken varsayılan 15 adet sipariş önerisini güvenilir öneri olarak gösterme. İki sipariş/yetersiz seri durumunda düşük güven, belirgin “yeterli geçmiş yok”; eksik stok/izleme kapalı durumu 0 stok değildir. Tahmin hesabında erken yuvarlama yapma.
- %100 satış payı yalnız seçili dönem, kapsam ve brüt ürün cirosu için; 100+ SKU'da tam payda üzerinden hesapla ya da kapsama belirt. Bu kâr payı ya da gelecekteki satış payı değil; hiç satış yoksa oran bilinmiyor. Öneriler stok/finans/Daily Brief/3D/KPI ile aynı kaynak ve kapsamda.
- UX: aksiyon kartı doğal dilde durum–neden–etki–güven–veri tarihi–tek CTA. Kritik SKU detayına gerçekten git, ürün adı/görseli, elde stok ve tahmini gün sayısı, tedarik süresi, öneri miktarı (yalnız yeterli veri), onay/ertele/tamamla/ölç. AI açıklaması ile deterministik hesap ayrımı; kullanıcıya teknik kodlar görünmesin. Örnek ekran: “Bu ürünün stoğu yaklaşık 6 gün yetecek; tedarik süren 8 gün; siparişi değerlendir” yalnız veri destekliyorsa. Temsili maket rakamları gerçek kullanıcıya yazma.
- Kabul: 0/1/2 sipariş, 100+ SKU, varyantlar, maliyet bilinmiyor, stok izlenmiyor, satışsız stok, iade/iptal, 14/30 sınırı; yüzde payı tam küme. Örnek 119,92/224,83=%53,34 ve 1858/3025=%61,42 oranı tutarlı (mutlak kâr değil). 1 hedefli fixture paketi ve 1 UI smoke; otomatik test tekrar döngüsü yok.

### 05B — Talep tahmini ve stok planlama (P1, App Review sonrasında genişlet)
Mevcut analytics_ie_engine.py tahmin/ROP/safety stock/EOQ ve profit_digest.py hesaplarını denetle ve mevcut fonksiyonları kullan. 05B1 talep tahmini, 05B2 stok/tedarik; ayrı Claude görevleri.
- Talep: haftalık/aylık, hareketli ortalama/üstel düzeltme; yeterli geçmişte regresyon/trend/sezonsallık; tarih sıralı rolling-origin backtest ve naive baseline; MAD/MAE, MSE/RMSE, WAPE veya tanımlı MAPE (sıfırlar için koruma), tahmin aralığı, tahmin güveni ve seçimin nedeni. Kısa seri, stockout'da gözlenen satış≠talep, iade/iptal, promosyon ve eksik veri ayrımı. Geçmiş yoksa senaryo veya veri eksikliği; kesin tahmin yok.
- ROP = beklenen lead-time talebi + SS. Sabit tedarik süresi ve bağımsız günlük talep varsayımında SS=z×sigma_d×sqrt(L); değişken lead time modelini ancak girdiler/varsayımlar karşılanırsa ekle. Z hedeflenen cycle service level'dan; fill rate ile karıştırma. Stok pozisyonu elde + açık PO − karşılanmamış talep; ROP tetikleyicisi bununla karşılaştırılır.
- EOQ=sqrt(2DS/H): D yıllık talep, S sipariş başı maliyet, H yıllık birim elde tutma maliyeti; H=i×c uygun olduğunda, maliyet/lot/servis seviyesi model varsayımlarını belirt. D,S,H>0 ve klasik varsayımlar geçerli değilse uygulanabilir alternatif/uyarı. Sipariş maliyeti, elde tutma maliyeti, toplam maliyet; ROP ne zaman, EOQ ne kadar. MOQ/koli, tedarikçi kapasitesi, açık sipariş, bütçe/nakit, raf ömrü, depolama kısıtları; önerileri bu bilgilerle optimize et. Stokout/overstock ve bağlanan nakit göster.
- Talep→stok→tedarik→satın alma taslağı, gecikme, öneri lot miktarı/tarihi, en iyi/temel/kötü senaryo, doğrulanmış girdi ve kullanıcı tercihleri. Gerçek PO/ödemeyi otomatik tetikleme. Kullanıcı onaylı tedarik kuralını işletme hafızasına al.
- Kullanıcı dili ve tasarım: ürün görseli, “Kaç gün yetecek? Ne zaman/kaç adet sipariş versem? Ne kadar nakit bağlanacak?”, parametre kaydırıcıları ve baseline–öneri karşılaştırma, güven, kaydet/aksiyon. Formül/varsayımlar ayrıntıda; 3D aynı veriye bağlı; erişilebilir, mobil, TR/EN/DE.
- Kabul: elle hesaplanan EOQ/ROP/SS/holding cost fixture, birim/gün/yıl, 0/eksik/negatif, MOQ/rounding/bütçe, kısa seri, stockout ve veri tarih sızıntısı yok; KPI ile mutabakat, bir kısa responsive smoke.

### 05C — Finans ve müşteri içgörüleri (P1, küçük 05C1 ve 05C2)
- 05C1: Shopify shopMoney/presentmentMoney, işlem kuru/tarihi ve kaynak; indirim/refund/iptal/vergi/kargo/ödemeler/COGS/sabit giderler; katkı ve net kâr ayrımı, tahmini/veri yok etiketi, sipariş bazında geri izlenebilir rapor. Vergi kasası rezerv tahmini, banka hesabı/kesin vergi tutarı değil; ülke/kur/yıl sonu/enflasyon senaryolarında kaynak ve varsayım, tahmin≠gerçek. Hesap/rapor maliyetlerini double count etme. Hedefli sayı testi.
- 05C2: müşteri kimliği üzerinde gözlenen cohort/LTV, tekrar satın alma, CAC, payback; tahmini LTV ayrımı, izin ve dönem, eksik müşteri oranı. Ad/e-posta gerekmiyorsa kullanma. ROAS attribution, kanal/harcama/gelir dönemi ve model; harcama yoksa ROAS bilinmiyor. Pazar payı hesaplarında segment/coğrafya/ölçülen pazar büyüklüğü/payda yoksa bilinmiyor veya açık varsayım. Rakip matrisi resmi güncel kaynaklar; tahmin değil gerçek ürün kapsamı. Hedefli customer/attribution sayı testleri.
### 05D — Production Planning genişleme (P2; Shopify çekirdeği doğrulandıktan sonra)
- Üretim yapan e-ticaret satıcılarına aggregate production planning, BOM/MRP, kapasite, lot sizing, setup ve stok tutma maliyetleri, talep–üretim–stok dengeleme; matematiksel varsayımlar, feasible solution, duyarlılık ve senaryo, kullanıcı dilinde aksiyon. Önce kullanıcı pilotu ve gerçek ihtiyaç; ayrı motor/şema gerekiyorsa ayrı küçük plan ve kabul. Herhangi bir otomatik finansal/tedarik işlemi yok.

### Rakip kaynakları (resmi ürün beyanları, canlı özellik eşitliği iddiası değildir)
- Triple Whale Moby: https://www.triplewhale.com/blog/moby-is-the-ai-harness-for-ecommerce (bağlı veri, araçlar, otomasyon, bağlam/hafıza).
- TrueProfit: https://trueprofit.io/solutions/product-analytics (ürün bazında kâr/maliyet, P&L, raporlar), https://app.trueprofit.io/demo (public demo rotası; etkileşim bağımsız denenmedi).
- Lifetimely: Shopify App Store resmi ürün listesi, LTV/cohort/CAC payback, P&L; https://apps.shopify.com/lifetimely-lifetime-value-and-profit-analytics
- Polar Analytics: https://www.polaranalytics.com/business-intelligence ve https://www.polaranalytics.com/l/centralize-your-data (custom metrics/report, KPI hedef, alert, first-party attribution, resmi sayfada instant demo).
- Shopify Sidekick: https://help.shopify.com/en/manual/ai-powered-tools/sidekick/index (işletme verileri, hesap ve rapor, ön izleme/onay, hafıza, otomasyon).
- Prediko: https://help.prediko.io/en/articles/12973461-plan-with-demand-to-supply-to-buy-flow (talep → arz → satın alma, bütçe ve tedarikçi kapasitesi).
- Shopify test store: https://shopify.dev/docs/apps/build/stores/development-stores ve https://shopify.dev/docs/apps/build/stores/generated-test-data (Partners/Dev Dashboard, generated test data).

## Ortak çalışma protokolü
- Tek seferde bir paket. CLAUDE.md, PROGRESS.md, TEST_REGISTRY.md'yi oku; bütün kod tabanını ve geçmişi tekrar analiz etme.
- Her paket için yalnız değişen dosyalara bağlı testleri çalıştır (Playwright lokal --retries=0). Başarısızlık: trace/kök-neden / en fazla iki kanıta dayalı düzeltme; çözülmeyen güvenlik/finans/tenant hataları ilgili yayında bloklayıcı. Bağımsız işler devam edebilir; testleri gevşetme.
- Küçük hedefli commit/PR ve kısa kanıt: SHA, dosya, geçen/kalan hedefli test, görsel 1–2 gerekli ekran, varsa CI bağlantısı, rollback, sıradaki paket. Uzun logları ayrı artefakt olarak bırak.
- Birleştirilmiş sürümün tam CI'si bir kez; test kanıtı güncel SHA ile eşleşmeli. Sonnet kotasını harcayacak tekrarlar ve iki bağımsız AI denetimi yok. Üretim veri/ödeme/gerçek mağaza üzerinde deneme yok. Yayına güvenli şekilde al, mevcut kullanıcı tercihi doğrultusunda rutin onay bekleme; kritik fail/erişim belirsizliği varsa söz konusu değişikliği ayır.

### Ortak çalışma protokolü ek kural — Claude kota, iptal ve süre bütçesi
- Paket başında etkilenen dosyaları, en küçük anlamlı testi ve durma koşullarını belirle. Bir hedefli test koşusu için başlangıç bütçesi 5–10 dakika (mevcut gerçekçi test süreleri ve CI yapılandırması öncelikli); tüm pakette yaklaşık 25–30 dakikada ara durum kaydet. Süre sınırları testleri yapay şekilde geçirtmek için değiştirilmez.
- Aynı kök neden için en fazla iki kanıta dayalı düzeltme. Aynı başarısız komutu/tam test setini tekrar tekrar koşma. Geçici altyapı hatasında kanıt varsa en fazla bir yeniden deneme; bağımlılık/erişim engeli varsa doğrudan raporla.
- Süre dolunca takılan lokal süreci güvenli durdur; uzaktaki CI akışını yalnız zaman bütçesi yüzünden iptal etme. Aktif CI varsa bağlantı/run ID bırak, sürekli sorgulama yapma. Tam CI için mevcut gerçekçi job timeout'u korunur; birleşik sürümde bir defa çalıştırılır.
- Kullanıcı iptal/içerik değişikliği isterse yeni komut başlatma; güvenle durabilecek lokal işleri durdur, tamamlanmış değişiklikleri/diff ve test kanıtlarını koru. İptalden sonra commit/push/deploy başlatma; zaten başlamış deploy'un durumunu belirt, kendiliğinden geri alma yapma.
- Sınırda kısa rapor: tamamlananlar, SHA, çalıştırılan tekil komut/test kanıtı, kalan hata ve kök neden, dokunulmayan alan, yayın/CI durumu ve tek önerilen sonraki adım. Çözülmeyen güvenlik, veri izolasyonu veya finansal doğruluk hatasında ilgili değişikliği yayınlama; bağımsız paketleri bekletme. Eksik testleri geçmiş gibi gösterme.

## Paket 06 — Shopify review hazırlığı (P0, üç ayrı küçük iş)
### 06A — PCD/gizlilik (Claude'a gönderildi, devam ediyor)
- privacy.html şirket adı OPS Intelligence LLC iken legal.html/SECURITY.md Aurellia LLC; bütün sayfalar/diller ve satıcı veri işleme sözleşmesini gerçek resmi işleticiyle uyumlandır. İşlenen kişisel veriler, amaç, alt işleyenler, saklama, consent/opt-out, önemli otomatik karar, bildirim ve silme hükümleri gerçek uygulamayla uyumlu. DPA'nın varlığı ve kabul/uygulaması ayrı. Denetim/sertifika alanı boş kalsın doğrulanmış bağımsız sertifika yoksa.
- data_layer.py full order/customer sorgusu ad/displayName, email, ID, billing/shipping ülke kodu; ID-only fallback mevcut. Gerekli en az alanı belirle, gereksiz PII'yi kaldırırken analitik işlevleri koru. Ad/mail gerçekten gerekliyse amaç ve kanıt; telefon/tam adres gerekli değilse isteme, ülke kodunu resmi dokümana göre değerlendir/açıkla.
- main.py 45 sn RAM TTL ve _prune_expired_shopify_cache var; idle durumda otomatik silme kanıtlanmadı. Saklama/silme ve derived outputs/by-store kapsamını, HMAC/idempotency, app/uninstalled, shop/redact, customers/redact, customers/data_request ayrı davranışlarını doğrula; yasal metin ve program tutarsızlığını düzelt. Veri erişim isteği silme isteği değildir. Üretim verisine silme testi yapma.
- AI/Business Memory/Circle: prompt/context/model/log/export/günlük/not/benchmark içinde raw buyer PII (name/email/adres/token vb.) gereksiz çıkmasın; aggregate, tenant/role scope, opt-in/opt-out, minimum grup büyüklüğü, paylaşım geri çekme ve anonimleştirme. Yapay zekânın önerileri otomatik ve hukuki/önemli karara dönüşmüyorsa gerçek sınırı belgele; aksi halde müşteri haklarını incele.
- 16 soru için ayrı kanıt/unknown tablosu: şifreleme at rest/transit, yedek ve restore, DLP, personel erişimi, güçlü parola, 2FA, test/production, retention, audit log kapsamı/retention, olay müdahale prosedürü, consent/N/A gerekçesi. Bcrypt ve parola doğrulama/audit log/runbook kod/dokümanda mevcut ama canlı ayar/uygulama kapsamı ayrıca teyit edilecek. Form taslak, beyanları kanıtsız onaylama.
- Kabul: hedefli PCD/tenant/privacy fixture ve test; 15 dk ara rapor, iki düzeltme sınırı; açık altyapı doğrulamaları (Baran), kanıt/commit. Resmi https://shopify.dev/docs/apps/launch/protected-customer-data .

### 06B — Gerçek Shopify veri mutabakatı (2.1.4)
- Aynı dev mağaza, Shopify'ın hazır sentetik draft siparişlerini tamamla (gerçek ödeme/fatura yok). Başlangıçta 0, D1 sonrası 1, sonraki ekranda 2; Shopify admin'deki gerçek tamamlanmış toplam hâlâ teyit edilmeli. Shopify ve OPS aynı mağaza/filtre/tarih ve sipariş statüsü (draft, paid, cancelled, refund), paginasyon, son sync; GraphQL 200 gövdesinde errors yok mu? Ürün/SKU, müşteri ID, stok ve kur/vergilerle mutabakat. D1 324 CAD taslak vs 224,83 USD ekranı ancak shopMoney/presentmentMoney ve satış/vergiler üzerinden karşılaştır; spot kurla kesin doğruluk verme. 3.025/1.858 USD yuvarlanmış KPI, maliyetler eksik/tahmini. 
- Veri yok/izin yok/ID-only/redacted durumunda sahte kayıt/0/örnek veri yok; PCD onayı gelince read_customers kapsamı, yetki yenileme/kurulum OAuth/signed session, cache invalidation ve expiring token refresh doğrulaması. read_all_orders yalnız onay geldikten sonra read_orders ile scope/config'e eklenir ve reauth; pre-60 gün fixture ve gerçek sınır. Onay yoksa 60 günlük kapsamı açıkça göster, izin talebi onay değildir.
- Kabul: 1 test mağazası mutabakat tablosu (maskelenmiş IDs), 1 canlı test API read akışı, 1 hedefli fixture grubu, ilgili 2.1.4 kanıtı. Kullanıcıdan sürekli screenshot isteme; mevcut araç/kanıt yoksa yalnız tek gerekli manuel kontrol. Gerçek üretim ödeme/deneme/veri değişikliği yok.

### 06C — Shopify deployment, listing ve başvuru
- Action items/orijinal e-posta kontrolü ve tarih kapısı; 2.1.4, 2 Ocak 2027 teyit edilmeli. Kimlik/IP ve GraphQL başarısı ≠ PCD/access/app onayı; onaylar ayrı. 
- Aktif version, app/TOML/Shopify ortamı, onaylı scopes, App Bridge/embedded/navigation 16x16 SVG, OAuth/yenilenebilir offline token, privacy/webhook, billing test charge, TLS/iframe/CSP, izin/reauth, tenant ayrımı ve mobil smoke. Claude 06A/B kanıtından sonra `shopify app deploy` doğru uygulama ile bir kez; aktif version ve commit/CI/deploy linkini kaydet. Sırf web yayınlandı diye Shopify app yayını tamamlandı sayma.
- Store listing tasarım: özgün premium OPS, günlük brief, 3D işletme, kârlılık, stok/aksiyon, demo; okunur TR/EN, gerçek özellik ve örnek veri etiketi, gerçek izinli yorumlardan başka sosyal kanıt yok. Video kısa, kurulum → canlı dev store veri → yorum → aksiyon; inceleyici hesabı ve yönerge izole/sentetik, gizli anahtar/gerçek PII yok, erişimi kanıtla. Shopify self-review / resubmission şartı ve güncel kaynakları doğrula. 
- Son testler: tek release CI, hedefli auth/data/privacy/billing/embedded smoke; kritik finans, güvenlik ve tenant kusuru ilgili release bloklayıcı. Kaynak: https://shopify.dev/docs/apps/launch/app-store-review/submit-app-for-review ; https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements ; https://shopify.dev/docs/apps/build/dev-dashboard/ip-allowlist .

## Paket 07 — Shopify embedded premium UX ve hız (P1)
- Ekranda OPS Shopify admin içinde açılıyor, 3D bina ve para kuleleri dinamik. Üstte ve hero'da çift “Tam çalışma alanını aç” kaldır/tek CTA, “Hızlı mağaza kontrolü” ve “Örnek mağazayı gez” erişilebilir. Sidebar/Sidekick/floating panel ve 3D z-index taşma yok; iframe, mobil ve Safari. Opak metin yüzeyi, güçlü font ağırlığı, yumuşak geçiş, OPS özgün gold/krem; Apple/Shopify sadelik ve bilgi hiyerarşisinden esinlen, arayüz birebir kopyalama. Ana sayfa açık tema, uygulama koyu mod sağlam.
- Daily Brief/AI'yi öne çıkar; last sync, mağaza ve veri kaynağı, izin/maliyet eksikliği ve veri güveni; kullanıcı dostu yazı (read_customers/deterministic_only/confidence teknik ayrıntıda), her kategori ve eski özellik korunur. 5 animasyon modu, etkileşim, azaltılmış hareket ve 2D eşdeğer görsel. Tam çalışma alanına oturum/mağaza/lang/tema doğru geçsin, login yönlendirmesi yok.
- Performans: ölç, ilk KPI ve navigation'ı bekletme, ağır grafik/3D lazy load, tenant-scoped cache/SingleFlight, gereksiz istekleri birleştir, Paket 01 timeout/iptal kuralları. Hız için finans/izin güvenliğinden ödün yok. Kabul: 390/1280 iframe, WebKit kısa smoke, 5 seçim, tıklanabilir CTA, izolasyon ve canlı veri etiketleri; 1 görsel kontrol + etkilenen e2e.

## Paket 08 — OPS kimliği, bağlılık, HQ ve büyüme (P2; önceki roadmap'e ek, ayrı 08A–E)
- 08A İşletme Hafızası + Günlük: otomatik kanıtlı öğrenme, kullanıcı düzeltmesi, silme/dışa aktarma/opt-out, tarihli/geçmiş hızlı not, takvim/hatırlatıcı ve tedarik kuralı; manuel form yorgunluğunu azalt. Kişiselleştirme tercihi, tahmin kalibrasyonu ve geri bildirim. 
- 08B Gelişim/Momentum/Missions: haftalık doğrulanmış başarı barı, hedef–aksiyon–ölçülen sonuç, şeffaf ödül/kota ledger (ek analiz hakkı), tekrar/spam ödül suiistimali önlemi. Amazon Mechanical Turk'ten mikro görev ve doğrulama ilkeleri; özgün, gönüllü ve adil görevler; ücretli görev ayrı hukuki tasarım. Sahte başarı, garanti, manipülatif bağımlılık yok.
- 08C Circle: özgün sosyal akış, paylaşım/profil, yapıcı rekabet, opt-in anonim kıyas ve minimum peer group, paylaşım geri çekme/engelle/rapor/moderasyon, küçük örneklemde tanımlama engeli, gerçek satıcı/müşteri gelirinin veya kimliğinin varsayılan paylaşımı yok. Instagram etkileşim ilkeleri, özgün tasarım.
- 08D HQ: ICP, pazar/rakip feature matrisi (resmi kaynak/tarih, var/kısmi/eksik/plan), market share payda/kapsam, MRR/ARR/ARPU/CAC/LTV/payback/brüt marj/aktivasyon/retention/churn/runway/AI maliyeti, hedef–gerçek–senaryo, risk ve kampanya takip kayıtları. Kurucu paneli rol bazlı, at-a-glance, müşteri agregasyonu izin/yetki ile.
- 08E Marka ve pazarlama: Shopify öncelikli; diğer platformlara açılmayı aktivasyon/retention/gelir/support kapasitesiyle kapılandır. Slogan “Understand. Act. Grow.” / “Complexity behind. Clarity in front.”; özgün canlı 3D/animasyon, iyi tipografi, doğru pazarlama, gerçek yorumlar, net CTA. Kampanya deneyleri: ICP/kanal/hipotez/bütçe üst sınırı/ölçüm/stop koşulu; karşılaştırmalı resmi ürün araştırması ve müşteri geri bildirimi. Eski içerik kaldırma yok.
- Her 08 alt iş tek küçük paket. Önce mevcut işlevin envanteri, yalnız eksik iyileştirme; yaşayan özelliklerin korunduğu hedefli test. Detaylı durum/rol/opt-out/tenant/mobil kanıtı. Bu backlog önceki kullanıcı hedefleri, son canlı doğrulanmış eksik listesi değildir; başlanırken kontrol et.


## Shopify App Review — Başvuru hazırlığı (ayrı takip listesi)
**30 Aralık 2026 — Baran'ın ilettiği açık görevler.** Normal web yayını ve Experience geliştirmelerinden ayrı takip edilir. Bu liste henüz Shopify tarafından doğrulanmış tam uygunluk listesi değildir. Her madde için tarih, sorumlu, kanıt ve durum kaydedilir; resmi Shopify gereksinimleri başvuru öncesinde güncel olarak tekrar kontrol edilir.

### A. Yönetici/kurucu işlemleri — arayüz geliştirmesiyle paralel
- [x] SR-01 — IP izin listesi: 30.12 ülke kuralı düzeltildi, test 6→0 ve 12 yeni GraphQL başarılı. Gelecekte altyapı değişiminde yeniden kontrol.
- [x] SR-02 — 30.12 kimlik doğrulaması onaylandı, iş ortaklığı durumu İyi (Baran teyidi).
- [ ] SR-03 — PCD 16/16 Taslak; 06A Claude'da, kanıt/altyapı teyidi ve gönderim / onay bekliyor.
- [ ] SR-04 — Dev mağazada bağlantı/ilk sipariş başarılı; tam sipariş/müşteri/kur/maliyet mutabakatı, onay sonrası reauth ve 2.1.4 kanıtı (06B) açık.
- [ ] SR-05 — Doğru app/config ile `shopify app deploy`, 06A/B kanıtından sonra.
- [ ] SR-09 — read_all_orders talebi 30.12 gönderildi; onay sonrası scope + reauth ve geçmiş dönem testi.
- [ ] SR-10 — Önceki 2.1.4 review maddesi, resmi e-posta/portal action items ve yeniden başvuru tarih kontrolü.
- [ ] SR-11 — Navigation SVG hazır; Shopify'a yüklendiği/aktif olduğu kanıtlanmadı.

### B. Tasarım oturduktan sonra — mağaza listeleme ve inceleyici deneyimi
- [ ] SR-06 — Shopify App Store listeleme görselleri: güncel arayüzü, gerçek özellikleri ve okunabilir mobil/masaüstü deneyimini göster.
- [ ] SR-07 — Tanıtım videosu: mağaza bağlantısı, günlük özet, 3D işletme, analiz ve aksiyon akışını göster; doğrulanabilir değer önerisi.
- [ ] SR-08 — (yönerge taslağı hazır: `SHOPIFY_REVIEWER_INSTRUCTIONS.md`; test mağazası ve gerçek Admin'de deneme açık) Shopify inceleyici test hesabı ve adım adım erişim yönergesi: yetkileri sınırlı, sentetik veriyle çalışır; gerçek müşteri verisi veya üretim anahtarı yok.

### Son başvuru kontrolü
- [ ] Güncel Shopify resmi review, veri koruma ve dağıtım gereksinimlerine göre mevcut SHOPIFY_COMPLIANCE_MATRIX'i doğrula; açık zorunlu maddeleri kapat ve test kanıtlarını topla.
- [ ] Başvuru öncesi güncel sürüm/konfigürasyon, test mağazası, listeleme varlıkları ve inceleyici erişimi birlikte doğrulansın.
- Bu görevler için bağımsız inceleme ve gerçek kanıt olmadan “tamamlandı” işareti konulmaz. Experience paketleri bunları silmez veya unutmaz. Shopify inceleme başvurusu, normal web yayını ile aynı işlem değildir.
