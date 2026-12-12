<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/brand/bozkiredu-white.png" />
    <source media="(prefers-color-scheme: light)" srcset="./public/brand/bozkiredu-black.png" />
    <img alt="BozkırEdu" src="./public/brand/bozkiredu-black.png" width="320" />
  </picture>
</p>
<h1 align="center">BozkırEdu Grafik</h1>

<p align="center">
  Ücretsiz, reklamsız, sunucusuz ve çevrimdışı PWA Türkçe bilimsel grafik çizici ve denklem stüdyosu
</p>

<p align="center">
  <strong>Canlı Adres:</strong> <a href="https://grafik.bozkiredu.org">https://grafik.bozkiredu.org</a> ·
  <strong>Geliştirici:</strong> Deniz Çınar Güven (BozkırAI / BozkırEdu) ·
  <strong>Lisans:</strong> MIT
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Ekosistem-Bozk%C4%B1rEdu-000000?style=flat-square" alt="BozkırEdu Ekosistemi" />
  <img src="https://img.shields.io/badge/PWA-%25100%20%C3%87evrimd%C4%B1%C5%9F%C4%B1-000000?style=flat-square" alt="Yüzde 100 Çevrimdışı PWA" />
  <img src="https://img.shields.io/badge/Ba%C5%9Flang%C4%B1%C3%A7%20JS-%3C%2065%20kB%20gzip-000000?style=flat-square" alt="Başlangıç JS 65 kB gzip altında" />
  <img src="https://img.shields.io/badge/%C3%87izim-60%20FPS%20Saf%20Canvas-000000?style=flat-square" alt="60 FPS Saf Canvas" />
  <img src="https://img.shields.io/badge/Ayr%C4%B1%C5%9Ft%C4%B1r%C4%B1c%C4%B1-eval%20Kullanmaz-000000?style=flat-square" alt="Güvenli yerel matematik ayrıştırıcı" />
  <img src="https://img.shields.io/badge/Lisans-MIT-000000?style=flat-square" alt="MIT Lisansı" />
</p>

<p align="center">
  <img src="./docs/assets/demo.gif" alt="BozkırEdu Grafik canlı uygulama önizlemesi (960x540)" width="840" />
</p>

BozkırEdu Grafik, lise ve üniversite öğrencilerinin fonksiyon grafikleri çizmesi, denklem ve matris sistemleri çözmesi, fizik ile kimya birimlerini dönüştürmesi için geliştirilmiş açık kaynaklı bir web uygulamasıdır. Reklam, takip kodu, üyelik veya arka uç sunucusu yoktur. Tüm temel araçlar API anahtarı olmadan, doğrudan tarayıcıda ve internetsiz ortamda çalışır.

## Temel özellikler

### Çoklu fonksiyon çizici (60 FPS Canvas)
- Polinom, trigonometrik (`sin`, `cos`, `tan`, `cot`, `sec`, `csc`, `asin`, `acos`, `atan`), logaritmik (`ln`, `log`, `log2`), üstel (`exp`, `^`) ve mutlak değer (`|x|`, `abs`) ifadelerini `eval` veya `new Function` kullanmayan güvenli yerel ayrıştırıcıyla anlık çizer.
- Aynı anda 6 fonksiyona kadar çizim, örtük çarpma (`2x`, `ax^2`, `a|x - b|`), radyan/derece geçişi ve dikey asimptotlarda temiz çizgi kesme desteği vardır.
- Fare tekerleği, dokunmatik kıstırma veya klavye (`+`, `-`, `0`, ok tuşları) ile yakınlaştırma ve kaydırma yapılabilir.
- İmleç grafik üzerinde gezdirildiğinde koordinat izleyici en yakın eğriye kilitlenir ve `(x, f(x))` değeriyle birlikte yaklaşık eğimi (`f'(x)`) gösterir.
- Her fonksiyon için kesikli türev eğrisi açılabilir; görünen aralıktaki reel kökler ve eğri kesişim noktaları otomatik bulunup işaretlenir.
- Canlı `a`, `b`, `c` parametre sürgüleri anlık olarak grafiği günceller.
- Parabol, trigonometrik dalga, üstel/logaritma simetrisi, mutlak değer, kübik polinom, sönümlü fizik salınımı ve tanjant asimptotları için hazır presetler bulunur.
- Çizilen grafikler vektörel `.svg` veya 2 kat çözünürlüklü `.png` olarak indirilebilir.

