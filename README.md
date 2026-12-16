# Link Sayfaları

İçerik ürettiğim hesaplar, geliştirdiğim uygulamalar ve oyunlar için link sayfaları.
Sade HTML, CSS ve JavaScript: kurulum yok, dışarıdan yüklenen hiçbir şey yok.

```
index.html                   Ana menü ve bölümleri (İçerik / Uygulamalar / Oyunlar), uzay arka planı
satisfying-merge.html        Satisfying Merge sayfası (oyundaki gibi düşen ve birleşen meyveler)
canlilarin-evreninden.html   Canlıların Evreninden sayfası (doğa arka planı)
saltanat-defteri.html        Saltanat Defteri sayfası (tarih arka planı: gün batımında eski bir şehir)
cizerek-anlatiyorum.html     Çizerek Anlatıyorum sayfası (güneşli bir günde kasaba, yürüyen insanlar, çizimli uçurtmalar)
the-framed-mysteries.html    The Framed Mysteries sayfası (gizem arka planı: delil panosu, katilin halkası, dedektif gölgeleri)
superstarn-notes.html        Superstarn Notes uygulamasının tanıtım sayfası (uygulamanın uzayı, tema önizlemesi)
superstarn-notes.js          O sayfanın etkileşimleri: tema önizlemesi, numara balonları, büyütme, ekran ekran kaydırma, logonun patlaması
superstarn-notes-texts.js    O sayfanın 16 dildeki yazıları
style.css                    Görünüm: renkler, boyutlar, temalar (değişkenler en üstte)
i18n.js                      Dil seçici (ana menüde sağ üst) ve 16 dildeki bütün çeviriler
script.js                    Küçük ekstralar: yeni sekme, açılış animasyonu
backgrounds.js               Hareketli arka planlar: uzay, meyve birleştirme, doğa, tarih, gündelik hayat, gizem
music.js                     Arka plan müziği ve sol üstteki ses ayarı
menu.js                      Ana menü bölümleri arasında sayfa yenilemeden geçiş
assets/
├── audio/                   Sayfaların müzikleri (web için hazırlanmış kopyalar)
├── logos/                   Bölüm ve kanal logoları (.webp), sekme ikonları (-icon.png)
├── merge/                   Satisfying Merge arka planındaki 8 meyve (oyunun 1. haritasından)
├── apps/superstarn-notes/   Superstarn Notes ekran görüntüleri (web için küçültülmüş; temaların her biri dahil)
├── pp/                      Kartlardaki yuvarlak profil fotoğrafları
├── icons/                   İkonlar: renkli platform logoları (-color.svg) ve beyaz ikonlar
├── flags/                   Dil seçicideki bayraklar (hangi dilin hangi bayrağı kullandığı i18n.js'te)
├── fonts/                   Marka yazı tipi (Modestic Sans, web için küçültülmüş)
└── favicon.svg              Ana menünün sekme ikonu
fonts/                       Yazı tiplerinin orijinalleri (site bunları kullanmaz, GitHub'a yükleme)
audios/                      Müziklerin orijinalleri (site bunları kullanmaz, GitHub'a yükleme)
depo/                        Ekran görüntülerinin orijinalleri (39 MB; site kullanmaz, GitHub'a yükleme)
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
| Ana menüdeki üç daire | `index.html` → `ANA MENÜ` bölümü |
| Üstte ortadaki iletişim ikonları (LinkedIn, Instagram, e-posta) | `index.html` → `İLETİŞİM` bölümü |
| Kanal daireleri | `index.html` → `İÇERİK ÜRETTİĞİM HESAPLAR` bölümü |
| Uygulama daireleri (The Collector, Superstarn Notes) | `index.html` → `GELİŞTİRDİĞİM UYGULAMALAR` bölümü. Superstarn Notes kendi sayfasını açar; The Collector şimdilik bir yere gitmez, sayfası hazır olunca `href="#uygulamalar"` yerine sayfanın adresini yaz. |
| Superstarn Notes sayfası | Yazılar `superstarn-notes-texts.js` içinde (16 dil). Ekran görüntüleri `assets/apps/superstarn-notes/`. Resimlerin üstündeki numaraların yeri `superstarn-notes.html` içinde `style="--x: …%; --y: …%"` (soldan ve yukarıdan yüzde). Numaranın üzerine gelince açıklaması küçük bir kart olarak açılır (açıklamalar aynı dosyada, resmin altındaki gizli `sn-tips` listesinde). Sayfa 6 ekrandan oluşur (giriş, planlayıcı, estetik/sade planlayıcı resimleri, notlar, temalar, ayarlar + ipucu); geniş ekranda fare tekerleği her seferinde bir ekran kaydırır, her ekranın altındaki ok da bir sonrakine geçirir; geçiş süresi `superstarn-notes.js` içinde `PAGE_MS`. Telefonda sayfa normal kayar. Türkçe yazılar okura "sen" diye seslenir. Sayfanın müziği `assets/audio/superstarn-notes.mp3`. Arka plandaki yıldızların kayma hızı `backgrounds.js` içinde `DRIFT` (piksel/saniye). Temalar bölümünde seçilen tema yalnızca oradaki ekran görüntüsünü değiştirir; sayfanın kendi teması `<body data-notes-theme="mavi">`. Ana menüde "Geliştirdiğim Uygulamalar" açılınca bu sayfa önceden indirilir (`menu.js`), tıklanınca hemen açılır. Yeni bir ekran görüntüsü eklersen önce küçült: haber ver, ben hazırlayayım. Baştaki "Superstarn Notes" yazısı, uygulamadaki gibi `fonts/` içindeki Becham 3D yazı tipinden çizime dönüştürüldü (site yazı tipi dosyasını yüklemez); yazıyı değiştirmek istersen haber ver. |
| "Henüz burada yer almıyor" yazısı | `index.html` → `GELİŞTİRDİĞİM OYUNLAR` bölümü |
| Çeviriler ve diller | `i18n.js` → `TEXTS` listesi. Sayfaya yeni bir yazı eklersen ona `data-i18n="anahtar"` ver ve `TEXTS`'e 16 dildeki karşılığını yaz. Kanal (sosyal medya hesabı), uygulama, oyun ve kişi adları çevrilmez. Ana menüdeki üç dairenin adları her dilde iki satırdır: çeviride `\n` alt satıra geçilecek yeri gösterir. |
| Renkler ve boyutlar | `style.css` en üstteki değişkenler; tema renkleri "2. Temalar" bölümünde |
| Animasyonları kapatmak | `script.js` → `SETTINGS`; arka planın hızı `backgrounds.js` en üstte |

### Müzik

- Her sayfanın müziği `<body data-music="assets/audio/….mp3">` ile seçilir.
- Müziği değiştirmek için yeni MP3'ü `assets/audio/` klasörüne aynı adla koy. Sesi diğerlerinden
  çok yüksek ya da çok düşükse haber ver, ses seviyesini eşitleyeyim.
- Varsayılan ses seviyesi, başka sekmedeyken ne kadar kısılacağı ve geçiş süreleri
  `music.js` en üstündeki `SETTINGS` içinde.
- Ana menünün bölümleri aynı sayfada olduğu için aralarında geçerken müzik kesilmez.
- Tarayıcılar, ziyaretçi sayfaya dokunmadan sesli müzik başlatmaya izin vermez. Bu yüzden ilk
  girişte müzik, ziyaretçinin ilk dokunuşu ya da tıklamasıyla başlar.

### Logoyu değiştirmek

Yeni logoyu `assets/logos/` klasörüne aynı adla koy (`satisfying-merge.webp` gibi). Kare olsun,
400×400 piksel yeterli. Farklı bir dosya türü kullanırsan (`.png` gibi) sayfalardaki `src="…"` yolunu da değiştir.

### Yeni kanal eklemek

1. Bir kanal sayfasını kopyala (ör. `satisfying-merge.html` → `yeni-kanal.html`). Adı, logoyu ve linkleri değiştir.
   `<title>` ve logo `<img>` satırlarındaki `data-name="..."` değerlerini de yeni kanalın adıyla değiştir
   (sekme başlığı ve logo açıklaması seçilen dile çevrilirken bu ad kullanılır).
   Arka plan için `<body class="theme-…">` ve `data-scene="…"` ikilisinden birini seç:
   `theme-space` / `space`, `theme-merge` / `merge`, `theme-nature` / `nature`, `theme-history` / `history`,
   `theme-day` / `day`, `theme-mystery` / `mystery`.
2. Logoyu `assets/logos/yeni-kanal.webp` olarak ekle.
3. `index.html` → `İÇERİK ÜRETTİĞİM HESAPLAR` içine bir `<a class="brand"> … </a>` bloğu ekle,
   `href="yeni-kanal.html"` yap. Yeni sayfadaki Geri düğmesi `index.html#icerik` adresine gitsin.
