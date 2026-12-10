/* ==========================================================================
   Dil seçimi ve çeviriler
   --------------------------------------------------------------------------
   - Varsayılan dil Türkçe. Ziyaretçinin seçtiği dil hatırlanır ve bütün
     sayfalarda (kanal sayfaları dahil) kullanılır.
   - Dil seçici yalnızca ana menüde (uzay teması), sağ üstte durur:
     Türk bayrağı · İngiliz bayrağı · (renkli dünya) DİĞER DİLLER; tıklanınca 14 dil
     daha açılır, her biri bayrağı ve sağında kendi adıyla. Bayraklar assets/flags/.
     Telefonda tek bir düğmedir (seçili dilin bayrağı); listede önce Türkçe ve English gelir.
   - Çevrilmeyenler: kanal (sosyal medya hesabı), uygulama ve oyun adları,
     kişi adı, platform adları (YouTube, Instagram...).

   Sayfada çevrilecek yazılar şöyle işaretlenir:
     data-i18n="back"                      -> elemanın yazısı çevrilir
     data-i18n-attr="alt:logoAlt"          -> bir özelliği çevrilir (alt, title, aria-label...)
                                              (birden fazlası virgülle: "title:a, aria-label:b")
     data-name="Satisfying Merge"          -> çeviride {name} yerine bu yazılır (çevrilmez)

   DÜZENLE: yeni bir yazı eklerken aşağıdaki TEXTS listesine bir anahtar ekle ve
   16 dildeki karşılığını yaz; sayfada da o yazıyı data-i18n="anahtar" ile işaretle.
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'site-language';
  const DEFAULT = 'tr';
  const MAIN = ['tr', 'en']; // dil seçicide her zaman görünenler

  /* Diller: kod, kendi dilindeki adı, bayrağı (assets/flags/....svg), sayfanın lang değeri,
     sağdan sola mı. DÜZENLE: bir dilin bayrağını değiştirmek için flag değerini değiştir. */
  const LANGUAGES = [
    { code: 'tr', name: 'Türkçe', flag: 'tr', html: 'tr' },
    { code: 'en', name: 'English', flag: 'gb', html: 'en' },
    { code: 'ar', name: 'العربية', flag: 'sa', html: 'ar', rtl: true },
    { code: 'zh', name: '中文', flag: 'cn', html: 'zh-CN' },
    { code: 'ko', name: '한국어', flag: 'kr', html: 'ko' },
    { code: 'ja', name: '日本語', flag: 'jp', html: 'ja' },
    { code: 'hi', name: 'हिन्दी', flag: 'in', html: 'hi' },
    { code: 'fr', name: 'Français', flag: 'fr', html: 'fr' },
    { code: 'es', name: 'Español', flag: 'es', html: 'es' },
    { code: 'it', name: 'Italiano', flag: 'it', html: 'it' },
    { code: 'bn', name: 'বাংলা', flag: 'bd', html: 'bn' },
    { code: 'ru', name: 'Русский', flag: 'ru', html: 'ru' },
    { code: 'pt', name: 'Português', flag: 'br', html: 'pt-BR' },
    { code: 'id', name: 'Bahasa Indonesia', flag: 'id', html: 'id' },
    { code: 'de', name: 'Deutsch', flag: 'de', html: 'de' },
    { code: 'ur', name: 'اردو', flag: 'pk', html: 'ur', rtl: true },
  ];
  const flagSrc = (l) => `assets/flags/${l.flag}.svg`;

  /* DÜZENLE: çeviriler. {name} = sayfadaki data-name değeri, {n} = sayı. */
  const TEXTS = {
    // genel
    back: {
      tr: 'Geri', en: 'Back', ar: 'رجوع', zh: '返回', ko: '뒤로', ja: '戻る', hi: 'वापस',
      fr: 'Retour', es: 'Volver', it: 'Indietro', bn: 'ফিরে যান', ru: 'Назад', pt: 'Voltar',
      id: 'Kembali', de: 'Zurück', ur: 'واپس',
    },
    newTab: { // ekran okuyucular için, linkin arkasına eklenir
      tr: ' (yeni sekmede açılır)', en: ' (opens in a new tab)', ar: ' (يفتح في علامة تبويب جديدة)',
      zh: '（在新标签页中打开）', ko: ' (새 탭에서 열림)', ja: '（新しいタブで開きます）',
      hi: ' (नए टैब में खुलता है)', fr: ' (s’ouvre dans un nouvel onglet)', es: ' (se abre en una pestaña nueva)',
      it: ' (si apre in una nuova scheda)', bn: ' (নতুন ট্যাবে খোলে)', ru: ' (откроется в новой вкладке)',
      pt: ' (abre em uma nova aba)', id: ' (terbuka di tab baru)', de: ' (öffnet sich in einem neuen Tab)',
      ur: ' (نئے ٹیب میں کھلتا ہے)',
    },
    logoAlt: {
      tr: '{name} logosu', en: '{name} logo', ar: 'شعار {name}', zh: '{name} 标志', ko: '{name} 로고',
      ja: '{name}のロゴ', hi: '{name} लोगो', fr: 'Logo de {name}', es: 'Logotipo de {name}',
      it: 'Logo di {name}', bn: '{name} লোগো', ru: 'Логотип {name}', pt: 'Logotipo de {name}',
      id: 'Logo {name}', de: '{name}-Logo', ur: '{name} کا لوگو',
    },

    // ana menü
    siteTitle: { // sekmede görünen başlık
      tr: '{name} | Linkler', en: '{name} | Links', ar: '{name} | الروابط', zh: '{name} | 链接',
      ko: '{name} | 링크', ja: '{name} | リンク', hi: '{name} | लिंक', fr: '{name} | Liens',
      es: '{name} | Enlaces', it: '{name} | Link', bn: '{name} | লিংক', ru: '{name} | Ссылки',
      pt: '{name} | Links', id: '{name} | Tautan', de: '{name} | Links', ur: '{name} | لنکس',
    },
    mainMenu: {
      tr: 'Ana Menü', en: 'Main Menu', ar: 'القائمة الرئيسية', zh: '主菜单', ko: '메인 메뉴',
      ja: 'メインメニュー', hi: 'मुख्य मेनू', fr: 'Menu principal', es: 'Menú principal',
      it: 'Menu principale', bn: 'প্রধান মেনু', ru: 'Главное меню', pt: 'Menu principal',
      id: 'Menu Utama', de: 'Hauptmenü', ur: 'مرکزی مینو',
    },
    sections: {
      tr: 'Bölümler', en: 'Sections', ar: 'الأقسام', zh: '栏目', ko: '섹션', ja: 'セクション',
      hi: 'अनुभाग', fr: 'Sections', es: 'Secciones', it: 'Sezioni', bn: 'বিভাগসমূহ', ru: 'Разделы',
      pt: 'Seções', id: 'Bagian', de: 'Bereiche', ur: 'حصے',
    },
    contentAccounts: {
      tr: 'İçerik Ürettiğim Hesaplar', en: 'My Content Accounts', ar: 'حسابات المحتوى الخاصة بي',
      zh: '我的内容账号', ko: '내 콘텐츠 계정', ja: '私のコンテンツアカウント', hi: 'मेरे कंटेंट अकाउंट',
      fr: 'Mes comptes de contenu', es: 'Mis cuentas de contenido', it: 'I miei account di contenuti',
      bn: 'আমার কনটেন্ট অ্যাকাউন্ট', ru: 'Мои контент-аккаунты', pt: 'Minhas contas de conteúdo',
      id: 'Akun Konten Saya', de: 'Meine Content-Kanäle', ur: 'میرے مواد کے اکاؤنٹس',
    },
    myApps: {
      tr: 'Geliştirdiğim Uygulamalar', en: 'Apps I’ve Developed', ar: 'التطبيقات التي طورتها',
      zh: '我开发的应用', ko: '내가 개발한 앱', ja: '開発したアプリ', hi: 'मेरे बनाए ऐप्स',
      fr: 'Applications que j’ai créées', es: 'Aplicaciones que he creado',
      it: 'App che ho sviluppato', bn: 'আমার তৈরি অ্যাপ', ru: 'Мои приложения',
      pt: 'Aplicativos que desenvolvi', id: 'Aplikasi Buatan Saya', de: 'Meine Apps',
      ur: 'میری بنائی ہوئی ایپس',
    },
    myGames: {
      tr: 'Geliştirdiğim Oyunlar', en: 'Games I’ve Developed', ar: 'الألعاب التي طورتها',
      zh: '我开发的游戏', ko: '내가 개발한 게임', ja: '開発したゲーム', hi: 'मेरे बनाए गेम्स',
      fr: 'Jeux que j’ai créés', es: 'Juegos que he creado', it: 'Giochi che ho sviluppato',
      bn: 'আমার তৈরি গেম', ru: 'Мои игры', pt: 'Jogos que desenvolvi',
      id: 'Game Buatan Saya', de: 'Meine Spiele', ur: 'میرے بنائے ہوئے گیمز',
    },
    // ana menüdeki üç dairenin adları: her dilde HEP İKİ SATIR (\n = alt satıra geç) ki dil
    // değişince daireler yerinden oynamasın
    menuContent: {
      tr: 'İçerik Ürettiğim\nHesaplar', en: 'My Content\nAccounts', ar: 'حسابات المحتوى\nالخاصة بي',
      zh: '我的\n内容账号', ko: '내 콘텐츠\n계정', ja: '私のコンテンツ\nアカウント', hi: 'मेरे कंटेंट\nअकाउंट',
      fr: 'Mes comptes\nde contenu', es: 'Mis cuentas\nde contenido', it: 'I miei account\ndi contenuti',
      bn: 'আমার কনটেন্ট\nঅ্যাকাউন্ট', ru: 'Мои контент-\nаккаунты', pt: 'Minhas contas\nde conteúdo',
      id: 'Akun Konten\nSaya', de: 'Meine\nContent-Kanäle', ur: 'میرے مواد کے\nاکاؤنٹس',
    },
    menuApps: {
      tr: 'Geliştirdiğim\nUygulamalar', en: 'Apps I’ve\nDeveloped', ar: 'التطبيقات\nالتي طورتها',
      zh: '我开发的\n应用', ko: '내가 개발한\n앱', ja: '開発した\nアプリ', hi: 'मेरे बनाए\nऐप्स',
      fr: 'Applications\nque j’ai créées', es: 'Aplicaciones\nque he creado', it: 'App che ho\nsviluppato',
      bn: 'আমার তৈরি\nঅ্যাপ', ru: 'Мои\nприложения', pt: 'Aplicativos\nque desenvolvi',
      id: 'Aplikasi\nBuatan Saya', de: 'Meine\nApps', ur: 'میری بنائی ہوئی\nایپس',
    },
    menuGames: {
      tr: 'Geliştirdiğim\nOyunlar', en: 'Games I’ve\nDeveloped', ar: 'الألعاب\nالتي طورتها',
      zh: '我开发的\n游戏', ko: '내가 개발한\n게임', ja: '開発した\nゲーム', hi: 'मेरे बनाए\nगेम्स',
      fr: 'Jeux que\nj’ai créés', es: 'Juegos que\nhe creado', it: 'Giochi che ho\nsviluppato',
      bn: 'আমার তৈরি\nগেম', ru: 'Мои\nигры', pt: 'Jogos que\ndesenvolvi',
      id: 'Game\nBuatan Saya', de: 'Meine\nSpiele', ur: 'میرے بنائے ہوئے\nگیمز',
    },
    channels: {
      tr: 'Kanallar', en: 'Channels', ar: 'القنوات', zh: '频道', ko: '채널', ja: 'チャンネル', hi: 'चैनल',
      fr: 'Chaînes', es: 'Canales', it: 'Canali', bn: 'চ্যানেল', ru: 'Каналы', pt: 'Canais', id: 'Kanal',
      de: 'Kanäle', ur: 'چینلز',
    },
    apps: {
      tr: 'Uygulamalar', en: 'Apps', ar: 'التطبيقات', zh: '应用', ko: '앱', ja: 'アプリ', hi: 'ऐप्स',
      fr: 'Applications', es: 'Aplicaciones', it: 'App', bn: 'অ্যাপ', ru: 'Приложения', pt: 'Aplicativos',
      id: 'Aplikasi', de: 'Apps', ur: 'ایپس',
    },
    gamesSoon: {
      tr: 'Henüz geliştirdiğim oyunlar burada yer almıyor. Çok yakında!',
      en: 'My games aren’t here yet. Coming soon!',
      ar: 'ألعابي ليست هنا بعد. قريبًا!',
      zh: '我开发的游戏还没有上线。敬请期待！',
      ko: '아직 여기에 제 게임이 없습니다. 곧 공개됩니다!',
      ja: '開発したゲームはまだここにありません。近日公開！',
      hi: 'मेरे गेम्स अभी यहाँ नहीं हैं। जल्द आ रहे हैं!',
      fr: 'Mes jeux ne sont pas encore ici. Bientôt disponibles !',
      es: 'Mis juegos todavía no están aquí. ¡Muy pronto!',
      it: 'I miei giochi non sono ancora qui. Presto in arrivo!',
      bn: 'আমার গেমগুলো এখনো এখানে নেই। শিগগিরই আসছে!',
      ru: 'Моих игр здесь пока нет. Скоро!',
      pt: 'Meus jogos ainda não estão aqui. Em breve!',
      id: 'Game saya belum ada di sini. Segera hadir!',
      de: 'Meine Spiele sind noch nicht hier. Bald verfügbar!',
      ur: 'میرے گیمز ابھی یہاں موجود نہیں۔ جلد آ رہے ہیں!',
    },
    contact: {
      tr: 'İletişim', en: 'Contact', ar: 'تواصل', zh: '联系方式', ko: '연락처', ja: '連絡先', hi: 'संपर्क',
      fr: 'Contact', es: 'Contacto', it: 'Contatti', bn: 'যোগাযোগ', ru: 'Контакты', pt: 'Contato',
      id: 'Kontak', de: 'Kontakt', ur: 'رابطہ',
    },
    emailAlt: {
      tr: 'E-posta: {name}', en: 'Email: {name}', ar: 'البريد الإلكتروني: {name}', zh: '电子邮件：{name}',
      ko: '이메일: {name}', ja: 'メール: {name}', hi: 'ईमेल: {name}', fr: 'E-mail : {name}',
      es: 'Correo electrónico: {name}', it: 'E-mail: {name}', bn: 'ইমেইল: {name}', ru: 'Эл. почта: {name}',
      pt: 'E-mail: {name}', id: 'Email: {name}', de: 'E-Mail: {name}', ur: 'ای میل: {name}',
    },
    language: {
      tr: 'Dil', en: 'Language', ar: 'اللغة', zh: '语言', ko: '언어', ja: '言語', hi: 'भाषा', fr: 'Langue',
      es: 'Idioma', it: 'Lingua', bn: 'ভাষা', ru: 'Язык', pt: 'Idioma', id: 'Bahasa', de: 'Sprache', ur: 'زبان',
    },
    otherLanguages: {
      tr: 'Diğer Diller', en: 'Other Languages', ar: 'لغات أخرى', zh: '其他语言', ko: '다른 언어',
      ja: 'その他の言語', hi: 'अन्य भाषाएँ', fr: 'Autres langues', es: 'Otros idiomas', it: 'Altre lingue',
      bn: 'অন্যান্য ভাষা', ru: 'Другие языки', pt: 'Outros idiomas', id: 'Bahasa Lain', de: 'Weitere Sprachen',
      ur: 'دیگر زبانیں',
    },

    // uygulama sayfaları
    appPageTitle: { // sekmede görünen başlık
      tr: '{name} | Uygulama', en: '{name} | App', ar: '{name} | التطبيق', zh: '{name} | 应用', ko: '{name} | 앱',
      ja: '{name} | アプリ', hi: '{name} | ऐप', fr: '{name} | Application', es: '{name} | Aplicación', it: '{name} | App',
      bn: '{name} | অ্যাপ', ru: '{name} | Приложение', pt: '{name} | Aplicativo', id: '{name} | Aplikasi', de: '{name} | App',
      ur: '{name} | ایپ',
    },
    close: {
      tr: 'Kapat', en: 'Close', ar: 'إغلاق', zh: '关闭', ko: '닫기', ja: '閉じる', hi: 'बंद करें', fr: 'Fermer', es: 'Cerrar',
      it: 'Chiudi', bn: 'বন্ধ করুন', ru: 'Закрыть', pt: 'Fechar', id: 'Tutup', de: 'Schließen', ur: 'بند کریں',
    },

    // kanal sayfaları
    channelTitle: { // sekmede görünen başlık
      tr: '{name} | Sosyal Medya', en: '{name} | Social Media', ar: '{name} | وسائل التواصل الاجتماعي',
      zh: '{name} | 社交媒体', ko: '{name} | 소셜 미디어', ja: '{name} | ソーシャルメディア',
      hi: '{name} | सोशल मीडिया', fr: '{name} | Réseaux sociaux', es: '{name} | Redes sociales',
      it: '{name} | Social media', bn: '{name} | সোশ্যাল মিডিয়া', ru: '{name} | Соцсети',
      pt: '{name} | Redes sociais', id: '{name} | Media Sosial', de: '{name} | Social Media',
      ur: '{name} | سوشل میڈیا',
    },
    socialAccounts: {
      tr: 'Sosyal Medya Hesapları', en: 'Social Media Accounts', ar: 'حسابات التواصل الاجتماعي',
      zh: '社交媒体账号', ko: '소셜 미디어 계정', ja: 'SNSアカウント', hi: 'सोशल मीडिया अकाउंट',
      fr: 'Comptes sur les réseaux sociaux', es: 'Cuentas en redes sociales', it: 'Account social',
      bn: 'সোশ্যাল মিডিয়া অ্যাকাউন্ট', ru: 'Аккаунты в соцсетях', pt: 'Contas nas redes sociais',
      id: 'Akun Media Sosial', de: 'Social-Media-Konten', ur: 'سوشل میڈیا اکاؤنٹس',
    },

    // müzik ayarı (sol üst)
    music: {
      tr: 'Müzik', en: 'Music', ar: 'الموسيقى', zh: '音乐', ko: '음악', ja: '音楽', hi: 'संगीत', fr: 'Musique',
      es: 'Música', it: 'Musica', bn: 'সংগীত', ru: 'Музыка', pt: 'Música', id: 'Musik', de: 'Musik', ur: 'موسیقی',
    },
    musicVolume: {
      tr: 'Müzik sesi', en: 'Music volume', ar: 'مستوى صوت الموسيقى', zh: '音乐音量', ko: '음악 볼륨',
      ja: '音楽の音量', hi: 'संगीत की आवाज़', fr: 'Volume de la musique', es: 'Volumen de la música',
      it: 'Volume della musica', bn: 'সংগীতের ভলিউম', ru: 'Громкость музыки', pt: 'Volume da música',
      id: 'Volume musik', de: 'Musiklautstärke', ur: 'موسیقی کی آواز',
    },
    musicOn: {
      tr: 'Müziği aç', en: 'Turn music on', ar: 'تشغيل الموسيقى', zh: '打开音乐', ko: '음악 켜기',
      ja: '音楽をオンにする', hi: 'संगीत चालू करें', fr: 'Activer la musique', es: 'Activar la música',
      it: 'Attiva la musica', bn: 'সংগীত চালু করুন', ru: 'Включить музыку', pt: 'Ligar a música',
      id: 'Nyalakan musik', de: 'Musik einschalten', ur: 'موسیقی چلائیں',
    },
    musicStart: {
      tr: 'Müziği başlat', en: 'Start music', ar: 'ابدأ الموسيقى', zh: '播放音乐', ko: '음악 재생',
      ja: '音楽を再生', hi: 'संगीत शुरू करें', fr: 'Lancer la musique', es: 'Iniciar la música',
      it: 'Avvia la musica', bn: 'সংগীত শুরু করুন', ru: 'Запустить музыку', pt: 'Iniciar a música',
      id: 'Putar musik', de: 'Musik starten', ur: 'موسیقی شروع کریں',
    },
    musicOff: {
      tr: 'Müziği kapat', en: 'Turn music off', ar: 'إيقاف الموسيقى', zh: '关闭音乐', ko: '음악 끄기',
      ja: '音楽をオフにする', hi: 'संगीत बंद करें', fr: 'Couper la musique', es: 'Desactivar la música',
      it: 'Disattiva la musica', bn: 'সংগীত বন্ধ করুন', ru: 'Выключить музыку', pt: 'Desligar a música',
      id: 'Matikan musik', de: 'Musik ausschalten', ur: 'موسیقی بند کریں',
    },
    percent: {
      tr: '%{n}', en: '{n}%', ar: '{n}٪', zh: '{n}%', ko: '{n}%', ja: '{n}%', hi: '{n}%', fr: '{n} %',
      es: '{n} %', it: '{n}%', bn: '{n}%', ru: '{n} %', pt: '{n}%', id: '{n}%', de: '{n} %', ur: '{n}%',
    },
  };


  // Bir sayfanın kendine ait çevirileri ayrı bir dosyada olabilir (ör. superstarn-notes-texts.js);
  // o dosya bu dosyadan önce yüklenir ve window.siteExtraTexts'e yazar.
  Object.assign(TEXTS, window.siteExtraTexts || {});


  /* ------------------------------------------------------------ çeviri */

  const byCode = Object.fromEntries(LANGUAGES.map((l) => [l.code, l]));
  const store = {
    get() {
      try { return window.localStorage.getItem(STORAGE_KEY); } catch { return null; }
    },
    set(value) {
      try { window.localStorage.setItem(STORAGE_KEY, value); } catch { /* gizli sekme vb. */ }
    },
  };

  let current = byCode[store.get()] ? store.get() : DEFAULT;

  /** Bir anahtarın şu anki dildeki karşılığı; {name}, {n} gibi yerler params'tan doldurulur. */
  function t(key, params = {}) {
    const entry = TEXTS[key];
    const text = entry ? entry[current] ?? entry[DEFAULT] : key;
    return text.replace(/\{(\w+)\}/g, (match, name) => (params[name] ?? match));
  }

  /** Sayfadaki (ya da root içindeki) işaretli yazıları şu anki dile çevirir. */
  function apply(root = document) {
    for (const el of root.querySelectorAll('[data-i18n]')) {
      el.textContent = t(el.dataset.i18n, { name: el.dataset.name });
    }
    for (const el of root.querySelectorAll('[data-i18n-attr]')) {
      for (const pair of el.dataset.i18nAttr.split(',')) {
        const [attr, key] = pair.split(':').map((part) => part.trim());
        if (attr && key) el.setAttribute(attr, t(key, { name: el.dataset.name }));
      }
    }
  }

  function setPageLanguage() {
    const lang = byCode[current];
    document.documentElement.lang = lang.html;
    document.documentElement.dir = lang.rtl ? 'rtl' : 'ltr';
  }

  function setLanguage(code) {
    if (!byCode[code] || code === current) return;
    current = code;
    store.set(code);
    setPageLanguage();
    apply();
    updatePicker();
    // müzik ayarı, sekme başlığı gibi kendi yazısını kendisi yazanlar da güncellensin
    document.dispatchEvent(new CustomEvent('sitelanguagechange', { detail: { language: code } }));
  }


  /* ------------------------------------------------------------ dil seçici */

  const host = document.querySelector('[data-lang-picker]');
  let pill = null;
  let more = null;
  let menu = null;

  function buildPicker() {
    const flag = (l) => `<img class="lang-flag" src="${flagSrc(l)}" alt="" width="21" height="14">`;
    // üstteki Türkçe ve English: yalnızca bayrak (adı fareyle üzerine gelince görünür)
    const option = (l) =>
      `<button class="lang-option lang-flag-option" type="button" data-lang="${l.code}" aria-label="${l.name}" title="${l.name}">${flag(l)}</button>`;
    // listedekiler: bayrak, sağında dilin kendi adı
    const item = (l, cls) =>
      `<button class="lang-item ${cls}" type="button" data-lang="${l.code}">${flag(l)}` +
      `<span lang="${l.html}" dir="${l.rtl ? 'rtl' : 'ltr'}">${l.name}</span></button>`;
    host.innerHTML = `
      <div class="lang-pill">
        ${MAIN.map((code) => option(byCode[code])).join('')}
        <button class="lang-option lang-more" type="button" aria-expanded="false" aria-controls="lang-menu">
          <img class="lang-globe" src="assets/icons/globe-color.svg" alt="" width="16" height="16">
          <img class="lang-flag lang-more-flag" src="${flagSrc(byCode[current])}" alt="" width="21" height="14">
          <span class="lang-more-name"></span>
          <svg class="lang-caret" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
      </div>
      <div class="lang-menu" id="lang-menu" hidden>
        ${MAIN.map((code) => item(byCode[code], 'lang-item--main')).join('')}
        <p class="lang-menu-title" data-i18n="otherLanguages"></p>
        ${LANGUAGES.filter((l) => !MAIN.includes(l.code)).map((l) => item(l, '')).join('')}
      </div>`;
    pill = host.querySelector('.lang-pill');
    more = host.querySelector('.lang-more');
    menu = host.querySelector('.lang-menu');

    host.addEventListener('click', (event) => {
      const choice = event.target.closest('[data-lang]');
      if (choice) {
        setLanguage(choice.dataset.lang);
        openMenu(false);
      } else if (event.target.closest('.lang-more')) {
        openMenu(menu.hidden);
      }
    });
    document.addEventListener('click', (event) => {
      if (!menu.hidden && !host.contains(event.target)) openMenu(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !menu.hidden) {
        openMenu(false);
        more.focus();
      }
    });
  }

  function openMenu(open) {
    menu.hidden = !open;
    more.setAttribute('aria-expanded', String(open));
  }

  function updatePicker() {
    if (!pill) return;
    const lang = byCode[current];
    const other = !MAIN.includes(current);
    pill.classList.toggle('is-other', other);
    for (const el of host.querySelectorAll('[data-lang]')) {
      const active = el.dataset.lang === current;
      if (el.classList.contains('lang-option')) el.setAttribute('aria-pressed', String(active));
      else if (active) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
    }
    more.setAttribute('aria-pressed', String(other));
    more.setAttribute('aria-label', other ? `${t('otherLanguages')}: ${lang.name}` : t('otherLanguages'));
    const name = more.querySelector('.lang-more-name');
    name.textContent = other ? lang.name : t('otherLanguages');
    if (other) name.lang = lang.html;
    else name.removeAttribute('lang');
    more.querySelector('.lang-more-flag').src = flagSrc(lang); // başka dil seçiliyse dünyanın yerinde onun bayrağı
  }


  /* ------------------------------------------------------------ başla */

  window.siteI18n = { t, apply, language: () => current, setLanguage };
  setPageLanguage();
  if (host) buildPicker();
  apply();
  updatePicker();
})();