### Denklem, matris ve SI birim araçları
- **İkinci derece denklem çözücü:** `ax² + bx + c = 0` denklemini katsayılar, diskriminant (`Δ`), reel/çakışık/karmaşık kökler ve tepe noktası `T(r, k)` adımlarıyla çözer; tek tıkla parabolü grafiğe aktarır.
- **2×2 ve 3×3 matris çözücü:** Determinant, Cramer kuralıyla `Ax = b` çözümü, tekil sistemlerde rank kontrolü (sonsuz çözüm / çözümsüz ayrımı), transpoz (`Aᵀ`) ve ters matris (`A⁻¹`) üretir. 2×2 sistemlerde doğrular doğrudan grafiğe aktarılabilir.
- **Fizik ve kimya SI birim dönüştürücü:** Uzunluk, kütle, zaman, sıcaklık (`K`, `°C`, `°F`), kuvvet, enerji, basınç, hız, güç ve kimya hacim kategorilerinde çevrimdışı dönüşüm ve karşılaştırma tablosu sunar.

### Kayıt, temalar ve çevrimdışı PWA
- Aktif taslak `localStorage` içinde, adlandırılmış çalışmalar tarayıcının `IndexedDB` deposunda saklanır.
- Tüm kayıtlar tek bir `.json` yedek dosyasıyla dışa aktarılıp başka bir cihazda geri yüklenebilir.
- BozkırEdu tasarım sistemine ait 10 yüksek kontrastlı tema (Beyaz/Siyah, Siyah/Beyaz OLED, Sıcak Kâğıt, Gece Mürekkebi, Bilişim Atölyesi, Kuzey Mavisi, Çam Atölyesi, Sütlü Kahve, Grafit Stüdyo, Gece Kehribarı) yer alır.
- `public/sw.js`, `manifest.webmanifest` ve Cloudflare Pages `public/_headers` yapılandırmasıyla kurulabilir PWA olarak internetsiz çalışır.

## İsteğe bağlı OpenRouter BYOK açıklayıcı

Grafik ve adımların metin açıklamasını almak isteyen kullanıcılar isteğe bağlı olarak kendi ücretsiz OpenRouter API anahtarını tarayıcıya girebilir. Anahtar yalnızca `localStorage` içinde tutulur, hiçbir dış sunucuya veya `.json` yedeklerine aktarılmaz.

- Varsayılan model: `openrouter/free`
- Hazır ücretsiz modeller: `nvidia/nemotron-3-ultra-550b-a55b:free`, `google/gemma-4-31b-it:free`, `google/gemma-4-26b-a4b-it:free`, `nvidia/nemotron-3.5-lightning:free`
- `openrouter.ai/api/v1/models` üzerinden canlı ücretsiz model listesi yenileme ve özel model kimliği girişi bulunur.
- API anahtarı kullanmak istemeyenler, aktif fonksiyonları, parametreleri ve kök/kesişim sonuçlarını içeren hazır Türkçe istemi tek tıkla kopyalayıp diledikleri sohbet aracına yapıştırabilir.

## Kurulum ve doğrulama komutları

```bash
# Bağımlılıkları kur
npm install

# Geliştirme sunucusunu başlat
npm run dev

# TypeScript tip kontrolü
npm run typecheck

# Vitest birim testleri
npm test

# Üretim derlemesi
npm run build

# Başlangıç JS gzip (< 65 kB) bütçe kontrolü
npm run check:budget

# Playwright uçtan uca doğrulama ve 960x540 demo.gif üretimi
npm run verify:e2e
```

## Proje yapısı

```text
├── docs/assets/demo.gif       # 960x540 Playwright demo kaydı
├── public/
│   ├── _headers               # Cloudflare Pages güvenlik ve önbellek başlıkları
│   ├── brand/                 # SVG favicon, 192/512 PWA ikonları ve OG kapak görseli
│   ├── manifest.webmanifest   # PWA manifesti
│   ├── robots.txt             # Arama motoru yönergeleri
│   ├── sitemap.xml            # Site haritası
│   └── sw.js                  # Çevrimdışı Service Worker
├── scripts/
│   ├── check-budget.mjs       # Başlangıç JS gzip < 65 kB doğrulama betiği
│   ├── generate-brand-assets.mjs
│   └── verify-playwright.mjs  # Sıfır konsol hatası doğrulama ve GIF kaydı
├── src/
│   ├── ai/                    # İsteğe bağlı OpenRouter BYOK istemcisi ve arayüzü
│   ├── graph/                 # 60 FPS Canvas çizici, presetler, SVG/PNG dışa aktarma
│   ├── lib/                   # Tema yöneticisi, IndexedDB/localStorage, PWA, SVG ikonlar
│   ├── math/                  # Güvenli yerel matematik ayrıştırıcı ve sayısal analiz
│   ├── styles/                # BozkırEdu tasarım sistemi ve 10 tema tokenı
│   ├── tools/                 # İkinci derece denklem, 2x2/3x3 matris ve SI dönüştürücü
│   └── ui/                    # Grafik stüdyosu görünümü ve yerel <dialog> pencereleri
└── tests/                     # Vitest birim testleri
```

## Lisans

Bu proje [MIT Lisansı](./LICENSE) altında dağıtılır. Telif hakkı (c) 2026 Deniz Çınar Güven (BozkırAI / BozkırEdu).