4. `style.css` → "3. Logolar" bölümüne bir blok ekle ve iki sayfadaki logo `<img>`'ine aynı sınıfı ver:
   ```css
   .logo-yeni-kanal {
     --logo-glow: rgb(80 160 255 / 0.5);
     view-transition-name: logo-yeni-kanal;
   }
   ```

## GitHub'da güncellemek

1. github.com/mmuhammetuzunogluu/links → **Add file** → **Upload files**.
2. Bu klasörün **içindekilerin hepsini** seç, `fonts`, `audios` ve `depo` klasörlerini seçimden çıkar
   (Ctrl'ye basılı tutup tıkla), sonra sürükleyip bırak. Aynı isimli dosyalar yenileriyle değişir.
3. **Commit changes**'e bas. Birkaç dakika sonra site güncellenir.
4. Siteye bakarken **Ctrl+F5** ile yenile: tarayıcı sayfaları 10 dakika kadar hafızasında tutar.

Bilgisayarında sildiğin dosyalar GitHub'dan kendiliğinden silinmez. Silmek için GitHub'da dosyayı aç → **…** → **Delete file**.

## Adresler (yayınlandıktan sonra)

- Ana menü: https://mmuhammetuzunogluu.github.io/links/
- İçerik ürettiğim hesaplar: https://mmuhammetuzunogluu.github.io/links/#icerik
- Uygulamalar / Oyunlar: …/links/#uygulamalar ve …/links/#oyunlar
- Satisfying Merge: https://mmuhammetuzunogluu.github.io/links/satisfying-merge.html
- Canlıların Evreninden: https://mmuhammetuzunogluu.github.io/links/canlilarin-evreninden.html
- Saltanat Defteri: https://mmuhammetuzunogluu.github.io/links/saltanat-defteri.html
- Çizerek Anlatıyorum: https://mmuhammetuzunogluu.github.io/links/cizerek-anlatiyorum.html
- The Framed Mysteries: https://mmuhammetuzunogluu.github.io/links/the-framed-mysteries.html
- Superstarn Notes: https://mmuhammetuzunogluu.github.io/links/superstarn-notes.html

Kanal sayfası adreslerini doğrudan o kanalın biyografisine koyabilirsin.

## Krediler

- İkonlar: [Font Awesome Free](https://fontawesome.com) (CC BY 4.0). Lisans notu her SVG dosyasının içinde.
  Platform logoları (Instagram, YouTube, TikTok, Facebook, LinkedIn, Gmail) ilgili şirketlerin markalarıdır.
- Satisfying Merge arka planındaki meyveler ve birleşme efekti oyunun kendisinden.
- Yazı tipi: Modestic Sans Bold ([Creative Fabrica](https://www.creativefabrica.com)).
- Müzikler ([Pixabay Content License](https://pixabay.com/service/terms/)): "Space" (leberch),
  "Retro Arcade Game Music" (mfcc), "Funny Cats Pets Animals Music" (andriih), "Muslim Sorrow" (sergequadrado),
  "Fun - Fun Music" (gr0za), "Detective Stories" (freegroove), "Abstract Lofi" (zephiramusic).
