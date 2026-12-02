# Link Sayfaları

Satisfying Merge ve Canlıların Evreninden için link sayfaları.
Sade HTML, CSS ve JavaScript: kurulum yok, dışarıdan yüklenen hiçbir şey yok.

```
index.html                   Ana menü: uzay arka planı + kanal logoları
satisfying-merge.html        Satisfying Merge sayfası (arcade arka planı)
canlilarin-evreninden.html   Canlıların Evreninden sayfası (doğa arka planı)
style.css                    Görünüm: renkler, boyutlar, temalar (değişkenler en üstte)
script.js                    Küçük ekstralar: yeni sekme, açılış animasyonu
backgrounds.js               Hareketli arka planlar: uzay, arcade, doğa
music.js                     Arka plan müziği ve sol üstteki ses ayarı
assets/
├── audio/                   Sayfaların müzikleri (web için hazırlanmış kopyalar)
├── logos/                   Kanal logoları (.webp) ve sekme ikonları (-icon.png)
├── pp/                      Kartlardaki yuvarlak profil fotoğrafları
├── icons/                   İkonlar: renkli platform logoları (-color.svg) ve beyaz ikonlar
├── fonts/                   Marka yazı tipi (Modestic Sans, web için küçültülmüş)
└── favicon.svg              Ana menünün sekme ikonu
fonts/                       Yazı tiplerinin orijinalleri (site bunları kullanmaz, GitHub'a yükleme)
audios/                      Müziklerin orijinalleri (site bunları kullanmaz, GitHub'a yükleme)
```

## Bilgisayarında açmak

- `index.html` dosyasına çift tıkla, ya da
- VS Code'da **Live Server** eklentisini kur, `index.html`'e sağ tıkla → **Open with Live Server**
  (kaydettikçe sayfa kendiliğinden yenilenir).

Logonun ana menüden kanal sayfasına kayarak geçmesi Chrome, Edge ve Safari'de, site internetteyken
veya Live Server'da görünür. Dosyaya çift tıklayınca sayfa normal açılır, sadece bu geçiş olmaz.

## Düzenleme

| Ne | Nerede |
|---|---|
| Link eklemek, değiştirmek, silmek | Kanal sayfasında (`satisfying-merge.html` …) `LİNKLER` bölümü. Yeni link için bir `<li> … </li>` bloğunu kopyala. Kartta 1. resim platformun renkli logosu (`assets/icons/…-color.svg`), 2. resim hesabın profil fotoğrafı (`assets/logos/` veya `assets/pp/`). |
| Kanal adı ve logo | Kanal sayfasındaki `<header class="profile">` kısmı |
| Ana menüdeki daireler | `index.html` → `ANA MENÜ` bölümü |
| Renkler ve boyutlar | `style.css` en üstteki değişkenler; tema renkleri "2. Temalar" bölümünde |
| Animasyonları kapatmak | `script.js` → `SETTINGS`; arka planın hızı `backgrounds.js` en üstte |

### Müzik

- Her sayfanın müziği `<body data-music="assets/audio/….mp3">` ile seçilir.
- Müziği değiştirmek için yeni MP3'ü `assets/audio/` klasörüne aynı adla koy. Sesi diğerlerinden
  çok yüksek ya da çok düşükse haber ver, ses seviyesini eşitleyeyim.
- Varsayılan ses seviyesi ve geçiş süreleri `music.js` en üstündeki `SETTINGS` içinde.
- Tarayıcılar, ziyaretçi sayfaya dokunmadan sesli müzik başlatmaya izin vermez. Bu yüzden ilk
  girişte müzik, ziyaretçinin ilk dokunuşu ya da tıklamasıyla başlar.

### Logoyu değiştirmek

Yeni logoyu `assets/logos/` klasörüne aynı adla koy (`satisfying-merge.webp` gibi). Kare olsun,
400×400 piksel yeterli. Farklı bir dosya türü kullanırsan (`.png` gibi) sayfalardaki `src="…"` yolunu da değiştir.

### Yeni kanal eklemek

1. Bir kanal sayfasını kopyala (ör. `satisfying-merge.html` → `yeni-kanal.html`). Adı, logoyu ve linkleri değiştir.
   Arka plan için `<body class="theme-…">` ve `data-scene="…"` ikilisinden birini seç:
   `theme-space` / `space`, `theme-arcade` / `arcade`, `theme-nature` / `nature`.
2. Logoyu `assets/logos/yeni-kanal.webp` olarak ekle.
3. `index.html` → `ANA MENÜ` içine bir `<a class="brand"> … </a>` bloğu ekle, `href="yeni-kanal.html"` yap.
4. `style.css` → "3. Logolar" bölümüne bir blok ekle ve iki sayfadaki logo `<img>`'ine aynı sınıfı ver:
   ```css
   .logo-yeni-kanal {
     --logo-glow: rgb(80 160 255 / 0.5);
     view-transition-name: logo-yeni-kanal;
   }
   ```

## GitHub'da güncellemek

1. github.com/mmuhammetuzunogluu/links → **Add file** → **Upload files**.
2. Bu klasörün **içindekilerin hepsini** seç, `fonts` ve `audios` klasörlerini seçimden çıkar
   (Ctrl'ye basılı tutup tıkla), sonra sürükleyip bırak. Aynı isimli dosyalar yenileriyle değişir.
3. **Commit changes**'e bas. Birkaç dakika sonra site güncellenir.
4. Siteye bakarken **Ctrl+F5** ile yenile: tarayıcı sayfaları 10 dakika kadar hafızasında tutar.

Bilgisayarında sildiğin dosyalar GitHub'dan kendiliğinden silinmez. Silmek için GitHub'da dosyayı aç → **…** → **Delete file**.

## Adresler (yayınlandıktan sonra)

- Ana menü: https://mmuhammetuzunogluu.github.io/links/
- Satisfying Merge: https://mmuhammetuzunogluu.github.io/links/satisfying-merge.html
- Canlıların Evreninden: https://mmuhammetuzunogluu.github.io/links/canlilarin-evreninden.html

Kanal sayfası adreslerini doğrudan o kanalın biyografisine koyabilirsin.

## Krediler

- İkonlar: [Font Awesome Free](https://fontawesome.com) (CC BY 4.0). Lisans notu her SVG dosyasının içinde.
  Platform logoları (Instagram, YouTube, TikTok, Facebook) ilgili şirketlerin markalarıdır.
- Yazı tipi: Modestic Sans Bold ([Creative Fabrica](https://www.creativefabrica.com)).
- Müzikler ([Pixabay Content License](https://pixabay.com/service/terms/)): "Space" (leberch),
  "Retro Arcade Game Music" (mfcc), "Funny Cats Pets Animals Music" (andriih).
