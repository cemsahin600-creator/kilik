/* ==========================================================================
   KILIK v2 — Akıllı Gardırop, Haftalık Kombin Planlayıcı & 3D Saydam Manken
   Relative paths only for GitHub Pages subpath hosting.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- Constants & Taxonomy ---------- */
  const STORAGE_KEYS = {
    ITEMS: 'kilik_items_v1',
    PLANS: 'kilik_plans_v1',
    SETTINGS: 'kilik_settings_v1',
    WEATHER: 'kilik_weather_v1',
    DRAFT: 'kilik_item_draft_v2'
  };

  const CATEGORIES = {
    'Üst Giyim': ['Tişört', 'Gömlek', 'Sweatshirt', 'Kazak', 'Hırka'],
    'Alt Giyim': ['Jogger Pantolon', 'Kot Pantolon', 'Kumaş Pantolon', 'Şort'],
    'Dış Giyim': ['Mont', 'Ceket', 'Yelek'],
    'Ayakkabı': ['Sneaker', 'Bot', 'Klasik Ayakkabı', 'Loafer', 'Spor Ayakkabı'],
    'Aksesuar': ['Saat', 'Kemer', 'Çanta', 'Gözlük', 'Kravat / Mendil']
  };

  const COLOR_HEX = {
    'Siyah': '#17191f',
    'Antrasit': '#373c45',
    'Gri': '#848b96',
    'Beyaz': '#f1f3f6',
    'Ekru': '#e7dfd0',
    'Lacivert': '#1c2d4a',
    'Mavi': '#3a6291',
    'Bordo': '#5e2329',
    'Haki': '#4b5642',
    'Bej': '#c7b89c',
    'Kahverengi': '#5d4030',
    'Taba': '#9b6236',
    'Zümrüt': '#1e5043'
  };

  const TR_DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const TR_MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

  const WMO_MAP = {
    0: { icon: '☀', text: 'Açık' },
    1: { icon: '🌤', text: 'Az Bulutlu' },
    2: { icon: '⛅', text: 'Parçalı Bulutlu' },
    3: { icon: '☁', text: 'Kapalı' },
    45: { icon: '🌫', text: 'Sisli' },
    48: { icon: '🌫', text: 'Kırağılı Sis' },
    51: { icon: '🌦', text: 'Hafif Çisenti' },
    53: { icon: '🌦', text: 'Çisenti' },
    55: { icon: '🌧', text: 'Yoğun Çisenti' },
    61: { icon: '🌧', text: 'Hafif Yağmur' },
    63: { icon: '🌧', text: 'Yağmurlu' },
    65: { icon: '🌧', text: 'Kuvvetli Yağmur' },
    71: { icon: '🌨', text: 'Hafif Kar' },
    73: { icon: '❄', text: 'Karlı' },
    75: { icon: '❄', text: 'Yoğun Kar' },
    80: { icon: '🌦', text: 'Sağanak' },
    81: { icon: '🌧', text: 'Kuvvetli Sağanak' },
    82: { icon: '⛈', text: 'Şiddetli Sağanak' },
    95: { icon: '⛈', text: 'Fırtına' }
  };

  /* ---------- Runtime State ---------- */
  const state = {
    items: [],
    plans: [],
    settings: {
      gasUrl: '',
      Gemini_API_Anahtari: '',
      geminiModel: 'gemini-2.5-flash',
      Sehir: 'İstanbul/Sultanbeyli',
      lat: 40.9607,
      lon: 29.2707,
      Boy: '183',
      Tema: 'Koyu'
    },
    weather: { updatedAt: 0, current: null, daily: {} },
    activeView: 'dashboard',
    wardrobeFilter: { status: 'aktif_hepsi', category: 'Tümü', season: '', style: '', search: '' },
    weekOffset: 0,
    pendingItemImage: null,
    pendingShopImage: null,
    selectedPlanItemIds: new Set(),
    selectedMqItemIds: new Set(),
    rejectedCombosByPlan: {},
    activeWornPlanId: null,
    activeModalMqPlanId: null,
    activeModalMqItemIds: [],
    activeModalMqTitle: '',
    lastAiCombo: null,
    isGasConnected: false,
    isSyncing: false,
    driveBase64Cache: new Map(), // driveFileId -> data:image/...;base64,...
    uploadChain: Promise.resolve()
  };

  const mqInstances = {
    ai: null,
    modal: null
  };

  /* ---------- Helpers ---------- */
  function $(id) { return document.getElementById(id); }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayIso() { return toLocalIso(new Date()); }

  function toLocalIso(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseIso(iso) {
    const [y, m, d] = String(iso || todayIso()).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }

  function addDays(iso, delta) {
    const d = parseIso(iso);
    d.setDate(d.getDate() + delta);
    return toLocalIso(d);
  }

  function getMondayIso(offsetWeeks) {
    const now = new Date();
    const day = now.getDay();
    const diffToMon = (day === 0 ? -6 : 1 - day) + offsetWeeks * 7;
    return toLocalIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon));
  }

  function colorToHex(colorName) {
    if (!colorName) return '#646c7a';
    const clean = String(colorName).trim();
    if (/^#[0-9a-f]{3,6}$/i.test(clean)) return clean;
    const lc = clean.toLowerCase();
    for (const [k, v] of Object.entries(COLOR_HEX)) {
      if (lc.includes(k.toLowerCase())) return v;
    }
    if (lc.includes('kırmızı')) return '#6e2329';
    if (lc.includes('yeşil')) return '#2d5041';
    if (lc.includes('krem')) return '#e5dccb';
    return '#6b7280';
  }

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function nearestTurkishColor(r, g, b) {
    let best = 'Gri';
    let bestDist = Infinity;
    for (const [name, hex] of Object.entries(COLOR_HEX)) {
      const c = hexToRgb(hex);
      const d = (r - c.r) ** 2 + (g - c.g) ** 2 + (b - c.b) ** 2;
      if (d < bestDist) { bestDist = d; best = name; }
    }
    return best;
  }

  function isArchive(status) {
    const s = String(status || '').toLowerCase();
    return s === 'eskiler' || s === 'arşiv' || s === 'arsiv';
  }

  function extractDriveFileId(url) {
    if (!url) return '';
    const m1 = String(url).match(/[?&]id=([a-zA-Z0-9_-]{20,})/);
    if (m1) return m1[1];
    const m2 = String(url).match(/\/d\/([a-zA-Z0-9_-]{20,})/);
    if (m2) return m2[1];
    return '';
  }

  function generateId(prefix) {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;
  }

  function toast(msg, type) {
    const box = $('toast-container');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  function isLikelyValidGeminiKey(key) {
    return /^AIza[A-Za-z0-9_-]{20,}$/.test(String(key || '').trim());
  }

  function getGeminiKey() {
    return (state.settings.Gemini_API_Anahtari || '').trim();
  }

  /* ---------- Stylized SVG Placeholder Generator ---------- */
  function makeGarmentSvg(category, subCategory, colorName, label) {
    const hex = colorToHex(colorName);
    const isLight = ['#f1f3f6', '#e7dfd0', '#c7b89c', '#e5dccb'].includes(hex.toLowerCase());
    const stroke = isLight ? '#2c313c' : '#d8dce4';
    const hi = isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.14)';
    let path = '';

    if (category === 'Üst Giyim') {
      if ((subCategory || '').includes('Gömlek')) {
        path = `<path d="M90 66 L120 52 L144 68 L168 52 L198 66 L236 96 L216 142 L192 126 L192 252 L96 252 L96 126 L72 142 L52 96 Z" fill="${hex}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
                <path d="M120 52 L144 90 L126 100 L110 66 Z M168 52 L144 90 L162 100 L178 66 Z" fill="${hi}" stroke="${stroke}" stroke-width="2"/>
                <line x1="144" y1="90" x2="144" y2="250" stroke="${stroke}" stroke-width="2" stroke-dasharray="6 14"/>`;
      } else {
        path = `<path d="M96 64 C112 78 176 78 192 64 L236 92 L218 148 L192 132 L192 252 L96 252 L96 132 L70 148 L52 92 Z" fill="${hex}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
                <path d="M108 66 C122 92 166 92 180 66" fill="none" stroke="${stroke}" stroke-width="2.5"/>`;
      }
    } else if (category === 'Alt Giyim') {
      path = `<path d="M96 58 L192 58 L204 256 L158 256 L144 134 L130 256 L84 256 Z" fill="${hex}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
              <line x1="94" y1="78" x2="194" y2="78" stroke="${stroke}" stroke-width="2" stroke-opacity="0.6"/>`;
    } else if (category === 'Dış Giyim') {
      path = `<path d="M88 60 L122 48 L144 64 L166 48 L200 60 L242 98 L224 214 L196 210 L194 128 L192 260 L96 260 L94 128 L92 210 L64 214 L46 98 Z" fill="${hex}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
              <line x1="144" y1="132" x2="144" y2="260" stroke="${stroke}" stroke-width="2.5"/>`;
    } else if (category === 'Ayakkabı') {
      path = `<path d="M52 178 C62 142 98 138 118 148 L156 168 L220 176 C236 180 242 196 236 208 L52 208 Z" fill="${hex}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
              <rect x="50" y="206" width="188" height="14" rx="5" fill="${isLight ? '#2c313c' : '#e5e8ee'}"/>`;
    } else {
      path = `<circle cx="144" cy="152" r="56" fill="${hex}" stroke="${stroke}" stroke-width="3.5"/>
              <circle cx="144" cy="152" r="42" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-opacity="0.6"/>
              <line x1="144" y1="152" x2="144" y2="124" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
              <line x1="144" y1="152" x2="168" y2="160" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round"/>`;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 288 340">
      <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#191c22"/><stop offset="100%" stop-color="#0d0e12"/></linearGradient></defs>
      <rect width="288" height="340" fill="url(#bg)"/>
      ${path}
      <text x="144" y="308" text-anchor="middle" fill="#c7ccd6" font-family="sans-serif" font-size="13" font-weight="600">${escapeHtml((label || subCategory || '').slice(0, 22))}</text>
      <text x="144" y="325" text-anchor="middle" fill="#7c8494" font-family="sans-serif" font-size="10">${escapeHtml(colorName || '')}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function itemImage(item) {
    if (item && item.Gorsel_URL) return item.Gorsel_URL;
    return makeGarmentSvg(item.Kategori, item.Alt_Kategori, item.Renk, item['Adı']);
  }

  /* ---------- Demo Seed (no price/purchase date focus) ---------- */
  function buildDemoData() {
    const today = todayIso();
    const items = [
      { ID: 'KLK-D01', 'Adı': 'Siyah Merino Kazak', Kategori: 'Üst Giyim', Alt_Kategori: 'Kazak', Renk: 'Siyah', Mevsim: 'Kış', Tarz: 'Şık', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 14, Notlar: 'Slim fit, sıcak tutar', AI_Etiketleri: 'kış, şık, akşam' },
      { ID: 'KLK-D02', 'Adı': 'Beyaz Oxford Gömlek', Kategori: 'Üst Giyim', Alt_Kategori: 'Gömlek', Renk: 'Beyaz', Mevsim: 'Mevsimlik', Tarz: 'İş', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 11, Notlar: 'Ceket altı ve tek başına', AI_Etiketleri: 'iş, toplantı, klasik' },
      { ID: 'KLK-D03', 'Adı': 'Antrasit Blazer Ceket', Kategori: 'Dış Giyim', Alt_Kategori: 'Ceket', Renk: 'Antrasit', Mevsim: 'Kış', Tarz: 'İş', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 9, Notlar: '183 cm ideal kalıp', AI_Etiketleri: 'toplantı, janti, dış-giyim' },
      { ID: 'KLK-D04', 'Adı': 'Lacivert Kumaş Pantolon', Kategori: 'Alt Giyim', Alt_Kategori: 'Kumaş Pantolon', Renk: 'Lacivert', Mevsim: 'Mevsimlik', Tarz: 'İş', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 12, Notlar: 'Regular tapered kesim', AI_Etiketleri: 'ofis, şık' },
      { ID: 'KLK-D05', 'Adı': 'Koyu Kot Pantolon', Kategori: 'Alt Giyim', Alt_Kategori: 'Kot Pantolon', Renk: 'Lacivert', Mevsim: 'Mevsimlik', Tarz: 'Günlük', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 19, Notlar: 'Günlük kurtarıcı', AI_Etiketleri: 'denim, günlük' },
      { ID: 'KLK-D06', 'Adı': 'Gri Kapüşonlu Sweatshirt', Kategori: 'Üst Giyim', Alt_Kategori: 'Sweatshirt', Renk: 'Gri', Mevsim: 'Kış', Tarz: 'Spor', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 7, Notlar: 'Kalın şardonlu', AI_Etiketleri: 'spor, hafta-sonu' },
      { ID: 'KLK-D07', 'Adı': 'Siyah Şişme Mont', Kategori: 'Dış Giyim', Alt_Kategori: 'Mont', Renk: 'Siyah', Mevsim: 'Kış', Tarz: 'Günlük', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 10, Notlar: 'Su itici kumaş', AI_Etiketleri: 'yağmurlu, soğuk' },
      { ID: 'KLK-D08', 'Adı': 'Beyaz Deri Sneaker', Kategori: 'Ayakkabı', Alt_Kategori: 'Sneaker', Renk: 'Beyaz', Mevsim: 'Mevsimlik', Tarz: 'Günlük', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 16, Notlar: 'Minimal deri', AI_Etiketleri: 'günlük, rahat' },
      { ID: 'KLK-D09', 'Adı': 'Siyah Chelsea Bot', Kategori: 'Ayakkabı', Alt_Kategori: 'Bot', Renk: 'Siyah', Mevsim: 'Kış', Tarz: 'Şık', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 8, Notlar: 'Yağmur ve soğuk için', AI_Etiketleri: 'kış, şık, yağmurlu' },
      { ID: 'KLK-D10', 'Adı': 'Gümüş Kasa Saat', Kategori: 'Aksesuar', Alt_Kategori: 'Saat', Renk: 'Siyah', Mevsim: 'Mevsimlik', Tarz: 'Şık', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 22, Notlar: 'Otomatik', AI_Etiketleri: 'aksesuar, şık' },
      { ID: 'KLK-D11', 'Adı': 'Bordo Desenli Hırka', Kategori: 'Üst Giyim', Alt_Kategori: 'Hırka', Renk: 'Bordo', Mevsim: 'Kış', Tarz: 'Günlük', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 0, Notlar: '', AI_Etiketleri: 'örgü, günlük' },
      { ID: 'KLK-D12', 'Adı': 'Haki Çizgili Gömlek', Kategori: 'Üst Giyim', Alt_Kategori: 'Gömlek', Renk: 'Haki', Mevsim: 'Mevsimlik', Tarz: 'Günlük', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 3, Notlar: '', AI_Etiketleri: 'rahat, günlük' }
    ];
    return {
      items,
      plans: [{
        Plan_ID: 'PLN-D01',
        Tarih: today,
        Gun_Adi: TR_DAYS[parseIso(today).getDay()],
        Zaman_Dilimi: 'Ana Kombin',
        Etkinlik_Adi: 'Günlük Kombin',
        Kiyafet_ID_Listesi: ['KLK-D03', 'KLK-D01', 'KLK-D04', 'KLK-D09', 'KLK-D10'],
        AI_Manken_Gorsel_URL: '',
        Hava_Durumu_Notu: '',
        Giyildi_Mi: false
      }]
    };
  }

  /* ---------- Persistence & Theme ---------- */
  function loadLocal() {
    try {
      const savedSet = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (savedSet) state.settings = Object.assign({}, state.settings, JSON.parse(savedSet));
      const savedItems = localStorage.getItem(STORAGE_KEYS.ITEMS);
      const savedPlans = localStorage.getItem(STORAGE_KEYS.PLANS);
      if (savedItems) {
        state.items = JSON.parse(savedItems);
        state.plans = savedPlans ? JSON.parse(savedPlans) : [];
      } else if (!state.settings.gasUrl) {
        const demo = buildDemoData();
        state.items = demo.items;
        state.plans = demo.plans;
        saveLocal();
      }
      const savedWeather = localStorage.getItem(STORAGE_KEYS.WEATHER);
      if (savedWeather) state.weather = JSON.parse(savedWeather);
    } catch (err) {
      if (!state.settings.gasUrl) {
        const demo = buildDemoData();
        state.items = demo.items;
        state.plans = demo.plans;
      }
    }
    applyTheme(state.settings.Tema);
  }

  function saveLocal() {
    try {
      // Never persist huge raw Base64 dataURLs to localStorage when Drive backend is active
      const sanitizedItems = state.settings.gasUrl
        ? state.items.map((it) => (String(it.Gorsel_URL || '').startsWith('data:image/jpeg;base64,') && String(it.Gorsel_URL).length > 50000
          ? { ...it, Gorsel_URL: '' }
          : it))
        : state.items;
      localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(sanitizedItems));
      localStorage.setItem(STORAGE_KEYS.PLANS, JSON.stringify(state.plans));
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(state.settings));
    } catch (err) {
      toast('Yerel önbellek doldu; Drive bağlantısı üzerinden çalışmaya devam ediliyor.', 'err');
    }
  }

  function applyTheme(themeName) {
    const isLight = String(themeName || '').toLowerCase() === 'açık' || String(themeName || '').toLowerCase() === 'light';
    document.documentElement.setAttribute('data-theme', isLight ? 'light' : 'dark');
    const meta = $('meta-theme-color');
    if (meta) meta.setAttribute('content', isLight ? '#F3F4F6' : '#0A0B0D');
  }

  function updateSyncBadges(connected, labelText, syncing) {
    const sb = $('sidebar-sync-badge');
    const tb = $('topbar-sync-btn');
    const cb = $('settings-conn-badge');
    const lbl = labelText || (syncing ? 'Eşitleniyor...' : (connected ? 'Drive Bağlı' : 'Yerel Demo'));
    [sb, tb].forEach((el) => {
      if (!el) return;
      el.classList.toggle('connected', connected && !syncing);
      el.classList.toggle('syncing', Boolean(syncing));
      const sp = el.querySelector('.sync-label');
      if (sp) sp.textContent = el === tb ? (syncing ? 'Eşitl...' : (connected ? 'Drive' : 'Demo')) : lbl;
    });
    if (cb) {
      cb.textContent = lbl;
      cb.className = 'badge ' + (syncing ? 'badge-gold' : (connected ? 'badge-ok' : 'badge-warn'));
    }
  }

  function updateGeminiKeyHint() {
    const key = getGeminiKey();
    const badge = $('gemini-key-badge');
    const hint = $('gemini-key-hint');
    if (!key) {
      if (badge) { badge.textContent = 'Girilmedi'; badge.className = 'badge badge-warn'; }
      if (hint) hint.innerHTML = 'Ücretsiz anahtar: <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" class="text-link">aistudio.google.com/apikey</a> (her zaman <code>AIzaSy...</code> ile başlar).';
      return;
    }
    if (isLikelyValidGeminiKey(key)) {
      if (badge) { badge.textContent = 'Format Uygun'; badge.className = 'badge badge-ok'; }
      if (hint) hint.innerHTML = 'Anahtar formatı doğru görünüyor. Doğrulamak için <strong>API Test Et</strong> butonuna basın.';
    } else {
      if (badge) { badge.textContent = 'Geçersiz Format'; badge.className = 'badge badge-danger'; }
      if (hint) hint.innerHTML = '⚠ Bu anahtar <code>AIzaSy...</code> ile başlamıyor (Google AI Studio anahtarı değil). <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" class="text-link">AI Studio’dan</a> yeni anahtar alın.';
    }
  }

  /* ---------- Google Apps Script Client ---------- */
  async function gasGet(params) {
    const base = (state.settings.gasUrl || '').trim();
    if (!base) throw new Error('Apps Script URL tanımlı değil.');
    const qs = new URLSearchParams(params).toString();
    const sep = base.includes('?') ? '&' : '?';
    const res = await fetch(base + sep + qs, { method: 'GET' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  async function gasPost(payload) {
    const base = (state.settings.gasUrl || '').trim();
    if (!base) throw new Error('Apps Script URL tanımlı değil.');
    const res = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  function queueDriveTask(taskFn) {
    state.uploadChain = state.uploadChain.then(taskFn).catch(() => {});
    return state.uploadChain;
  }

  async function pullFromDrive(silent) {
    if (!state.settings.gasUrl) return;
    state.isSyncing = true;
    updateSyncBadges(false, 'Eşitleniyor...', true);
    try {
      const data = await gasGet({ action: 'getAll' });
      if (!data.ok) throw new Error(data.error || 'Bilinmeyen hata');
      if (Array.isArray(data.kiyafetler)) state.items = data.kiyafetler;
      if (Array.isArray(data.haftalikPlan)) state.plans = data.haftalikPlan;
      if (data.ayarlar) {
        if (data.ayarlar.Sehir) state.settings.Sehir = data.ayarlar.Sehir;
        if (data.ayarlar.Boy) state.settings.Boy = String(data.ayarlar.Boy);
        if (data.ayarlar.Tema) state.settings.Tema = data.ayarlar.Tema;
        if (data.ayarlar.Gemini_API_Anahtari && !state.settings.Gemini_API_Anahtari) {
          state.settings.Gemini_API_Anahtari = data.ayarlar.Gemini_API_Anahtari;
        }
      }
      state.isGasConnected = true;
      state.isSyncing = false;
      applyTheme(state.settings.Tema);
      saveLocal();
      updateSyncBadges(true, 'Drive Bağlı', false);
      renderAll();
      if (!silent) toast('Google Drive verileri eşitlendi.', 'ok');
    } catch (err) {
      state.isGasConnected = false;
      state.isSyncing = false;
      updateSyncBadges(false, 'Bağlantı Hatası', false);
      if (!silent) toast('Drive eşitlenemedi: ' + err.message, 'err');
    }
  }

  async function resolveCorsSafeImages(items) {
    const result = {};
    const needDriveIds = [];

    items.forEach((p) => {
      const url = p.Gorsel_URL || '';
      if (!url) {
        result[p.ID] = makeGarmentSvg(p.Kategori, p.Alt_Kategori, p.Renk, p['Adı']);
        return;
      }
      if (url.startsWith('data:')) {
        result[p.ID] = url;
        return;
      }
      const fid = extractDriveFileId(url);
      if (fid) {
        if (state.driveBase64Cache.has(fid)) {
          result[p.ID] = state.driveBase64Cache.get(fid);
        } else {
          needDriveIds.push({ itemId: p.ID, fileId: fid });
        }
      } else {
        result[p.ID] = url;
      }
    });

    if (needDriveIds.length && state.settings.gasUrl) {
      try {
        const uniq = [...new Set(needDriveIds.map((x) => x.fileId))];
        const res = await gasGet({ action: 'getImagesBase64', ids: uniq.join(',') });
        if (res && res.ok && res.images) {
          Object.entries(res.images).forEach(([fid, dataUrl]) => {
            state.driveBase64Cache.set(fid, dataUrl);
          });
        }
      } catch (ignore) {}
      needDriveIds.forEach(({ itemId, fileId }) => {
        if (state.driveBase64Cache.has(fileId)) {
          result[itemId] = state.driveBase64Cache.get(fileId);
        }
      });
    }

    return result;
  }

  /* ---------- Weather (Open-Meteo) ---------- */
  async function geocodeCity(cityRaw) {
    const query = String(cityRaw || 'İstanbul').split('/')[0].trim();
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=tr&format=json`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.results && data.results[0]) {
      return { lat: data.results[0].latitude, lon: data.results[0].longitude };
    }
    return null;
  }

  async function fetchWeather(force) {
    const now = Date.now();
    if (!force && state.weather && now - (state.weather.updatedAt || 0) < 3 * 3600 * 1000 && Object.keys(state.weather.daily || {}).length) {
      renderWeatherUI();
      return;
    }
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${state.settings.lat}&longitude=${state.settings.lon}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=14`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const dailyMap = {};
      if (data.daily && Array.isArray(data.daily.time)) {
        data.daily.time.forEach((iso, i) => {
          dailyMap[iso] = {
            code: data.daily.weather_code[i],
            max: Math.round(data.daily.temperature_2m_max[i]),
            min: Math.round(data.daily.temperature_2m_min[i])
          };
        });
      }
      state.weather = {
        updatedAt: now,
        current: data.current ? { temp: Math.round(data.current.temperature_2m), code: data.current.weather_code } : null,
        daily: dailyMap
      };
      localStorage.setItem(STORAGE_KEYS.WEATHER, JSON.stringify(state.weather));
    } catch (ignore) {}
    renderWeatherUI();
    if (state.activeView === 'calendar') renderCalendar();
  }

  function getWeatherTip(temp) {
    if (temp == null) return 'Kombin önerileri güncel sıcaklığa göre optimize edilir.';
    if (temp <= 8) return 'Hava soğuk: Kalın kazak, ceket/mont ve kapalı ayakkabı tercih edin.';
    if (temp <= 15) return 'Serin gün: Uzun kollu gömlek veya kazak ile katmanlı kombin ideal.';
    if (temp <= 22) return 'Ilık hava: Mevsimlik gömlek veya sweatshirt yeterli olur.';
    return 'Sıcak hava: Nefes alan açık renk gömlek veya tişört tercih edin.';
  }

  function renderWeatherUI() {
    const cur = state.weather && state.weather.current;
    const todayW = state.weather && state.weather.daily && state.weather.daily[todayIso()];
    const wInfo = cur ? (WMO_MAP[cur.code] || { icon: '☁', text: 'Bulutlu' }) : { icon: '☁', text: 'Önbellek yok' };
    const pillText = cur ? `${wInfo.icon} ${cur.temp}°C` : '— °C';
    if ($('sidebar-weather-pill')) $('sidebar-weather-pill').textContent = pillText;
    if ($('topbar-weather-pill')) $('topbar-weather-pill').textContent = pillText;
    if ($('dash-city-label')) $('dash-city-label').textContent = state.settings.Sehir || 'İstanbul/Sultanbeyli';
    if ($('dash-temp-now')) $('dash-temp-now').textContent = cur ? `${cur.temp}°` : '--°';
    if ($('dash-weather-icon')) $('dash-weather-icon').textContent = wInfo.icon;
    if ($('dash-weather-desc')) $('dash-weather-desc').textContent = wInfo.text;
    if ($('dash-weather-range')) {
      $('dash-weather-range').textContent = todayW ? `Yüksek ${todayW.max}° / Düşük ${todayW.min}°` : 'Hava verisi bekleniyor';
    }
    if ($('dash-weather-tip')) $('dash-weather-tip').textContent = getWeatherTip(cur ? cur.temp : null);
  }

  /* ---------- Low-RAM Camera & Image Compression Pipeline ---------- */
  async function compressImageFile(file) {
    const maxSide = 800;
    let bitmap = null;
    let objUrl = null;
    let canvas = null;
    try {
      let srcW, srcH, drawSource;
      if (window.createImageBitmap) {
        try {
          bitmap = await createImageBitmap(file, { resizeWidth: maxSide, resizeQuality: 'medium' });
        } catch (e) {
          bitmap = await createImageBitmap(file);
        }
        srcW = bitmap.width;
        srcH = bitmap.height;
        drawSource = bitmap;
      } else {
        objUrl = URL.createObjectURL(file);
        const img = await new Promise((resolve, reject) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = () => reject(new Error('Görsel okunamadı.'));
          im.src = objUrl;
        });
        srcW = img.naturalWidth || img.width;
        srcH = img.naturalHeight || img.height;
        drawSource = img;
      }

      let w = srcW;
      let h = srcH;
      if (w > maxSide || h > maxSide) {
        if (w >= h) { h = Math.round((h * maxSide) / w); w = maxSide; }
        else { w = Math.round((w * maxSide) / h); h = maxSide; }
      }

      canvas = document.createElement('canvas');
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(drawSource, 0, 0, canvas.width, canvas.height);

      // Extract dominant color from center 40% crop (avoids background)
      const cx = Math.floor(canvas.width * 0.3);
      const cy = Math.floor(canvas.height * 0.3);
      const cw = Math.max(1, Math.floor(canvas.width * 0.4));
      const ch = Math.max(1, Math.floor(canvas.height * 0.4));
      let detectedColor = '';
      try {
        const px = ctx.getImageData(cx, cy, cw, ch).data;
        let sr = 0, sg = 0, sb = 0, cnt = 0;
        for (let i = 0; i < px.length; i += 16) {
          sr += px[i]; sg += px[i + 1]; sb += px[i + 2]; cnt++;
        }
        if (cnt > 0) {
          detectedColor = nearestTurkishColor(sr / cnt, sg / cnt, sb / cnt);
        }
      } catch (ignore) {}

      const dataUrl = canvas.toDataURL('image/jpeg', 0.74);
      const base64 = dataUrl.split(',')[1];
      const kb = Math.round((base64.length * 0.75) / 1024);
      return { dataUrl, base64, mime: 'image/jpeg', kb, w: canvas.width, h: canvas.height, detectedColor };
    } finally {
      if (bitmap && bitmap.close) { try { bitmap.close(); } catch (ignore) {} }
      if (objUrl) { try { URL.revokeObjectURL(objUrl); } catch (ignore) {} }
      if (canvas) { canvas.width = 0; canvas.height = 0; }
    }
  }

  /* ---------- Draft Persistence for Android Tab Recovery ---------- */
  function saveItemDraft() {
    try {
      sessionStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify({
        name: $('item-name').value,
        cat: $('item-category').value,
        sub: $('item-subcategory').value,
        color: $('item-color').value,
        season: $('item-season').value,
        style: $('item-style').value,
        status: $('item-status').value,
        tags: $('item-ai-tags').value,
        notes: $('item-notes').value
      }));
    } catch (ignore) {}
  }

  function clearItemDraft() {
    try { sessionStorage.removeItem(STORAGE_KEYS.DRAFT); } catch (ignore) {}
  }

  /* ---------- Gemini API Helpers ---------- */
  async function callGemini(parts, expectJson) {
    const key = getGeminiKey();
    if (!key) throw new Error('Gemini API anahtarı girilmemiş.');
    if (!isLikelyValidGeminiKey(key)) {
      throw new Error('Geçersiz Gemini API anahtarı formatı (AIzaSy... ile başlamalı).');
    }
    const model = state.settings.geminiModel || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
    const body = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.4,
        ...(expectJson ? { responseMimeType: 'application/json' } : {})
      }
    };
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      throw new Error((data.error && data.error.message) || ('Gemini HTTP ' + res.status));
    }
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (expectJson) {
      const cleaned = text.replace(/```json|```/g, '').trim();
      return JSON.parse(cleaned);
    }
    return text;
  }

  /* ---------- Smart Weekly Rotation Engine ---------- */
  function isRainyCode(code) {
    return [51, 53, 55, 61, 63, 65, 80, 81, 82, 95].includes(Number(code));
  }

  function pickOutfitForDay({ dateIso, occasionText, usedTopIds, usedBottomHistory, sameDayIds, excludedSignatures }) {
    const clean = state.items.filter((x) => x.Durum === 'Aktif');
    if (!clean.length) return { title: 'Temiz Parça Yok', itemIds: [], reason: 'Aktif ve temiz kıyafet bulunamadı.', eventName: 'Günlük Kombin' };

    const w = state.weather && state.weather.daily && state.weather.daily[dateIso];
    const temp = w ? Math.round((w.max + w.min) / 2) : (state.weather?.current?.temp ?? 12);
    const rainy = w ? isRainyCode(w.code) : false;
    const p = String(occasionText || '').toLowerCase();
    const wantFormal = /toplant|iş|ofis|müşteri|şık|yemek|davet|janti|akşam/.test(p);
    const wantSport = /spor|rahat|yürüyüş|kahve|hafta sonu|jogger/.test(p);
    const dow = parseIso(dateIso).getDay();
    const isWeekend = dow === 0 || dow === 6;

    const topUsedSet = new Set(usedTopIds || []);
    const bottomHist = Array.isArray(usedBottomHistory) ? usedBottomHistory : [];
    const sameSet = new Set(sameDayIds || []);
    const exclSet = new Set(excludedSignatures || []);

    const scoreItem = (item) => {
      let s = 0;
      const tags = String(item.AI_Etiketleri || '').toLowerCase();
      const notes = String(item.Notlar || '').toLowerCase();
      const name = String(item['Adı'] || '').toLowerCase();

      // Temperature matching
      if (temp <= 11) {
        if (item.Mevsim === 'Kış') s += 10;
        else if (item.Mevsim === 'Mevsimlik') s += 5;
        else s -= 12;
        if (/kısa kollu|şort/.test(tags + ' ' + notes + ' ' + name)) s -= 15;
      } else if (temp <= 19) {
        if (item.Mevsim === 'Mevsimlik') s += 9;
        else if (item.Mevsim === 'Kış') s += 4;
        else s -= 2;
      } else {
        if (item.Mevsim === 'Yaz') s += 10;
        else if (item.Mevsim === 'Mevsimlik') s += 5;
        else s -= 10;
      }

      if (rainy && /yağmur|su itici|bot|mont/.test(tags + ' ' + notes + ' ' + name)) s += 6;

      // Occasion / Style
      if (wantFormal) {
        if (item.Tarz === 'İş' || item.Tarz === 'Şık') s += 8;
        if (/toplant|ofis|şık/.test(tags)) s += 4;
      } else if (wantSport || isWeekend) {
        if (item.Tarz === 'Spor' || item.Tarz === 'Günlük') s += 6;
      } else {
        if (item.Tarz === 'Günlük' || item.Tarz === 'İş') s += 4;
      }

      // Color keyword in prompt
      Object.keys(COLOR_HEX).forEach((c) => {
        if (p.includes(c.toLowerCase()) && String(item.Renk || '').toLowerCase().includes(c.toLowerCase())) s += 10;
      });

      // Rotation / Anti-repetition
      if (sameSet.has(item.ID)) s -= 60;
      if (item.Kategori === 'Üst Giyim' && topUsedSet.has(item.ID)) s -= 45;
      if (item.Kategori === 'Alt Giyim') {
        const lastIdx = bottomHist.lastIndexOf(item.ID);
        if (lastIdx === bottomHist.length - 1 && bottomHist.length > 0) s -= 40; // never same pants two days in a row
        else if (lastIdx !== -1) s -= 10 * (bottomHist.length - lastIdx <= 2 ? 2 : 1);
      }

      // Prefer less-worn garments slightly for wardrobe balance
      s += Math.max(0, 6 - Number(item.Giyilme_Sayisi || 0) * 0.25);

      return s;
    };

    const sortedByCat = (cat) => clean.filter((i) => i.Kategori === cat).sort((a, b) => scoreItem(b) - scoreItem(a));
    const tops = sortedByCat('Üst Giyim');
    const bottoms = sortedByCat('Alt Giyim');
    const outers = temp <= 18 || wantFormal ? sortedByCat('Dış Giyim') : [];
    const shoes = sortedByCat('Ayakkabı');
    const accs = sortedByCat('Aksesuar');

    const neutralize = (c) => ['siyah', 'beyaz', 'antrasit', 'gri', 'lacivert', 'bej', 'ekru', 'krem'].some((n) => String(c || '').toLowerCase().includes(n));

    let bestCombo = null;
    let bestComboScore = -9999;

    const maxT = Math.min(tops.length, 8);
    const maxB = Math.min(bottoms.length, 6);
    for (let ti = 0; ti < Math.max(1, maxT); ti++) {
      for (let bi = 0; bi < Math.max(1, maxB); bi++) {
        const chosen = [];
        if (tops[ti]) chosen.push(tops[ti]);
        if (bottoms[bi]) chosen.push(bottoms[bi]);
        if (outers[0]) chosen.push(outers[0]);
        if (shoes[0]) chosen.push(shoes[0]);
        if (accs[0]) chosen.push(accs[0]);
        if (!chosen.length) continue;

        const sig = chosen.map((x) => x.ID).sort().join('|');
        if (exclSet.has(sig)) continue;

        let sc = (tops[ti] ? scoreItem(tops[ti]) : 0) + (bottoms[bi] ? scoreItem(bottoms[bi]) : 0);
        // Color harmony bonus
        if (tops[ti] && bottoms[bi]) {
          if (neutralize(tops[ti].Renk) || neutralize(bottoms[bi].Renk)) sc += 5;
          if (String(tops[ti].Renk).toLowerCase() === String(bottoms[bi].Renk).toLowerCase() && !String(tops[ti].Renk).toLowerCase().includes('siyah')) sc -= 4;
        }
        // Small tie-break jitter for variety
        sc += Math.random() * 1.6;

        if (sc > bestComboScore) {
          bestComboScore = sc;
          bestCombo = chosen;
        }
      }
    }

    if (!bestCombo) {
      bestCombo = [tops[0], bottoms[0], outers[0], shoes[0], accs[0]].filter(Boolean);
    }

    return {
      title: wantFormal ? 'Şık İş & Etkinlik Kombini' : (isWeekend ? 'Hafta Sonu Rahat Kombin' : 'Günün Dengeli Kombini'),
      eventName: wantFormal ? 'İş / Toplantı Kombini' : (isWeekend ? 'Hafta Sonu' : 'Günlük Kombin'),
      itemIds: bestCombo.map((x) => x.ID),
      reason: `${temp}°C${rainy ? ' (yağışlı)' : ''} hava ve haftalık rotasyon dikkate alınarak ${bestCombo.length} aktif & temiz parça seçildi.`
    };
  }

  function generateLocalCombo(promptText, dateIso) {
    return pickOutfitForDay({
      dateIso: dateIso || todayIso(),
      occasionText: promptText || '',
      usedTopIds: [],
      usedBottomHistory: [],
      sameDayIds: [],
      excludedSignatures: []
    });
  }

  function scoreShoppingLocal(candidate) {
    const active = state.items.filter((x) => !isArchive(x.Durum));
    const neutrals = ['siyah', 'beyaz', 'antrasit', 'gri', 'lacivert', 'bej', 'ekru'];
    const candColor = String(candidate.Renk || '').toLowerCase();
    const isNeutral = neutrals.some((n) => candColor.includes(n));

    const matched = active.filter((i) => {
      if (i.Kategori === candidate.Kategori) return false;
      const styleOk = i.Tarz === candidate.Tarz || i.Tarz === 'Günlük' || candidate.Tarz === 'Günlük';
      const ic = String(i.Renk || '').toLowerCase();
      return styleOk && (isNeutral || neutrals.some((n) => ic.includes(n)));
    });

    const dupCount = active.filter((i) => i.Kategori === candidate.Kategori && String(i.Renk || '').toLowerCase() === candColor).length;
    const score = Math.max(25, Math.min(97, Math.round(62 + (isNeutral ? 16 : 6) + Math.min(18, matched.length * 3) - dupCount * 12)));
    const combos = Math.max(1, Math.min(matched.length + 1, 8));
    return {
      score,
      verdict: score >= 82 ? 'Kesinlikle Alınabilir' : (score >= 65 ? 'İyi Uyum — Düşünülebilir' : 'Tekrar / Uyum Riski'),
      combos,
      matchedIds: matched.slice(0, 6).map((x) => x.ID),
      summary: `Bu parça dolabındaki ${matched.slice(0, 3).map((x) => x['Adı']).join(', ') || 'mevcut parçalar'} ile yaklaşık ${combos} farklı kombin çıkarır.`,
      advice: dupCount > 0 ? `Aynı kategori ve renkte ${dupCount} benzer parça zaten dolabınızda var.` : `${candidate.Renk || 'Bu renk'}, mevcut dolabınızla zahmetsizce eşleşiyor.`
    };
  }

  /* ---------- 3D Transparent Mannequin Engine (Three.js + Real Fabric Texture) ---------- */
  function buildFabricTexture(imgEl, fallbackHex, category) {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = fallbackHex || '#3a3f4a';
    ctx.fillRect(0, 0, size, size);

    if (imgEl && (imgEl.naturalWidth || imgEl.width) > 0) {
      const iw = imgEl.naturalWidth || imgEl.width;
      const ih = imgEl.naturalHeight || imgEl.height;
      // Crop center 46% fabric core to avoid hangers/walls/backgrounds
      const cropScale = category === 'Alt Giyim' ? 0.36 : 0.44;
      const sw = Math.max(10, Math.floor(iw * cropScale));
      const sh = Math.max(10, Math.floor(ih * cropScale));
      const sx = Math.floor((iw - sw) / 2);
      const sy = Math.floor((ih - sh) / 2);

      // Seamless 2x2 mirrored tile
      const half = size / 2;
      const drawTile = (dx, dy, flipX, flipY) => {
        ctx.save();
        ctx.translate(dx + (flipX ? half : 0), dy + (flipY ? half : 0));
        ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
        ctx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, half, half);
        ctx.restore();
      };
      drawTile(0, 0, false, false);
      drawTile(half, 0, true, false);
      drawTile(0, half, false, true);
      drawTile(half, half, true, true);
    }

    // Subtle woven fabric micro-grain overlay
    ctx.fillStyle = 'rgba(255,255,255,0.028)';
    for (let y = 0; y < size; y += 6) ctx.fillRect(0, y, size, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.035)';
    for (let x = 0; x < size; x += 6) ctx.fillRect(x, 0, 1, size);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(category === 'Üst Giyim' ? 1.4 : 1.15, category === 'Alt Giyim' ? 1.9 : 1.25);
    if (tex.colorSpace !== undefined && THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  }

  function loadImgElement(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  class Mannequin3D {
    constructor(mountEl) {
      this.mount = mountEl;
      this.width = Math.max(260, mountEl.clientWidth || 360);
      this.height = Math.max(340, mountEl.clientHeight || 480);
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(34, this.width / this.height, 0.1, 40);
      this.camera.position.set(0, 0.08, 3.45);
      this.camera.lookAt(0, -0.05, 0);

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(this.width, this.height);
      if (THREE.SRGBColorSpace) this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.32;

      mountEl.innerHTML = '';
      mountEl.appendChild(this.renderer.domElement);

      this.root = new THREE.Group();
      this.root.position.y = -0.84;
      this.scene.add(this.root);

      this.garmentGroup = new THREE.Group();
      this.root.add(this.garmentGroup);

      this.autoSpin = true;
      this.targetRotY = 0;
      this.dragging = false;
      this.lastX = 0;
      this.activeTextures = [];

      this._setupLights();
      this._buildPedestal();
      this._buildTransparentBody();
      this._bindOrbit();
      this._startLoop();
    }

    _setupLights() {
      this.scene.add(new THREE.HemisphereLight(0xf3f6ff, 0x1d2028, 1.1));
      const key = new THREE.DirectionalLight(0xffffff, 1.85);
      key.position.set(2.4, 3.6, 3.2);
      this.scene.add(key);

      const fill = new THREE.DirectionalLight(0xbfc8dc, 0.9);
      fill.position.set(-2.6, 1.8, 1.8);
      this.scene.add(fill);

      const rim = new THREE.DirectionalLight(0xd4af37, 1.15);
      rim.position.set(0, 2.5, -3.2);
      this.scene.add(rim);
    }

    _buildPedestal() {
      const discGeo = new THREE.CylinderGeometry(0.62, 0.68, 0.045, 48);
      const discMat = new THREE.MeshStandardMaterial({
        color: 0x151820,
        metalness: 0.72,
        roughness: 0.28
      });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.y = -0.025;
      this.root.add(disc);

      const ringGeo = new THREE.TorusGeometry(0.61, 0.008, 12, 64);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xd4af37, transparent: true, opacity: 0.7 });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.002;
      this.root.add(ring);
    }

    _buildTransparentBody() {
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xcbd5e8,
        transparent: true,
        opacity: 0.26,
        roughness: 0.16,
        metalness: 0.08,
        reflectivity: 0.9,
        depthWrite: false
      });

      const bodyGroup = new THREE.Group();

      // Head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.112, 28, 28), glassMat);
      head.scale.set(0.88, 1.12, 0.94);
      head.position.set(0, 1.72, 0);
      bodyGroup.add(head);

      // Neck
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.13, 20), glassMat);
      neck.position.set(0, 1.56, 0);
      bodyGroup.add(neck);

      // Sculpted torso profile (Lathe)
      const pts = [
        new THREE.Vector2(0.01, 0.88),
        new THREE.Vector2(0.165, 0.90),
        new THREE.Vector2(0.175, 1.00),
        new THREE.Vector2(0.148, 1.14),
        new THREE.Vector2(0.185, 1.32),
        new THREE.Vector2(0.218, 1.46),
        new THREE.Vector2(0.14, 1.52),
        new THREE.Vector2(0.062, 1.53)
      ];
      const torsoGeo = new THREE.LatheGeometry(pts, 36);
      const torso = new THREE.Mesh(torsoGeo, glassMat);
      torso.scale.set(1.06, 1, 0.68);
      bodyGroup.add(torso);

      // Shoulders + Arms
      [-1, 1].forEach((side) => {
        const sh = new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 18), glassMat);
        sh.position.set(side * 0.245, 1.45, 0);
        bodyGroup.add(sh);

        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.036, 0.56, 18), glassMat);
        arm.position.set(side * 0.285, 1.17, 0.01);
        arm.rotation.z = side * 0.11;
        bodyGroup.add(arm);

        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.052, 0.84, 22), glassMat);
        leg.position.set(side * 0.105, 0.46, 0);
        bodyGroup.add(leg);

        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.22), glassMat);
        foot.position.set(side * 0.105, 0.03, 0.055);
        bodyGroup.add(foot);
      });

      this.root.add(bodyGroup);
    }

    _clearGarments() {
      while (this.garmentGroup.children.length) {
        const obj = this.garmentGroup.children.pop();
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      }
      this.activeTextures.forEach((t) => t.dispose());
      this.activeTextures = [];
    }

    async setOutfit(items, corsSafeImgMap) {
      this._clearGarments();
      const top = items.find((p) => p.Kategori === 'Üst Giyim');
      const outer = items.find((p) => p.Kategori === 'Dış Giyim');
      const bottom = items.find((p) => p.Kategori === 'Alt Giyim');
      const shoe = items.find((p) => p.Kategori === 'Ayakkabı');
      const acc = items.find((p) => p.Kategori === 'Aksesuar');

      const makeMat = async (item, roughnessVal) => {
        const hex = colorToHex(item.Renk);
        const src = (corsSafeImgMap && corsSafeImgMap[item.ID]) || itemImage(item);
        const img = await loadImgElement(src);
        const tex = buildFabricTexture(img, hex, item.Kategori);
        this.activeTextures.push(tex);
        return new THREE.MeshStandardMaterial({
          map: tex,
          roughness: roughnessVal || 0.78,
          metalness: 0.06,
          side: THREE.DoubleSide
        });
      };

      // TOP GARMENT (Shirt / Sweater / T-shirt / Sweatshirt)
      if (top) {
        const mat = await makeMat(top, 0.8);
        const isShortSleeve = /tişört|kısa kol/i.test((top.Alt_Kategori || '') + ' ' + (top.AI_Etiketleri || '') + ' ' + (top.Notlar || ''));
        const isShirt = (top.Alt_Kategori || '').includes('Gömlek');

        const pts = [
          new THREE.Vector2(0.18, 0.88),
          new THREE.Vector2(0.175, 1.00),
          new THREE.Vector2(0.165, 1.16),
          new THREE.Vector2(0.205, 1.34),
          new THREE.Vector2(0.236, 1.47),
          new THREE.Vector2(0.115, 1.52)
        ];
        const tGeo = new THREE.LatheGeometry(pts, 40);
        const tMesh = new THREE.Mesh(tGeo, mat);
        tMesh.scale.set(1.07, 1, 0.71);
        this.garmentGroup.add(tMesh);

        // Collar ring for shirts / sweaters
        const collarGeo = new THREE.CylinderGeometry(isShirt ? 0.088 : 0.082, isShirt ? 0.105 : 0.095, isShirt ? 0.065 : 0.04, 28, 1, true);
        const collar = new THREE.Mesh(collarGeo, mat);
        collar.position.set(0, 1.52, 0);
        this.garmentGroup.add(collar);

        // Placket accent for shirts
        if (isShirt) {
          const placket = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.58, 0.015), mat);
          placket.position.set(0, 1.20, 0.145);
          this.garmentGroup.add(placket);
        }

        // Sleeves positioned cleanly outside shoulders
        [-1, 1].forEach((side) => {
          const sLen = isShortSleeve ? 0.24 : 0.50;
          const sY = isShortSleeve ? 1.34 : 1.21;
          const sGeo = new THREE.CylinderGeometry(0.068, isShortSleeve ? 0.058 : 0.046, sLen, 22);
          const sleeve = new THREE.Mesh(sGeo, mat);
          sleeve.position.set(side * (isShortSleeve ? 0.28 : 0.295), sY, 0.005);
          sleeve.rotation.z = side * 0.16;
          this.garmentGroup.add(sleeve);
        });
      }

      // OUTERWEAR (Open-front Jacket / Coat shell so shirt remains visible!)
      if (outer) {
        const mat = await makeMat(outer, 0.76);
        const pts = [
          new THREE.Vector2(0.198, 0.80),
          new THREE.Vector2(0.20, 1.02),
          new THREE.Vector2(0.192, 1.18),
          new THREE.Vector2(0.228, 1.35),
          new THREE.Vector2(0.256, 1.48),
          new THREE.Vector2(0.13, 1.53)
        ];
        // Open front arc (leave front chest visible)
        const oGeo = new THREE.LatheGeometry(pts, 40, 0.42, Math.PI * 2 - 0.84);
        const oMesh = new THREE.Mesh(oGeo, mat);
        oMesh.scale.set(1.09, 1, 0.74);
        this.garmentGroup.add(oMesh);

        [-1, 1].forEach((side) => {
          const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.056, 0.54, 22), mat);
          sleeve.position.set(side * 0.30, 1.20, 0.005);
          sleeve.rotation.z = side * 0.13;
          this.garmentGroup.add(sleeve);
        });
      }

      // BOTTOM GARMENT (Trousers / Jogger / Jeans / Shorts)
      if (bottom) {
        const mat = await makeMat(bottom, 0.84);
        const isShorts = (bottom.Alt_Kategori || '').includes('Şort');
        const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.205, 0.18, 32), mat);
        waist.scale.set(1.06, 1, 0.74);
        waist.position.set(0, 0.86, 0);
        this.garmentGroup.add(waist);

        const legLen = isShorts ? 0.36 : 0.74;
        const legY = isShorts ? 0.64 : 0.45;
        const ankleR = (bottom.Alt_Kategori || '').includes('Jogger') ? 0.056 : 0.068;
        [-1, 1].forEach((side) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.104, isShorts ? 0.088 : ankleR, legLen, 26), mat);
          leg.position.set(side * 0.112, legY, 0);
          this.garmentGroup.add(leg);
        });
      }

      // SHOES
      if (shoe) {
        const mat = await makeMat(shoe, 0.55);
        const isBoot = (shoe.Alt_Kategori || '').includes('Bot');
        [-1, 1].forEach((side) => {
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.102, isBoot ? 0.12 : 0.072, 0.24), mat);
          base.position.set(side * 0.105, isBoot ? 0.065 : 0.038, 0.055);
          this.garmentGroup.add(base);
        });
      }

      // ACCESSORY (Watch / Belt subtle accent)
      if (acc) {
        const accMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 });
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.009, 10, 24), accMat);
        band.rotation.x = Math.PI / 2;
        band.position.set(-0.31, 0.96, 0.01);
        this.garmentGroup.add(band);
      }
    }

    setCameraPreset(mode) {
      if (mode === 'spin') {
        this.autoSpin = true;
        return;
      }
      this.autoSpin = false;
      if (mode === 'front') this.targetRotY = 0;
      else if (mode === 'side') this.targetRotY = Math.PI / 2;
      else if (mode === 'back') this.targetRotY = Math.PI;
    }

    _bindOrbit() {
      const dom = this.renderer.domElement;
      const start = (x) => { this.dragging = true; this.autoSpin = false; this.lastX = x; };
      const move = (x) => {
        if (!this.dragging) return;
        const dx = x - this.lastX;
        this.lastX = x;
        this.root.rotation.y += dx * 0.012;
        this.targetRotY = this.root.rotation.y;
      };
      const end = () => { this.dragging = false; };

      dom.addEventListener('pointerdown', (e) => start(e.clientX));
      window.addEventListener('pointermove', (e) => move(e.clientX));
      window.addEventListener('pointerup', end);
      dom.addEventListener('touchstart', (e) => { if (e.touches[0]) start(e.touches[0].clientX); }, { passive: true });
      dom.addEventListener('touchmove', (e) => { if (e.touches[0]) move(e.touches[0].clientX); }, { passive: true });
      dom.addEventListener('touchend', end);
    }

    _startLoop() {
      const tick = () => {
        if (!this.mount.isConnected) {
          this.raf = requestAnimationFrame(tick);
          return;
        }
        const w = this.mount.clientWidth;
        const h = this.mount.clientHeight;
        if (w > 10 && h > 10 && (w !== this.width || h !== this.height)) {
          this.width = w;
          this.height = h;
          this.camera.aspect = w / h;
          this.camera.updateProjectionMatrix();
          this.renderer.setSize(w, h);
        }
        if (this.autoSpin && !this.dragging) {
          this.root.rotation.y += 0.007;
          this.targetRotY = this.root.rotation.y;
        } else if (!this.dragging) {
          this.root.rotation.y += (this.targetRotY - this.root.rotation.y) * 0.1;
        }
        this.renderer.render(this.scene, this.camera);
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }

    snapshotPng() {
      this.renderer.render(this.scene, this.camera);
      return this.renderer.domElement.toDataURL('image/png');
    }
  }

  function smartAutoSelectMannequinIds() {
    const actives = state.items.filter((i) => !isArchive(i.Durum));
    const picks = [];
    ['Üst Giyim', 'Alt Giyim', 'Dış Giyim', 'Ayakkabı', 'Aksesuar'].forEach((cat) => {
      const cleanOne = actives.find((i) => i.Kategori === cat && i.Durum === 'Aktif') || actives.find((i) => i.Kategori === cat);
      if (cleanOne) picks.push(cleanOne.ID);
    });
    return picks;
  }

  async function render2dFallbackCanvas(canvas, items, corsSafeImgMap, titleText) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#0d0f14';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#d4af37';
    ctx.font = '600 22px sans-serif';
    ctx.fillText('KILIK ATELIER • 3D YEDEK PANOSU', 54, 72);
    ctx.fillStyle = '#f5f6f8';
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText((titleText || 'Kombin').slice(0, 30), 54, 118);

    for (let i = 0; i < Math.min(items.length, 4); i++) {
      const p = items[i];
      const y = 160 + i * 240;
      const src = (corsSafeImgMap && corsSafeImgMap[p.ID]) || itemImage(p);
      const img = await loadImgElement(src);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath(); ctx.roundRect(54, y, W - 108, 210, 18); ctx.fill();
      if (img) ctx.drawImage(img, 76, y + 20, 140, 170);
      ctx.fillStyle = '#f5f6f8';
      ctx.font = '600 26px sans-serif';
      ctx.fillText(p['Adı'], 240, y + 84);
      ctx.fillStyle = '#8b92a1';
      ctx.font = '500 20px sans-serif';
      ctx.fillText(`${p.Kategori} • ${p.Renk}`, 240, y + 124);
    }
    return canvas.toDataURL('image/png');
  }

  async function renderMannequinStage(targetKey, itemIds, titleText) {
    const isModal = targetKey === 'modal';
    const mount = $(isModal ? 'modal-mq-3d-mount' : 'ai-mq-3d-mount');
    const canvas2d = $(isModal ? 'modal-mannequin-canvas' : 'ai-mannequin-canvas');
    const aiImg = $(isModal ? 'modal-mannequin-img' : 'ai-mannequin-generated-img');
    const loading = $(isModal ? 'modal-mq-loading' : 'mq-loading');
    const hud = $(isModal ? 'modal-mq-hud' : 'ai-mq-hud');

    if (!mount) return;
    aiImg.classList.add('hidden');
    loading.classList.remove('hidden');

    const pcs = (itemIds || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    const imgMap = await resolveCorsSafeImages(pcs);

    try {
      if (window.THREE && window.THREE.WebGLRenderer) {
        canvas2d.classList.add('hidden');
        mount.classList.remove('hidden');
        if (hud) hud.classList.remove('hidden');
        if (!mqInstances[targetKey]) {
          mqInstances[targetKey] = new Mannequin3D(mount);
        }
        await mqInstances[targetKey].setOutfit(pcs, imgMap);
      } else {
        throw new Error('Three.js yüklenemedi');
      }
    } catch (err) {
      mount.classList.add('hidden');
      if (hud) hud.classList.add('hidden');
      canvas2d.classList.remove('hidden');
      await render2dFallbackCanvas(canvas2d, pcs, imgMap, titleText);
    } finally {
      loading.classList.add('hidden');
    }
  }

  /* ---------- Views & Rendering ---------- */
  const VIEW_TITLES = {
    dashboard: 'Gardırop Özeti',
    wardrobe: 'Dolabım',
    calendar: 'Haftalık Takvim',
    ai: 'Stil AI & 3D',
    settings: 'Ayarlar'
  };

  function switchView(viewName) {
    state.activeView = viewName;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    const target = $('view-' + viewName);
    if (target) target.classList.add('active');
    document.querySelectorAll('.nav-btn, .bnav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === viewName));
    if ($('topbar-subtitle')) $('topbar-subtitle').textContent = VIEW_TITLES[viewName] || 'Kılık';
    const fab = $('fab-add-item');
    if (fab) fab.classList.toggle('hidden', viewName !== 'wardrobe');

    if (viewName === 'dashboard') renderDashboard();
    if (viewName === 'wardrobe') renderWardrobe();
    if (viewName === 'calendar') renderCalendar();
    if (viewName === 'ai') renderAiView();
    if (viewName === 'settings') renderSettings();
  }

  function renderAll() {
    renderWeatherUI();
    renderDashboard();
    renderWardrobe();
    renderCalendar();
    renderAiView();
    renderSettings();
    updateSyncBadges(state.isGasConnected, undefined, state.isSyncing);
    updateGeminiKeyHint();
  }

  function renderDashboard() {
    const activeAll = state.items.filter((i) => !isArchive(i.Durum));
    const cleanCount = state.items.filter((i) => i.Durum === 'Aktif').length;
    const dirtyCount = state.items.filter((i) => i.Durum === 'Kirlide').length;
    const archiveCount = state.items.filter((i) => isArchive(i.Durum)).length;

    const monIso = getMondayIso(0);
    const sunIso = addDays(monIso, 6);
    const weekPlannedCount = state.plans.filter((p) => p.Tarih >= monIso && p.Tarih <= sunIso).length;

    const today = todayIso();
    const todayD = parseIso(today);
    if ($('dash-today-date')) $('dash-today-date').textContent = `${todayD.getDate()} ${TR_MONTHS[todayD.getMonth()]} ${TR_DAYS[todayD.getDay()]}`;

    const todayPlans = state.plans.filter((p) => p.Tarih === today);
    const todayBox = $('dash-today-outfit');
    if (todayBox) {
      if (!todayPlans.length) {
        todayBox.innerHTML = `<p class="muted-small mb-12">Bugün için henüz kombin planlanmadı.</p>
          <div class="btn-group">
            <button class="btn btn-sm btn-primary" type="button" id="dash-quick-fill">✨ Haftayı Doldur</button>
            <button class="btn btn-sm btn-silver" type="button" id="dash-quick-plan">+ Bugüne Seç</button>
          </div>`;
        if ($('dash-quick-fill')) $('dash-quick-fill').onclick = () => { switchView('calendar'); fillEntireWeek(); };
        if ($('dash-quick-plan')) $('dash-quick-plan').onclick = () => openPlanModal({ date: today, slot: 'Ana Kombin' });
      } else {
        const plan = todayPlans[0];
        const pcs = (plan.Kiyafet_ID_Listesi || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
        todayBox.innerHTML = `
          <div class="muted-small mb-12">${escapeHtml(plan.Etkinlik_Adi || plan.Zaman_Dilimi)} ${plan.Giyildi_Mi ? '<span class="badge badge-ok">Giyildi ✓</span>' : ''}</div>
          <div class="today-thumbs">
            ${pcs.map((p) => `<div class="today-thumb"><img src="${itemImage(p)}" alt="${escapeHtml(p['Adı'])}"><span>${escapeHtml(p['Adı'])}</span></div>`).join('')}
          </div>
          <div class="btn-group mt-16">
            <button class="btn btn-sm btn-silver" type="button" id="dash-today-mq">3D Manken Gör</button>
            ${!plan.Giyildi_Mi ? `<button class="btn btn-sm btn-primary" type="button" id="dash-today-worn">Giyildi ✓</button>` : ''}
          </div>`;
        if ($('dash-today-mq')) $('dash-today-mq').onclick = () => openMannequinModal(plan.Plan_ID, pcs.map((x) => x.ID), plan.Etkinlik_Adi || 'Bugünün Kılığı');
        if ($('dash-today-worn')) $('dash-today-worn').onclick = () => openWornModal(plan.Plan_ID);
      }
    }

    const kpiBox = $('dash-kpis');
    if (kpiBox) {
      kpiBox.innerHTML = `
        <div class="kpi-card"><div class="kpi-label">Aktif Parça</div><div class="kpi-value">${state.isSyncing ? '…' : activeAll.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">Temiz &amp; Hazır</div><div class="kpi-value" style="color:var(--ok)">${state.isSyncing ? '…' : cleanCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">Bu Hafta Planlı</div><div class="kpi-value" style="color:var(--gold)">${state.isSyncing ? '…' : weekPlannedCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">Kirlide / Arşiv</div><div class="kpi-value" style="color:var(--muted)">${state.isSyncing ? '…' : `${dirtyCount} / ${archiveCount}`}</div></div>
      `;
    }

    const catBox = $('dash-category-bars');
    if (catBox) {
      const total = Math.max(1, activeAll.length);
      if ($('dash-active-ratio')) $('dash-active-ratio').textContent = `${activeAll.length} aktif parça`;
      catBox.innerHTML = Object.keys(CATEGORIES).map((cat) => {
        const count = activeAll.filter((i) => i.Kategori === cat).length;
        const pct = Math.round((count / total) * 100);
        return `
          <div class="cat-bar-row">
            <div class="cat-bar-top"><span>${escapeHtml(cat)}</span><strong>${count} (${pct}%)</strong></div>
            <div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct}%"></div></div>
          </div>`;
      }).join('');
    }

    const topBox = $('dash-top-worn');
    if (topBox) {
      const top5 = [...activeAll].sort((a, b) => Number(b.Giyilme_Sayisi || 0) - Number(a.Giyilme_Sayisi || 0)).slice(0, 5);
      topBox.innerHTML = top5.length
        ? top5.map((item) => `
          <div class="mini-item" data-detail-id="${escapeHtml(item.ID)}">
            <img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}">
            <div class="mini-item-info">
              <div class="mini-item-name">${escapeHtml(item['Adı'])}</div>
              <div class="mini-item-meta">${escapeHtml(item.Alt_Kategori || item.Kategori)} · ${escapeHtml(item.Renk)}</div>
            </div>
            <span class="badge badge-gold">${Number(item.Giyilme_Sayisi || 0)}×</span>
          </div>`).join('')
        : '<p class="muted-small">Henüz veri yok.</p>';
      topBox.querySelectorAll('[data-detail-id]').forEach((el) => { el.onclick = () => openDetailModal(el.dataset.detailId); });
    }

    const unworn = activeAll.filter((item) => Number(item.Giyilme_Sayisi || 0) === 0);
    if ($('dash-unworn-count')) $('dash-unworn-count').textContent = `${unworn.length} parça`;
    const unwornBox = $('dash-unworn-list');
    if (unwornBox) {
      unwornBox.innerHTML = unworn.length
        ? unworn.slice(0, 8).map((item) => `
          <div class="unworn-item">
            <img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}">
            <div class="mini-item-info">
              <div class="mini-item-name">${escapeHtml(item['Adı'])}</div>
              <div class="mini-item-meta">${escapeHtml(item.Mevsim)} · ${escapeHtml(item.Tarz)} · Henüz giyilmedi</div>
            </div>
            <button class="btn btn-sm btn-ghost" data-archive-id="${escapeHtml(item.ID)}" type="button">Arşivle</button>
          </div>`).join('')
        : '<p class="muted-small">Harika! Tüm aktif parçalarınızı kullanıyorsunuz.</p>';
      unwornBox.querySelectorAll('[data-archive-id]').forEach((btn) => { btn.onclick = () => changeItemStatus(btn.dataset.archiveId, 'Eskiler'); });
    }
  }

  function renderWardrobe() {
    const chipsBox = $('wardrobe-cat-chips');
    if (chipsBox && !chipsBox.children.length) {
      const cats = ['Tümü', ...Object.keys(CATEGORIES)];
      chipsBox.innerHTML = cats.map((c) => `<button class="chip-btn ${c === 'Tümü' ? 'active' : ''}" data-cat="${escapeHtml(c)}" type="button">${escapeHtml(c)}</button>`).join('');
      chipsBox.querySelectorAll('.chip-btn').forEach((btn) => {
        btn.onclick = () => {
          state.wardrobeFilter.category = btn.dataset.cat;
          chipsBox.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('active', b === btn));
          renderWardrobe();
        };
      });
    }

    const f = state.wardrobeFilter;
    const q = f.search.trim().toLowerCase();
    const list = state.items.filter((item) => {
      if (f.status === 'aktif_hepsi' && isArchive(item.Durum)) return false;
      if (f.status !== 'aktif_hepsi' && item.Durum !== f.status) return false;
      if (f.category !== 'Tümü' && item.Kategori !== f.category) return false;
      if (f.season && item.Mevsim !== f.season) return false;
      if (f.style && item.Tarz !== f.style) return false;
      if (q) {
        const hay = [item['Adı'], item.Kategori, item.Alt_Kategori, item.Renk, item.Notlar, item.AI_Etiketleri].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if ($('wardrobe-result-count')) $('wardrobe-result-count').textContent = `${list.length} parça listeleniyor`;
    const grid = $('wardrobe-grid');
    if (!grid) return;
    if (!list.length) {
      grid.innerHTML = `<div class="empty-state"><strong>Bu filtreye uygun parça bulunamadı</strong>Yeni bir kıyafet ekleyebilir veya filtreleri temizleyebilirsiniz.</div>`;
      return;
    }

    grid.innerHTML = list.map((item) => {
      const stClass = item.Durum === 'Kirlide' ? 'dirty' : (isArchive(item.Durum) ? 'archive' : '');
      const stLabel = item.Durum === 'Aktif' ? 'Temiz' : item.Durum;
      return `
        <article class="item-card" data-item-id="${escapeHtml(item.ID)}">
          <div class="item-img-wrap">
            <img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}" loading="lazy">
            <span class="item-status-pill ${stClass}">${escapeHtml(stLabel)}</span>
            <span class="item-wear-pill">${Number(item.Giyilme_Sayisi || 0)}×</span>
          </div>
          <div class="item-body">
            <div class="item-name">${escapeHtml(item['Adı'])}</div>
            <div class="item-sub">${escapeHtml(item.Alt_Kategori || item.Kategori)} · ${escapeHtml(item.Mevsim)}</div>
            <div class="item-tags-row">
              <span class="color-dot" style="background:${colorToHex(item.Renk)}"></span>
              <span>${escapeHtml(item.Renk || '—')}</span>
              <span>·</span>
              <span>${escapeHtml(item.Tarz)}</span>
            </div>
          </div>
        </article>`;
    }).join('');
    grid.querySelectorAll('[data-item-id]').forEach((card) => { card.onclick = () => openDetailModal(card.dataset.itemId); });
  }

  /* ---------- Weekly Calendar + Single-Day Swap + Full-Week Auto Fill ---------- */
  function renderCalendar() {
    const monIso = getMondayIso(state.weekOffset);
    const sunIso = addDays(monIso, 6);
    const monD = parseIso(monIso);
    const sunD = parseIso(sunIso);
    if ($('cal-week-label')) {
      $('cal-week-label').textContent = `${monD.getDate()} ${TR_MONTHS[monD.getMonth()]} — ${sunD.getDate()} ${TR_MONTHS[sunD.getMonth()]} ${sunD.getFullYear()}`;
    }

    const wrap = $('calendar-days');
    if (!wrap) return;
    const today = todayIso();

    let html = '';
    for (let i = 0; i < 7; i++) {
      const iso = addDays(monIso, i);
      const d = parseIso(iso);
      const isToday = iso === today;
      const w = state.weather && state.weather.daily && state.weather.daily[iso];
      const wMeta = w ? (WMO_MAP[w.code] || { icon: '☁', text: 'Bulutlu' }) : null;
      const dayPlans = state.plans.filter((p) => p.Tarih === iso);
      const mainPlan = dayPlans.find((p) => p.Zaman_Dilimi === 'Ana Kombin');
      const extraPlans = dayPlans.filter((p) => p.Zaman_Dilimi !== 'Ana Kombin');

      const renderSlot = (plan, isExtra) => {
        const pcs = (plan.Kiyafet_ID_Listesi || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
        return `
          <div class="plan-slot ${isExtra ? 'extra' : ''} ${plan.Giyildi_Mi ? 'worn' : ''}">
            <div class="plan-slot-head">
              <span class="plan-slot-title">${isExtra ? '★ ' : ''}${escapeHtml(plan.Etkinlik_Adi || plan.Zaman_Dilimi)}</span>
              ${plan.Giyildi_Mi ? '<span class="badge badge-ok">Giyildi ✓</span>' : `<span class="badge">${isExtra ? 'Ek Etkinlik' : 'Ana Kombin'}</span>`}
            </div>
            <div class="plan-slot-thumbs">
              ${pcs.length ? pcs.map((p) => `<img src="${itemImage(p)}" title="${escapeHtml(p['Adı'])}" alt="${escapeHtml(p['Adı'])}">`).join('') : '<span class="muted-small">Parça seçilmemiş</span>'}
            </div>
            <div class="plan-slot-actions">
              ${!plan.Giyildi_Mi
                ? `<button class="btn btn-sm btn-primary" data-act="worn" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Giyildi ✓</button>
                   <button class="btn btn-sm btn-silver" data-act="swap" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Değiştir ↻</button>`
                : `<button class="btn btn-sm btn-ghost" data-act="unworn" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Geri Al</button>`}
              <button class="btn btn-sm btn-silver" data-act="mq" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">3D Gör</button>
              <button class="btn btn-sm btn-ghost" data-act="edit" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Düzenle</button>
              <button class="btn btn-sm btn-danger-ghost" data-act="del" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Sil</button>
            </div>
          </div>`;
      };

      html += `
        <article class="day-card ${isToday ? 'today' : ''}">
          <div class="day-head">
            <div>
              <div class="day-name">${TR_DAYS[d.getDay()]} ${isToday ? '<span class="badge badge-gold">Bugün</span>' : ''}</div>
              <div class="day-date-str">${d.getDate()} ${TR_MONTHS[d.getMonth()]} ${d.getFullYear()}</div>
            </div>
            ${w ? `<div class="day-weather" title="${escapeHtml(wMeta.text)}"><span>${wMeta.icon}</span><span>${w.max}° / ${w.min}°</span></div>` : '<span class="muted-small">—</span>'}
          </div>
          ${mainPlan ? renderSlot(mainPlan, false) : `<button class="empty-slot-btn" data-add-plan="${iso}" data-slot="Ana Kombin" type="button">+ Ana Kombin Seç</button>`}
          ${extraPlans.map((ep) => renderSlot(ep, true)).join('')}
          <button class="btn btn-sm btn-ghost" data-add-plan="${iso}" data-slot="Ek Etkinlik-Toplantı" type="button">+ Ek Kombin Ekle (Toplantı / Etkinlik)</button>
        </article>`;
    }

    wrap.innerHTML = html;
    wrap.querySelectorAll('[data-add-plan]').forEach((btn) => { btn.onclick = () => openPlanModal({ date: btn.dataset.addPlan, slot: btn.dataset.slot }); });
    wrap.querySelectorAll('[data-act]').forEach((btn) => {
      const planId = btn.dataset.plan;
      const act = btn.dataset.act;
      btn.onclick = () => {
        if (act === 'worn') openWornModal(planId);
        if (act === 'unworn') unmarkPlanWorn(planId);
        if (act === 'swap') swapSinglePlan(planId);
        if (act === 'edit') openPlanModal({ planId });
        if (act === 'del') deletePlan(planId);
        if (act === 'mq') {
          const plan = state.plans.find((p) => p.Plan_ID === planId);
          if (plan) openMannequinModal(plan.Plan_ID, plan.Kiyafet_ID_Listesi || [], plan.Etkinlik_Adi || `${plan.Tarih} Kombini`);
        }
      };
    });
  }

  async function fillEntireWeek() {
    const clean = state.items.filter((x) => x.Durum === 'Aktif');
    if (!clean.length) {
      toast('Dolabınızda aktif ve temiz kıyafet yok.', 'err');
      return;
    }

    const monIso = getMondayIso(state.weekOffset);
    const weekDates = Array.from({ length: 7 }, (_, i) => addDays(monIso, i));
    const existingMain = state.plans.filter((p) => weekDates.includes(p.Tarih) && p.Zaman_Dilimi === 'Ana Kombin');
    const unwornExisting = existingMain.filter((p) => !p.Giyildi_Mi);

    let overwriteUnworn = false;
    if (existingMain.length > 0 && unwornExisting.length > 0) {
      if (existingMain.length >= 7) {
        if (!confirm('Bu hafta zaten tamamen dolu. "Giyildi" işaretlenmemiş günlerin kombinleri yeniden oluşturulsun mu?')) return;
        overwriteUnworn = true;
      } else {
        overwriteUnworn = confirm('Bazı günler zaten planlı.\n\n• Tamam: Giyilmemiş tüm günleri yeniden doldur\n• İptal: Sadece boş günleri doldur');
      }
    }

    const usedTopIds = [];
    const usedBottomHistory = [];
    const batchPlans = [];

    // Seed rotation history with kept plans
    weekDates.forEach((iso) => {
      const keep = state.plans.find((p) => p.Tarih === iso && p.Zaman_Dilimi === 'Ana Kombin');
      if (keep && (keep.Giyildi_Mi || !overwriteUnworn)) {
        (keep.Kiyafet_ID_Listesi || []).forEach((id) => {
          const it = state.items.find((x) => x.ID === id);
          if (it && it.Kategori === 'Üst Giyim') usedTopIds.push(id);
          if (it && it.Kategori === 'Alt Giyim') usedBottomHistory.push(id);
        });
      }
    });

    weekDates.forEach((iso) => {
      const existing = state.plans.find((p) => p.Tarih === iso && p.Zaman_Dilimi === 'Ana Kombin');
      if (existing && (existing.Giyildi_Mi || !overwriteUnworn)) return;

      const extrasToday = state.plans.filter((p) => p.Tarih === iso && p.Zaman_Dilimi !== 'Ana Kombin');
      const sameDayIds = extrasToday.flatMap((p) => p.Kiyafet_ID_Listesi || []);

      const suggestion = pickOutfitForDay({
        dateIso: iso,
        occasionText: '',
        usedTopIds,
        usedBottomHistory,
        sameDayIds,
        excludedSignatures: []
      });

      const w = state.weather && state.weather.daily && state.weather.daily[iso];
      const plan = {
        Plan_ID: existing ? existing.Plan_ID : generateId('PLN'),
        Tarih: iso,
        Gun_Adi: TR_DAYS[parseIso(iso).getDay()],
        Zaman_Dilimi: 'Ana Kombin',
        Etkinlik_Adi: suggestion.eventName || 'Günlük Kombin',
        Kiyafet_ID_Listesi: suggestion.itemIds,
        AI_Manken_Gorsel_URL: '',
        Hava_Durumu_Notu: w ? `${w.max}°/${w.min}°` : '',
        Giyildi_Mi: false
      };

      if (existing) {
        const idx = state.plans.findIndex((p) => p.Plan_ID === existing.Plan_ID);
        state.plans[idx] = plan;
      } else {
        state.plans.push(plan);
      }
      batchPlans.push(plan);

      suggestion.itemIds.forEach((id) => {
        const it = state.items.find((x) => x.ID === id);
        if (it && it.Kategori === 'Üst Giyim') usedTopIds.push(id);
        if (it && it.Kategori === 'Alt Giyim') usedBottomHistory.push(id);
      });
    });

    if (!batchPlans.length) {
      toast('Doldurulacak boş gün kalmadı.', 'ok');
      return;
    }

    saveLocal();
    renderCalendar();
    renderDashboard();
    toast(`${batchPlans.length} günün kombini hava durumu & rotasyonla dolduruldu!`, 'ok');

    if (state.settings.gasUrl) {
      queueDriveTask(async () => {
        try {
          await gasPost({ action: 'savePlansBatch', plans: batchPlans });
        } catch (err) {
          toast('Yerelde kaydedildi, Drive senkronizasyonu bekleyebilir.', 'err');
        }
      });
    }
  }

  async function swapSinglePlan(planId) {
    const planIdx = state.plans.findIndex((p) => p.Plan_ID === planId);
    if (planIdx === -1) return;
    const plan = state.plans[planIdx];
    if (plan.Giyildi_Mi) {
      toast('Giyildi olarak işaretlenen kombin değiştirilemez; önce "Geri Al" yapın.', 'err');
      return;
    }

    const oldSig = [...(plan.Kiyafet_ID_Listesi || [])].sort().join('|');
    if (!state.rejectedCombosByPlan[planId]) state.rejectedCombosByPlan[planId] = [];
    if (oldSig && !state.rejectedCombosByPlan[planId].includes(oldSig)) {
      state.rejectedCombosByPlan[planId].push(oldSig);
    }

    // Collect tops used on the OTHER days of this week & bottoms on adjacent days
    const targetDate = plan.Tarih;
    const monIso = getMondayIso(state.weekOffset);
    const weekDates = Array.from({ length: 7 }, (_, i) => addDays(monIso, i));
    const prevDate = addDays(targetDate, -1);
    const nextDate = addDays(targetDate, 1);

    const usedTopIds = [];
    const usedBottomHistory = [];
    const sameDayIds = [];

    state.plans.forEach((other) => {
      if (other.Plan_ID === planId) return;
      if (other.Tarih === targetDate) {
        sameDayIds.push(...(other.Kiyafet_ID_Listesi || []));
      } else if (weekDates.includes(other.Tarih)) {
        (other.Kiyafet_ID_Listesi || []).forEach((id) => {
          const it = state.items.find((x) => x.ID === id);
          if (it && it.Kategori === 'Üst Giyim') usedTopIds.push(id);
          if (it && it.Kategori === 'Alt Giyim' && (other.Tarih === prevDate || other.Tarih === nextDate)) {
            usedBottomHistory.push(id);
          }
        });
      }
    });

    const nextPick = pickOutfitForDay({
      dateIso: targetDate,
      occasionText: plan.Etkinlik_Adi || '',
      usedTopIds,
      usedBottomHistory,
      sameDayIds,
      excludedSignatures: state.rejectedCombosByPlan[planId]
    });

    // If all combos exhausted, reset history for this single plan and pick fresh
    if (!nextPick.itemIds.length) {
      state.rejectedCombosByPlan[planId] = [oldSig];
      return swapSinglePlan(planId);
    }

    const updatedPlan = {
      ...plan,
      Kiyafet_ID_Listesi: nextPick.itemIds,
      AI_Manken_Gorsel_URL: ''
    };
    state.plans[planIdx] = updatedPlan;
    saveLocal();
    renderCalendar();
    renderDashboard();
    toast(`${plan.Gun_Adi} kombini diğer günlere dokunulmadan yenilendi.`, 'ok');

    if (state.settings.gasUrl) {
      queueDriveTask(async () => {
        try { await gasPost({ action: 'savePlan', plan: updatedPlan }); } catch (ignore) {}
      });
    }
  }

  /* ---------- Render: AI View ---------- */
  function renderAiView() {
    const ind = $('ai-mode-indicator');
    const key = getGeminiKey();
    if (ind) {
      if (isLikelyValidGeminiKey(key)) {
        ind.innerHTML = `● Gemini API aktif (<strong>${escapeHtml(state.settings.geminiModel)}</strong>) · 3D Manken: ${escapeHtml(state.settings.Boy || 183)} cm`;
      } else if (key) {
        ind.innerHTML = `⚠ API anahtarı <code>AIzaSy...</code> formatında değil — Ayarlar'dan güncelleyin.`;
      } else {
        ind.innerHTML = '○ Gemini anahtarı yok — Akıllı yerel motor &amp; 3D Saydam Manken aktif.';
      }
    }
    if ($('mq-height-badge')) $('mq-height-badge').textContent = `${state.settings.Boy || 183} cm`;
    if ($('ai-combo-date') && !$('ai-combo-date').value) $('ai-combo-date').value = addDays(todayIso(), 1);

    const shopCat = $('shop-cat');
    if (shopCat && !shopCat.children.length) {
      shopCat.innerHTML = Object.keys(CATEGORIES).map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    }

    const mqPicker = $('mq-piece-picker');
    if (mqPicker) {
      const actives = state.items.filter((i) => !isArchive(i.Durum));
      if (!state.selectedMqItemIds.size && actives.length) {
        smartAutoSelectMannequinIds().forEach((id) => state.selectedMqItemIds.add(id));
      }
      mqPicker.innerHTML = actives.map((item) => `
        <div class="mq-pick-card ${state.selectedMqItemIds.has(item.ID) ? 'selected' : ''}" data-mq-id="${escapeHtml(item.ID)}">
          <img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}" loading="lazy">
          <span>${escapeHtml(item['Adı'])}</span>
        </div>`).join('');
      mqPicker.querySelectorAll('[data-mq-id]').forEach((card) => {
        card.onclick = () => {
          const id = card.dataset.mqId;
          const item = state.items.find((x) => x.ID === id);
          if (state.selectedMqItemIds.has(id)) {
            state.selectedMqItemIds.delete(id);
          } else {
            // Keep max 1 piece per category so 3D outfit stays clean
            if (item) {
              for (const sid of [...state.selectedMqItemIds]) {
                const sit = state.items.find((x) => x.ID === sid);
                if (sit && sit.Kategori === item.Kategori) state.selectedMqItemIds.delete(sid);
              }
            }
            state.selectedMqItemIds.add(id);
          }
          renderAiView();
        };
      });
    }

    if ($('ai-panel-mannequin')?.classList.contains('active')) {
      renderMannequinStage('ai', [...state.selectedMqItemIds], 'Kılık 3D Kombini');
    }
  }

  function renderSettings() {
    if ($('set-gas-url')) $('set-gas-url').value = state.settings.gasUrl || '';
    if ($('set-gemini-key')) $('set-gemini-key').value = state.settings.Gemini_API_Anahtari || '';
    if ($('set-gemini-model')) $('set-gemini-model').value = state.settings.geminiModel || 'gemini-2.5-flash';
    if ($('set-city')) $('set-city').value = state.settings.Sehir || 'İstanbul/Sultanbeyli';
    if ($('set-height')) $('set-height').value = state.settings.Boy || '183';
    if ($('set-theme')) $('set-theme').value = state.settings.Tema || 'Koyu';
    updateGeminiKeyHint();
  }

  /* ---------- Modals & Condition Chips ---------- */
  function openModal(id) { const el = $(id); if (el) el.classList.remove('hidden'); }
  function closeModal(id) { const el = $(id); if (el) el.classList.add('hidden'); }

  function populateSubcategories(cat, selectedSub) {
    const subSel = $('item-subcategory');
    if (!subSel) return;
    const subs = CATEGORIES[cat] || ['Diğer'];
    subSel.innerHTML = subs.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
    if (selectedSub && subs.includes(selectedSub)) subSel.value = selectedSub;
  }

  function syncConditionChipsFromFields() {
    const season = $('item-season').value;
    const style = $('item-style').value;
    const tags = $('item-ai-tags').value.toLowerCase();
    document.querySelectorAll('#cond-weather-chips .cond-chip').forEach((btn) => {
      if (btn.dataset.condWeather) btn.classList.toggle('active', btn.dataset.condWeather === season);
      if (btn.dataset.condTag) btn.classList.toggle('active', tags.includes(btn.dataset.condTag));
    });
    document.querySelectorAll('#cond-occasion-chips .cond-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.condStyle === style);
    });
  }

  function setAiBanner(text, cls) {
    const el = $('item-ai-status');
    if (!el) return;
    el.className = 'ai-autofill-banner mb-12' + (cls ? ' ' + cls : '');
    el.innerHTML = `<span>${escapeHtml(text)}</span>`;
  }

  function openItemModal(editItem, prefill) {
    state.pendingItemImage = null;

    // Reset source tab to Fotoğraf Yükle cleanly every time
    document.querySelectorAll('#item-source-tabs .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.srctab === 'photo'));
    $('item-link-box').classList.add('hidden');

    $('item-img-preview').removeAttribute('src');
    $('item-img-preview').classList.add('hidden');
    $('item-upload-placeholder').classList.remove('hidden');
    $('item-compress-info').textContent = 'Düşük bellek modu (max 800px, hızlı & güvenli)';
    setAiBanner('Fotoğraf eklediğinizde kategori, alt kategori, renk ve isim otomatik doldurulur.', '');

    const catSel = $('item-category');
    if (!catSel.children.length) {
      catSel.innerHTML = Object.keys(CATEGORIES).map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    }
    const swBox = $('item-color-swatches');
    if (!swBox.children.length) {
      swBox.innerHTML = Object.entries(COLOR_HEX).map(([name, hex]) => `<button type="button" class="swatch" style="background:${hex}" title="${escapeHtml(name)}" data-color="${escapeHtml(name)}"></button>`).join('');
      swBox.querySelectorAll('.swatch').forEach((s) => { s.onclick = () => { $('item-color').value = s.dataset.color; }; });
    }

    const src = editItem || prefill || {};
    $('modal-item-title').textContent = editItem ? 'Kıyafeti Düzenle' : 'Yeni Kıyafet Ekle';
    $('item-id').value = editItem ? editItem.ID : '';
    $('item-name').value = src['Adı'] || '';
    $('item-category').value = src.Kategori && CATEGORIES[src.Kategori] ? src.Kategori : 'Üst Giyim';
    populateSubcategories($('item-category').value, src.Alt_Kategori);
    $('item-color').value = src.Renk || '';
    $('item-season').value = src.Mevsim || 'Mevsimlik';
    $('item-style').value = src.Tarz || 'Günlük';
    $('item-status').value = src.Durum || 'Aktif';
    $('item-src-url').value = src.Kaynak_Link || '';
    $('item-ai-tags').value = src.AI_Etiketleri || '';
    $('item-notes').value = src.Notlar || '';

    if (src.Gorsel_URL) {
      $('item-img-preview').src = src.Gorsel_URL;
      $('item-img-preview').classList.remove('hidden');
      $('item-upload-placeholder').classList.add('hidden');
    }

    syncConditionChipsFromFields();
    openModal('modal-item');
  }

  function openDetailModal(itemId) {
    const item = state.items.find((i) => i.ID === itemId);
    if (!item) return;
    $('detail-title').textContent = item['Adı'];
    const archived = isArchive(item.Durum);
    const dirty = item.Durum === 'Kirlide';

    $('detail-body').innerHTML = `
      <div class="detail-hero">
        <img src="${itemImage(item)}" class="detail-img" alt="${escapeHtml(item['Adı'])}">
        <div class="btn-group">
          <span class="badge ${archived ? '' : (dirty ? 'badge-warn' : 'badge-ok')}">${escapeHtml(item.Durum === 'Aktif' ? 'Temiz / Aktif' : item.Durum)}</span>
          <span class="badge badge-gold">${Number(item.Giyilme_Sayisi || 0)} kez giyildi</span>
        </div>
        <div class="detail-meta-grid">
          <div class="detail-kv"><small>Kategori</small><strong>${escapeHtml(item.Kategori)} / ${escapeHtml(item.Alt_Kategori || '—')}</strong></div>
          <div class="detail-kv"><small>Renk</small><strong>${escapeHtml(item.Renk || '—')}</strong></div>
          <div class="detail-kv"><small>Hava Koşulu</small><strong>${escapeHtml(item.Mevsim)}</strong></div>
          <div class="detail-kv"><small>Ortam / Tarz</small><strong>${escapeHtml(item.Tarz)}</strong></div>
        </div>
        ${item.AI_Etiketleri ? `<div class="muted-small"><strong>Kullanım / Etiketler:</strong> ${escapeHtml(item.AI_Etiketleri)}</div>` : ''}
        ${item.Notlar ? `<div class="muted-small"><strong>Notlar:</strong> ${escapeHtml(item.Notlar)}</div>` : ''}
        <div class="btn-group mt-8">
          ${!archived ? `<button class="btn btn-sm btn-silver" id="det-toggle-dirty" type="button">${dirty ? 'Temiz İşaretle' : 'Kirlide İşaretle'}</button>` : ''}
          <button class="btn btn-sm ${archived ? 'btn-primary' : 'btn-ghost'}" id="det-toggle-archive" type="button">${archived ? 'Aktife Geri Al' : 'Eskilere Taşı'}</button>
          <button class="btn btn-sm btn-ghost" id="det-edit" type="button">Düzenle</button>
          <button class="btn btn-sm btn-danger-ghost" id="det-perm-delete" type="button">Kalıcı Sil</button>
        </div>
      </div>`;

    if ($('det-toggle-dirty')) $('det-toggle-dirty').onclick = () => { changeItemStatus(item.ID, dirty ? 'Aktif' : 'Kirlide'); closeModal('modal-detail'); };
    $('det-toggle-archive').onclick = () => { changeItemStatus(item.ID, archived ? 'Aktif' : 'Eskiler'); closeModal('modal-detail'); };
    $('det-edit').onclick = () => { closeModal('modal-detail'); openItemModal(item); };
    $('det-perm-delete').onclick = () => {
      if (!confirm(`"${item['Adı']}" kalıcı olarak silinecek (Drive görseli çöp kutusuna taşınır). Onaylıyor musunuz?`)) return;
      permanentDeleteItem(item.ID);
      closeModal('modal-detail');
    };
    openModal('modal-detail');
  }

  async function changeItemStatus(itemId, newStatus) {
    const idx = state.items.findIndex((i) => i.ID === itemId);
    if (idx === -1) return;
    state.items[idx].Durum = newStatus;
    saveLocal();
    renderAll();
    toast(newStatus === 'Eskiler' ? 'Parça Eskiler arşivine taşındı.' : `Durum güncellendi: ${newStatus}`, 'ok');
    if (state.settings.gasUrl) {
      queueDriveTask(() => gasPost({ action: 'updateItem', item: { ID: itemId, Durum: newStatus } }).catch(() => {}));
    }
  }

  async function permanentDeleteItem(itemId) {
    state.items = state.items.filter((i) => i.ID !== itemId);
    state.plans.forEach((p) => { p.Kiyafet_ID_Listesi = (p.Kiyafet_ID_Listesi || []).filter((id) => id !== itemId); });
    saveLocal();
    renderAll();
    toast('Kıyafet kalıcı olarak silindi.');
    if (state.settings.gasUrl) {
      queueDriveTask(() => gasPost({ action: 'permanentDeleteItem', id: itemId }).catch(() => {}));
    }
  }

  async function handleItemSubmit(e) {
    e.preventDefault();
    const editId = $('item-id').value;
    const existing = editId ? state.items.find((i) => i.ID === editId) : null;
    const pendingImg = state.pendingItemImage;

    const record = {
      ID: editId || generateId('KLK'),
      'Adı': $('item-name').value.trim() || `${$('item-color').value || ''} ${$('item-subcategory').value}`.trim(),
      Kategori: $('item-category').value,
      Alt_Kategori: $('item-subcategory').value,
      Renk: $('item-color').value.trim(),
      Mevsim: $('item-season').value,
      Tarz: $('item-style').value,
      Durum: $('item-status').value,
      Gorsel_URL: pendingImg ? pendingImg.dataUrl : (existing ? existing.Gorsel_URL : ''),
      Kaynak_Link: $('item-src-url').value.trim(),
      Fiyat: existing ? (existing.Fiyat || '') : '',
      Alinma_Tarihi: existing ? (existing.Alinma_Tarihi || todayIso()) : todayIso(),
      Giyilme_Sayisi: existing ? Number(existing.Giyilme_Sayisi || 0) : 0,
      Notlar: $('item-notes').value.trim(),
      AI_Etiketleri: $('item-ai-tags').value.trim()
    };

    // Optimistic instant save so user can immediately shoot the next photo!
    if (existing) {
      const idx = state.items.findIndex((x) => x.ID === existing.ID);
      state.items[idx] = record;
    } else {
      state.items.unshift(record);
    }
    state.pendingItemImage = null;
    clearItemDraft();
    saveLocal();
    closeModal('modal-item');
    renderAll();
    toast(state.settings.gasUrl ? 'Eklendi! Drive yüklemesi arka planda yapılıyor.' : 'Kıyafet gardıroba eklendi.', 'ok');

    if (state.settings.gasUrl) {
      queueDriveTask(async () => {
        try {
          const res = await gasPost({
            action: existing ? 'updateItem' : 'addItem',
            item: { ...record, Gorsel_URL: pendingImg ? '' : record.Gorsel_URL },
            imageBase64: pendingImg ? pendingImg.base64 : undefined,
            imageMime: pendingImg ? pendingImg.mime : undefined
          });
          if (res.ok && res.item) {
            const idx = state.items.findIndex((x) => x.ID === record.ID);
            if (idx !== -1 && res.item.Gorsel_URL) {
              state.items[idx].Gorsel_URL = res.item.Gorsel_URL;
              saveLocal();
              renderWardrobe();
            }
          }
        } catch (err) {
          toast('Arka plan Drive yüklemesi başarısız: ' + err.message, 'err');
        }
      });
    }
  }

  /* ---------- Plan Modal & Worn Flow ---------- */
  function openPlanModal(opts) {
    const plan = opts.planId ? state.plans.find((p) => p.Plan_ID === opts.planId) : null;
    $('modal-plan-title').textContent = plan ? 'Kombini Düzenle' : 'Kombin Planla';
    $('plan-id').value = plan ? plan.Plan_ID : '';
    $('plan-date').value = plan ? plan.Tarih : (opts.date || todayIso());
    $('plan-slot').value = plan ? plan.Zaman_Dilimi : (opts.slot || 'Ana Kombin');
    $('plan-event-name').value = plan ? (plan.Etkinlik_Adi || '') : '';
    state.selectedPlanItemIds = new Set(plan ? (plan.Kiyafet_ID_Listesi || []) : (opts.itemIds || []));
    renderPlanPicker();
    openModal('modal-plan');
  }

  function renderPlanPicker() {
    $('plan-selected-count').textContent = state.selectedPlanItemIds.size;
    const container = $('plan-item-picker');
    const actives = state.items.filter((i) => !isArchive(i.Durum));
    container.innerHTML = Object.keys(CATEGORIES).map((cat) => {
      const pool = actives.filter((i) => i.Kategori === cat);
      if (!pool.length) return '';
      return `
        <div>
          <div class="picker-cat-title">${escapeHtml(cat)}</div>
          <div class="picker-grid">
            ${pool.map((item) => `
              <div class="pick-item ${state.selectedPlanItemIds.has(item.ID) ? 'selected' : ''} ${item.Durum === 'Kirlide' ? 'dirty' : ''}" data-pick-id="${escapeHtml(item.ID)}">
                <img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}" loading="lazy">
                <span>${escapeHtml(item['Adı'])}${item.Durum === 'Kirlide' ? ' (K)' : ''}</span>
              </div>`).join('')}
          </div>
        </div>`;
    }).join('');
    container.querySelectorAll('[data-pick-id]').forEach((el) => {
      el.onclick = () => {
        const id = el.dataset.pickId;
        if (state.selectedPlanItemIds.has(id)) state.selectedPlanItemIds.delete(id);
        else state.selectedPlanItemIds.add(id);
        el.classList.toggle('selected');
        $('plan-selected-count').textContent = state.selectedPlanItemIds.size;
      };
    });
  }

  async function handlePlanSubmit(e) {
    e.preventDefault();
    const dateIso = $('plan-date').value;
    const slot = $('plan-slot').value;
    const ids = [...state.selectedPlanItemIds];
    if (!ids.length) { toast('Lütfen en az bir kıyafet seçin.', 'err'); return; }

    let existingId = $('plan-id').value;
    let existing = existingId ? state.plans.find((p) => p.Plan_ID === existingId) : null;

    // Prevent hidden duplicate Ana Kombin on the same date!
    if (!existing && slot === 'Ana Kombin') {
      const dupMain = state.plans.find((p) => p.Tarih === dateIso && p.Zaman_Dilimi === 'Ana Kombin');
      if (dupMain) { existing = dupMain; existingId = dupMain.Plan_ID; }
    }

    const w = state.weather && state.weather.daily && state.weather.daily[dateIso];
    const plan = {
      Plan_ID: existingId || generateId('PLN'),
      Tarih: dateIso,
      Gun_Adi: TR_DAYS[parseIso(dateIso).getDay()],
      Zaman_Dilimi: slot,
      Etkinlik_Adi: $('plan-event-name').value.trim() || (slot === 'Ana Kombin' ? 'Günlük Kombin' : 'Ek Etkinlik'),
      Kiyafet_ID_Listesi: ids,
      AI_Manken_Gorsel_URL: existing ? (existing.AI_Manken_Gorsel_URL || '') : '',
      Hava_Durumu_Notu: w ? `${w.max}°/${w.min}°` : '',
      Giyildi_Mi: existing ? Boolean(existing.Giyildi_Mi) : false
    };

    if (existing) {
      const idx = state.plans.findIndex((p) => p.Plan_ID === existingId);
      state.plans[idx] = plan;
    } else {
      state.plans.push(plan);
    }
    saveLocal();
    closeModal('modal-plan');
    renderCalendar();
    renderDashboard();
    toast('Kombin takvime kaydedildi.', 'ok');
    if (state.settings.gasUrl) {
      queueDriveTask(() => gasPost({ action: 'savePlan', plan }).catch(() => {}));
    }
  }

  async function deletePlan(planId) {
    state.plans = state.plans.filter((p) => p.Plan_ID !== planId);
    saveLocal();
    renderCalendar();
    renderDashboard();
    toast('Kombin silindi.');
    if (state.settings.gasUrl) {
      queueDriveTask(() => gasPost({ action: 'deletePlan', planId }).catch(() => {}));
    }
  }

  function openWornModal(planId) {
    const plan = state.plans.find((p) => p.Plan_ID === planId);
    if (!plan) return;
    state.activeWornPlanId = planId;
    const pcs = (plan.Kiyafet_ID_Listesi || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    $('worn-items-checklist').innerHTML = pcs.map((p) => `
      <label class="check-row">
        <input type="checkbox" value="${escapeHtml(p.ID)}" ${p.Kategori === 'Üst Giyim' ? 'checked' : ''}>
        <img src="${itemImage(p)}" alt="${escapeHtml(p['Adı'])}">
        <div class="mini-item-info">
          <div class="mini-item-name">${escapeHtml(p['Adı'])}</div>
          <div class="mini-item-meta">İşaretlenirse "Kirlide" durumuna alınır</div>
        </div>
      </label>`).join('');
    openModal('modal-worn');
  }

  async function confirmWorn() {
    const plan = state.plans.find((p) => p.Plan_ID === state.activeWornPlanId);
    if (!plan) return;
    const dirtyIds = [...document.querySelectorAll('#worn-items-checklist input:checked')].map((i) => i.value);
    if (!plan.Giyildi_Mi) {
      plan.Giyildi_Mi = true;
      (plan.Kiyafet_ID_Listesi || []).forEach((id) => {
        const item = state.items.find((x) => x.ID === id);
        if (item) {
          item.Giyilme_Sayisi = Number(item.Giyilme_Sayisi || 0) + 1;
          if (dirtyIds.includes(id) && !isArchive(item.Durum)) item.Durum = 'Kirlide';
        }
      });
    }
    saveLocal();
    closeModal('modal-worn');
    renderAll();
    toast('Giyilme sayıları +1 güncellendi!', 'ok');
    if (state.settings.gasUrl) {
      queueDriveTask(() => gasPost({ action: 'markPlanWorn', planId: plan.Plan_ID, dirtyItemIds: dirtyIds }).catch(() => {}));
    }
  }

  async function unmarkPlanWorn(planId) {
    const plan = state.plans.find((p) => p.Plan_ID === planId);
    if (!plan || !plan.Giyildi_Mi) return;
    plan.Giyildi_Mi = false;
    (plan.Kiyafet_ID_Listesi || []).forEach((id) => {
      const item = state.items.find((x) => x.ID === id);
      if (item) item.Giyilme_Sayisi = Math.max(0, Number(item.Giyilme_Sayisi || 0) - 1);
    });
    saveLocal();
    renderAll();
    toast('Giyildi işareti geri alındı.', 'ok');
    if (state.settings.gasUrl) {
      queueDriveTask(() => gasPost({ action: 'unmarkPlanWorn', planId }).catch(() => {}));
    }
  }

  /* ---------- AI Auto-Tag, Combo & Shopping Scorer ---------- */
  async function runAiAutoTag(silentNoKey) {
    if (!state.pendingItemImage) {
      if (!silentNoKey) toast('Önce bir kıyafet fotoğrafı yükleyin.', 'err');
      return;
    }
    const key = getGeminiKey();
    if (!key) {
      setAiBanner('Renk otomatik algılandı. İsim/kategori oto-doldurma için Ayarlar’dan AIzaSy... anahtarı ekleyin.', 'warn');
      if (!silentNoKey) toast('Gemini API anahtarı gerekli.', 'err');
      return;
    }
    if (!isLikelyValidGeminiKey(key)) {
      setAiBanner('API anahtarınız AIzaSy... ile başlamıyor. Renk otomatik dolduruldu; AI Studio’dan yeni anahtar alabilirsiniz.', 'warn');
      if (!silentNoKey) toast('Geçersiz Gemini API anahtar formatı.', 'err');
      return;
    }

    const btn = $('btn-item-ai-tag');
    btn.disabled = true;
    setAiBanner('AI fotoğrafı inceliyor — kategori, renk ve isim dolduruluyor...', '');
    try {
      const json = await callGemini([
        { inline_data: { mime_type: state.pendingItemImage.mime, data: state.pendingItemImage.base64 } },
        { text: `Bu erkek kıyafet fotoğrafını incele ve SADECE şu JSON şemasını döndür: {"name":"kısa Türkçe ad (ör: Lacivert Çizgili Gömlek)","category":"Üst Giyim|Alt Giyim|Dış Giyim|Ayakkabı|Aksesuar","subCategory":"Tişört|Gömlek|Sweatshirt|Kazak|Hırka|Jogger Pantolon|Kot Pantolon|Kumaş Pantolon|Şort|Mont|Ceket|Yelek|Sneaker|Bot|Klasik Ayakkabı|Loafer|Spor Ayakkabı|Saat|Kemer|Çanta|Gözlük|Kravat / Mendil","color":"Türkçe ana renk","season":"Yaz|Kış|Mevsimlik","style":"Günlük|Spor|Şık|İş","tags":"virgülle 3-4 kısa etiket"}` }
      ], true);
      if (json.name) $('item-name').value = json.name;
      if (json.category && CATEGORIES[json.category]) {
        $('item-category').value = json.category;
        populateSubcategories(json.category, json.subCategory);
      }
      if (json.color) $('item-color').value = json.color;
      if (json.season) $('item-season').value = json.season;
      if (json.style) $('item-style').value = json.style;
      if (json.tags) $('item-ai-tags').value = Array.isArray(json.tags) ? json.tags.join(', ') : json.tags;
      syncConditionChipsFromFields();
      saveItemDraft();
      setAiBanner(`✓ AI algıladı: ${json.name || ''} (${json.category || ''}, ${json.color || ''})`, 'ok');
      toast('Kıyafet bilgileri AI ile otomatik dolduruldu!', 'ok');
    } catch (err) {
      setAiBanner(`AI tanıma hatası: ${err.message}. Bilgileri elle düzenleyebilirsiniz.`, 'warn');
      if (!silentNoKey) toast('AI etiketleme hatası: ' + err.message, 'err');
    } finally {
      btn.disabled = false;
    }
  }

  async function runAiCombo() {
    const prompt = $('ai-combo-prompt').value.trim() || 'Bugünkü havaya uygun janti ve rahat bir kombin oluştur.';
    const dateIso = $('ai-combo-date').value || todayIso();
    const slot = $('ai-combo-slot').value || 'Ana Kombin';
    const cleanItems = state.items.filter((i) => i.Durum === 'Aktif');
    const w = state.weather && state.weather.daily && state.weather.daily[dateIso];
    const btn = $('btn-ai-generate-combo');
    btn.disabled = true;
    btn.textContent = 'Düşünülüyor...';

    let result;
    try {
      if (isLikelyValidGeminiKey(getGeminiKey()) && cleanItems.length > 0) {
        const catalog = cleanItems.map((i) => ({ id: i.ID, ad: i['Adı'], kat: i.Kategori, alt: i.Alt_Kategori, renk: i.Renk, mevsim: i.Mevsim, tarz: i.Tarz }));
        const ai = await callGemini([
          { text: `Kullanıcı ${state.settings.Boy || 183} cm erkek. İstek: "${prompt}". Hava: ${w ? w.max + '°C / ' + w.min + '°C' : 'Bilinmiyor'}. SADECE şu AKTİF & TEMİZ dolaptan seç ve JSON döndür: {"title":"Başlık","eventName":"Etkinlik","itemIds":["ID1","ID2"],"reason":"Kısa gerekçe"}. Dolap: ${JSON.stringify(catalog)}` }
        ], true);
        const validIds = (ai.itemIds || []).filter((id) => cleanItems.some((c) => c.ID === id));
        if (validIds.length >= 2) result = { title: ai.title || 'AI Stil Önerisi', eventName: ai.eventName || 'AI Kombini', itemIds: validIds, reason: ai.reason || '' };
      }
      if (!result) result = generateLocalCombo(prompt, dateIso);
    } catch (err) {
      toast('Gemini yanıt vermedi, akıllı yerel motor kullanıldı.', 'err');
      result = generateLocalCombo(prompt, dateIso);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Kombin Oluştur';
    }

    const pcs = result.itemIds.map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    $('ai-combo-result').innerHTML = `
      <article class="glass-card">
        <div class="card-head">
          <div>
            <div class="eyebrow gold">Önerilen Kombin</div>
            <h3 class="card-title">${escapeHtml(result.title)}</h3>
          </div>
          <span class="badge badge-ok">${pcs.length} parça</span>
        </div>
        <p class="muted-small mb-12">${escapeHtml(result.reason)}</p>
        <div class="match-grid mb-12">
          ${pcs.map((p) => `<div class="match-chip"><img src="${itemImage(p)}" alt="${escapeHtml(p['Adı'])}"><span>${escapeHtml(p['Adı'])}</span></div>`).join('')}
        </div>
        <div class="btn-group">
          <button class="btn btn-primary" id="btn-save-ai-combo" type="button">Takvime Ekle (${escapeHtml(dateIso)})</button>
          <button class="btn btn-silver" id="btn-mq-ai-combo" type="button">3D Manken Gör</button>
        </div>
      </article>`;
    $('btn-save-ai-combo').onclick = () => {
      openPlanModal({ date: dateIso, slot, itemIds: result.itemIds });
      $('plan-event-name').value = result.eventName || result.title;
    };
    $('btn-mq-ai-combo').onclick = () => openMannequinModal(null, result.itemIds, result.title);
  }

  async function runShoppingScorer() {
    const candidate = {
      'Adı': $('shop-name').value.trim() || 'Aday Parça',
      Kategori: $('shop-cat').value,
      Renk: $('shop-color').value.trim(),
      Tarz: $('shop-style').value,
      Kaynak_Link: $('shop-url').value.trim()
    };
    const btn = $('btn-shop-score');
    btn.disabled = true;
    btn.textContent = 'Analiz ediliyor...';

    let result;
    const active = state.items.filter((i) => !isArchive(i.Durum));
    try {
      if (isLikelyValidGeminiKey(getGeminiKey()) && active.length > 0) {
        const catalog = active.map((i) => ({ id: i.ID, ad: i['Adı'], kat: i.Kategori, renk: i.Renk, tarz: i.Tarz }));
        const parts = [];
        if (state.pendingShopImage) parts.push({ inline_data: { mime_type: state.pendingShopImage.mime, data: state.pendingShopImage.base64 } });
        parts.push({ text: `Erkek stil danışmanısın. Aday: ${JSON.stringify(candidate)}. Dolap: ${JSON.stringify(catalog)}. JSON döndür: {"score":85,"verdict":"kısa hüküm","combos":4,"matchedIds":["ID1"],"summary":"...","advice":"..."}` });
        const ai = await callGemini(parts, true);
        if (ai && typeof ai.score === 'number') {
          result = {
            score: Math.max(0, Math.min(100, Math.round(ai.score))),
            verdict: ai.verdict || 'Değerlendirildi',
            combos: ai.combos || 3,
            matchedIds: (ai.matchedIds || []).filter((id) => active.some((a) => a.ID === id)),
            summary: ai.summary || '',
            advice: ai.advice || ''
          };
        }
      }
      if (!result) result = scoreShoppingLocal(candidate);
    } catch (err) {
      toast('Gemini hatası, yerel uyum motoru kullanıldı.', 'err');
      result = scoreShoppingLocal(candidate);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Uyum Puanı Hesapla';
    }

    const color = result.score >= 80 ? 'var(--ok)' : (result.score >= 60 ? 'var(--gold)' : 'var(--danger)');
    const matchedItems = (result.matchedIds || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    $('shop-score-result').innerHTML = `
      <article class="glass-card score-card">
        <div class="score-top">
          <div class="score-ring" style="background:conic-gradient(${color} ${result.score * 3.6}deg, rgba(255,255,255,0.08) 0)"><span style="color:${color}">${result.score}</span></div>
          <div style="flex:1;min-width:180px;">
            <div class="eyebrow gold">Uyum Puanı / 100</div>
            <h3 class="card-title">${escapeHtml(result.verdict)}</h3>
            <p class="muted-small mt-8">${escapeHtml(result.summary)}</p>
          </div>
        </div>
        <div class="weather-tip">${escapeHtml(result.advice)}</div>
        ${matchedItems.length ? `<div class="match-grid">${matchedItems.map((m) => `<div class="match-chip"><img src="${itemImage(m)}" alt="${escapeHtml(m['Adı'])}"><span>${escapeHtml(m['Adı'])}</span></div>`).join('')}</div>` : ''}
        <button class="btn btn-primary" id="btn-shop-buy-add" type="button">Aldım, Dolaba Ekle</button>
      </article>`;
    $('btn-shop-buy-add').onclick = () => openItemModal(null, { ...candidate, Gorsel_URL: state.pendingShopImage ? state.pendingShopImage.dataUrl : '' });
  }

  async function fetchProductMeta(url) {
    if (!url || !/^https?:\/\//i.test(url)) { toast('Geçerli bir http/https linki girin.', 'err'); return null; }
    if (!state.settings.gasUrl) { toast('Link okuma için Ayarlar > Apps Script URL bağlayın.', 'err'); return null; }
    try {
      const res = await gasGet({ action: 'fetchUrlMeta', url });
      if (res && res.ok) return res;
      toast(res.error || 'Site bilgisi alınamadı.', 'err');
    } catch (err) { toast('Link proxy hatası: ' + err.message, 'err'); }
    return null;
  }

  async function tryAiMannequinPhoto(targetKey, itemIds) {
    if (!isLikelyValidGeminiKey(getGeminiKey())) {
      toast('Foto-gerçekçi AI üretim için geçerli AIzaSy... Gemini anahtarı gerekli.', 'err');
      return;
    }
    const isModal = targetKey === 'modal';
    const loading = $(isModal ? 'modal-mq-loading' : 'mq-loading');
    const aiImg = $(isModal ? 'modal-mannequin-img' : 'ai-mannequin-generated-img');
    const mount = $(isModal ? 'modal-mq-3d-mount' : 'ai-mq-3d-mount');
    const pcs = itemIds.map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    const desc = pcs.map((p) => `${p.Renk} ${p.Alt_Kategori || p.Kategori} (${p['Adı']})`).join(', ');
    const prompt = `Full-body minimalist fashion editorial studio photo of a ${state.settings.Boy || 183}cm tall fit man wearing: ${desc}. Dark anthracite studio background, crisp lighting, no text.`;

    loading.classList.remove('hidden');
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(getGeminiKey())}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: '3:4' } })
      });
      const data = await res.json();
      const b64 = data?.predictions?.[0]?.bytesBase64Encoded;
      if (!b64) throw new Error('Bu anahtar Imagen üretimini desteklemiyor; 3D Saydam Manken kullanılıyor.');
      aiImg.src = `data:image/png;base64,${b64}`;
      aiImg.classList.remove('hidden');
      mount.classList.add('hidden');
      toast('AI foto-manken oluşturuldu!', 'ok');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      loading.classList.add('hidden');
    }
  }

  function captureMannequinPng(targetKey) {
    const isModal = targetKey === 'modal';
    const aiImg = $(isModal ? 'modal-mannequin-img' : 'ai-mannequin-generated-img');
    if (aiImg && !aiImg.classList.contains('hidden') && aiImg.src) return aiImg.src;
    if (mqInstances[targetKey]) return mqInstances[targetKey].snapshotPng();
    const c2d = $(isModal ? 'modal-mannequin-canvas' : 'ai-mannequin-canvas');
    return c2d ? c2d.toDataURL('image/png') : null;
  }

  async function saveMannequinToDrive(dataUrl, planId) {
    if (!dataUrl) return;
    if (!state.settings.gasUrl) { toast('Drive kaydı için Apps Script URL girin.', 'err'); return; }
    try {
      const res = await gasPost({
        action: 'saveMannequinImage',
        planId: planId || '',
        imageBase64: dataUrl.split(',')[1],
        imageMime: 'image/png',
        fileName: `kilik_3d_manken_${todayIso()}_${Date.now()}`
      });
      if (res.ok) {
        if (planId) {
          const p = state.plans.find((x) => x.Plan_ID === planId);
          if (p) p.AI_Manken_Gorsel_URL = res.imageUrl;
          saveLocal();
        }
        toast('3D manken görseli Drive’a kaydedildi!', 'ok');
      } else throw new Error(res.error);
    } catch (err) { toast('Drive kayıt hatası: ' + err.message, 'err'); }
  }

  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function openMannequinModal(planId, itemIds, title) {
    state.activeModalMqPlanId = planId || null;
    state.activeModalMqItemIds = itemIds || [];
    state.activeModalMqTitle = title || `3D Saydam Manken (${state.settings.Boy || 183} cm)`;
    $('modal-mq-title').textContent = state.activeModalMqTitle;
    openModal('modal-mannequin');
    await renderMannequinStage('modal', state.activeModalMqItemIds, state.activeModalMqTitle);
  }

  /* ---------- Event Wiring ---------- */
  function bindEvents() {
    document.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));
    if ($('btn-dash-open-calendar')) $('btn-dash-open-calendar').onclick = () => switchView('calendar');
    if ($('topbar-sync-btn')) $('topbar-sync-btn').onclick = () => (state.settings.gasUrl ? pullFromDrive(false) : switchView('settings'));

    document.querySelectorAll('[data-close]').forEach((btn) => { btn.onclick = () => closeModal(btn.dataset.close); });
    document.querySelectorAll('.modal-backdrop').forEach((bd) => bd.addEventListener('click', (e) => { if (e.target === bd) bd.classList.add('hidden'); }));

    // Wardrobe filters
    $('wardrobe-search').addEventListener('input', (e) => { state.wardrobeFilter.search = e.target.value; renderWardrobe(); });
    $('wardrobe-season-filter').addEventListener('change', (e) => { state.wardrobeFilter.season = e.target.value; renderWardrobe(); });
    $('wardrobe-style-filter').addEventListener('change', (e) => { state.wardrobeFilter.style = e.target.value; renderWardrobe(); });
    document.querySelectorAll('#wardrobe-status-tabs .seg-btn').forEach((btn) => {
      btn.onclick = () => {
        state.wardrobeFilter.status = btn.dataset.status;
        document.querySelectorAll('#wardrobe-status-tabs .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderWardrobe();
      };
    });

    // Add item
    $('btn-add-item-top').onclick = () => openItemModal(null);
    $('fab-add-item').onclick = () => openItemModal(null);
    $('item-category').addEventListener('change', (e) => { populateSubcategories(e.target.value); saveItemDraft(); });
    $('item-season').addEventListener('change', syncConditionChipsFromFields);
    $('item-style').addEventListener('change', syncConditionChipsFromFields);
    $('form-item').addEventListener('submit', handleItemSubmit);

    // Condition chips
    document.querySelectorAll('#cond-weather-chips .cond-chip').forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.condWeather) {
          $('item-season').value = btn.dataset.condWeather;
          document.querySelectorAll('#cond-weather-chips [data-cond-weather]').forEach((b) => b.classList.toggle('active', b === btn));
        } else if (btn.dataset.condTag) {
          btn.classList.toggle('active');
          const curTags = $('item-ai-tags').value.split(',').map((s) => s.trim()).filter(Boolean);
          const idx = curTags.findIndex((t) => t.toLowerCase() === btn.dataset.condTag);
          if (btn.classList.contains('active') && idx === -1) curTags.push(btn.dataset.condTag);
          if (!btn.classList.contains('active') && idx !== -1) curTags.splice(idx, 1);
          $('item-ai-tags').value = curTags.join(', ');
        }
        saveItemDraft();
      };
    });
    document.querySelectorAll('#cond-occasion-chips .cond-chip').forEach((btn) => {
      btn.onclick = () => {
        $('item-style').value = btn.dataset.condStyle;
        document.querySelectorAll('#cond-occasion-chips .cond-chip').forEach((b) => b.classList.toggle('active', b === btn));
        saveItemDraft();
      };
    });

    document.querySelectorAll('#item-source-tabs .seg-btn').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('#item-source-tabs .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        $('item-link-box').classList.toggle('hidden', btn.dataset.srctab !== 'link');
      };
    });

    // Camera / Gallery with input value reset & automatic AI recognition
    $('item-upload-zone').onclick = () => $('item-img-input').click();
    $('btn-item-gallery').onclick = () => $('item-img-input').click();
    $('btn-item-camera').onclick = () => { saveItemDraft(); $('item-camera-input').click(); };

    const handleFile = async (inputEl, file, target) => {
      if (inputEl) inputEl.value = ''; // Allow capturing consecutive photos with same filename on Android!
      if (!file || !file.type.startsWith('image/')) return;
      try {
        if (target === 'item') setAiBanner('Fotoğraf sıkıştırılıyor (düşük bellek modu)...', '');
        const res = await compressImageFile(file);
        if (target === 'item') {
          state.pendingItemImage = res;
          $('item-img-preview').src = res.dataUrl;
          $('item-img-preview').classList.remove('hidden');
          $('item-upload-placeholder').classList.add('hidden');
          $('item-compress-info').textContent = `${res.w}×${res.h}px · ~${res.kb} KB`;
          if (res.detectedColor && !$('item-color').value) $('item-color').value = res.detectedColor;
          await runAiAutoTag(true);
        } else {
          state.pendingShopImage = res;
          $('shop-img-preview').src = res.dataUrl;
          $('shop-img-preview').classList.remove('hidden');
          $('shop-upload-placeholder').classList.add('hidden');
          if (res.detectedColor && !$('shop-color').value) $('shop-color').value = res.detectedColor;
        }
      } catch (err) {
        toast('Fotoğraf işlenemedi: ' + err.message, 'err');
        if (target === 'item') setAiBanner('Fotoğraf okunamadı. Tekrar deneyin.', 'warn');
      }
    };

    $('item-img-input').onchange = (e) => handleFile(e.target, e.target.files[0], 'item');
    $('item-camera-input').onchange = (e) => handleFile(e.target, e.target.files[0], 'item');
    $('shop-upload-zone').onclick = () => $('shop-img-input').click();
    $('shop-img-input').onchange = (e) => handleFile(e.target, e.target.files[0], 'shop');

    document.addEventListener('paste', (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const it of items) {
        if (it.type && it.type.startsWith('image/')) {
          const file = it.getAsFile();
          if (!$('modal-item').classList.contains('hidden')) handleFile(null, file, 'item');
          else if (state.activeView === 'ai' && $('ai-panel-shop').classList.contains('active')) handleFile(null, file, 'shop');
          break;
        }
      }
    });

    $('btn-item-fetch-meta').onclick = async () => {
      const meta = await fetchProductMeta($('item-src-url').value.trim());
      if (meta) {
        if (meta.title) $('item-name').value = meta.title;
        if (meta.image) {
          $('item-img-preview').src = meta.image;
          $('item-img-preview').classList.remove('hidden');
          $('item-upload-placeholder').classList.add('hidden');
        }
        toast('Ürün bilgileri getirildi!', 'ok');
      }
    };
    $('btn-item-ai-tag').onclick = () => runAiAutoTag(false);

    // Calendar
    $('btn-week-prev').onclick = () => { state.weekOffset--; renderCalendar(); };
    $('btn-week-next').onclick = () => { state.weekOffset++; renderCalendar(); };
    $('btn-week-today').onclick = () => { state.weekOffset = 0; renderCalendar(); };
    $('btn-cal-fill-week').onclick = fillEntireWeek;
    $('form-plan').addEventListener('submit', handlePlanSubmit);
    $('btn-plan-ai-fill').onclick = () => {
      const exclude = [[...state.selectedPlanItemIds].sort().join('|')];
      const c = pickOutfitForDay({
        dateIso: $('plan-date').value,
        occasionText: $('plan-event-name').value,
        usedTopIds: [],
        usedBottomHistory: [],
        sameDayIds: [],
        excludedSignatures: exclude
      });
      state.selectedPlanItemIds = new Set(c.itemIds);
      renderPlanPicker();
      toast('Aktif & temiz parçalardan alternatif önerildi.', 'ok');
    };
    $('btn-confirm-worn').onclick = confirmWorn;

    // AI subtabs
    document.querySelectorAll('#ai-subtabs .seg-btn').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('#ai-subtabs .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.ai-panel').forEach((p) => p.classList.remove('active'));
        $('ai-panel-' + btn.dataset.aitab).classList.add('active');
        if (btn.dataset.aitab === 'mannequin') renderAiView();
      };
    });
    document.querySelectorAll('[data-prompt]').forEach((chip) => { chip.onclick = () => { $('ai-combo-prompt').value = chip.dataset.prompt; }; });
    $('btn-ai-generate-combo').onclick = runAiCombo;
    $('btn-shop-fetch').onclick = async () => {
      const meta = await fetchProductMeta($('shop-url').value.trim());
      if (meta) {
        if (meta.title) $('shop-name').value = meta.title;
        if (meta.image) {
          $('shop-img-preview').src = meta.image;
          $('shop-img-preview').classList.remove('hidden');
          $('shop-upload-placeholder').classList.add('hidden');
        }
        toast('Ürün bilgisi alındı.', 'ok');
      }
    };
    $('btn-shop-score').onclick = runShoppingScorer;

    // 3D Mannequin HUD presets
    document.querySelectorAll('[data-mqcam]').forEach((btn) => {
      btn.onclick = () => {
        const tgt = btn.dataset.target;
        const hud = btn.closest('.mq-hud');
        if (hud) hud.querySelectorAll('.hud-btn').forEach((b) => b.classList.toggle('active', b === btn));
        if (mqInstances[tgt]) mqInstances[tgt].setCameraPreset(btn.dataset.mqcam);
      };
    });

    $('btn-mq-render').onclick = () => renderMannequinStage('ai', [...state.selectedMqItemIds], 'Kılık 3D Kombini');
    $('btn-mq-ai-tryon').onclick = () => tryAiMannequinPhoto('ai', [...state.selectedMqItemIds]);
    $('btn-mq-save-drive').onclick = () => saveMannequinToDrive(captureMannequinPng('ai'), '');
    $('btn-mq-download').onclick = () => {
      const png = captureMannequinPng('ai');
      if (png) downloadDataUrl(png, `kilik-3d-manken-${todayIso()}.png`);
    };

    $('btn-modal-mq-ai').onclick = () => tryAiMannequinPhoto('modal', state.activeModalMqItemIds);
    $('btn-modal-mq-save').onclick = () => saveMannequinToDrive(captureMannequinPng('modal'), state.activeModalMqPlanId);
    $('btn-modal-mq-download').onclick = () => {
      const png = captureMannequinPng('modal');
      if (png) downloadDataUrl(png, `kilik-3d-kombin-${todayIso()}.png`);
    };

    // Settings
    $('btn-toggle-key-vis').onclick = () => {
      const inp = $('set-gemini-key');
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      $('btn-toggle-key-vis').textContent = show ? 'Gizle' : 'Göster';
    };
    $('set-theme').addEventListener('change', (e) => applyTheme(e.target.value));
    $('set-gemini-key').addEventListener('input', (e) => {
      state.settings.Gemini_API_Anahtari = e.target.value.trim();
      updateGeminiKeyHint();
    });
    $('btn-test-gemini-key').onclick = async () => {
      state.settings.Gemini_API_Anahtari = $('set-gemini-key').value.trim();
      state.settings.geminiModel = $('set-gemini-model').value;
      updateGeminiKeyHint();
      if (!isLikelyValidGeminiKey(state.settings.Gemini_API_Anahtari)) {
        toast('Geçersiz anahtar: Google AI Studio anahtarı "AIzaSy..." ile başlamalı.', 'err');
        return;
      }
      const btn = $('btn-test-gemini-key');
      btn.disabled = true;
      btn.textContent = 'Test ediliyor...';
      try {
        await callGemini([{ text: 'Sadece "OK" yaz.' }], false);
        toast('Gemini API anahtarı çalışıyor!', 'ok');
        if ($('gemini-key-badge')) { $('gemini-key-badge').textContent = 'Çalışıyor ✓'; $('gemini-key-badge').className = 'badge badge-ok'; }
      } catch (err) {
        toast('Gemini test hatası: ' + err.message, 'err');
        if ($('gemini-key-badge')) { $('gemini-key-badge').textContent = 'Hatalı'; $('gemini-key-badge').className = 'badge badge-danger'; }
      } finally {
        btn.disabled = false;
        btn.textContent = 'API Anahtarını Test Et';
      }
    };

    $('btn-set-save').onclick = async () => {
      const prevCity = state.settings.Sehir;
      state.settings.gasUrl = $('set-gas-url').value.trim();
      state.settings.Gemini_API_Anahtari = $('set-gemini-key').value.trim();
      state.settings.geminiModel = $('set-gemini-model').value;
      state.settings.Sehir = $('set-city').value.trim() || 'İstanbul/Sultanbeyli';
      state.settings.Boy = String($('set-height').value || '183');
      state.settings.Tema = $('set-theme').value;
      applyTheme(state.settings.Tema);
      saveLocal();
      updateGeminiKeyHint();
      if (state.settings.Sehir !== prevCity) {
        const geo = await geocodeCity(state.settings.Sehir);
        if (geo) { state.settings.lat = geo.lat; state.settings.lon = geo.lon; saveLocal(); }
        fetchWeather(true);
      }
      if (state.settings.gasUrl) {
        queueDriveTask(() => gasPost({
          action: 'saveSettings',
          settings: {
            Gemini_API_Anahtari: state.settings.Gemini_API_Anahtari,
            Sehir: state.settings.Sehir,
            Boy: state.settings.Boy,
            Tema: state.settings.Tema
          }
        }).catch(() => {}));
      }
      toast('Ayarlar kaydedildi.', 'ok');
      renderAiView();
    };
    $('btn-set-test-sync').onclick = async () => {
      state.settings.gasUrl = $('set-gas-url').value.trim();
      saveLocal();
      if (!state.settings.gasUrl) { toast('Önce Web App URL girin.', 'err'); return; }
      try {
        const ping = await gasGet({ action: 'ping' });
        if (!ping.ok) throw new Error(ping.error || 'Ping hatası');
        toast('Bağlantı başarılı! Veriler çekiliyor...', 'ok');
        await pullFromDrive(false);
      } catch (err) {
        state.isGasConnected = false;
        updateSyncBadges(false, 'Hata', false);
        toast('Bağlantı kurulamadı: ' + err.message, 'err');
      }
    };
    $('btn-set-pull-drive').onclick = () => pullFromDrive(false);
    $('btn-set-backup-drive').onclick = async () => {
      if (!state.settings.gasUrl) { toast('Önce Apps Script URL bağlayın.', 'err'); return; }
      try {
        const res = await gasPost({ action: 'createBackup' });
        if (res.ok) toast(`Drive yedeği oluşturuldu: ${res.fileName}`, 'ok');
        else throw new Error(res.error);
      } catch (err) { toast('Yedek hatası: ' + err.message, 'err'); }
    };
    $('btn-export-json').onclick = () => {
      const blob = new Blob([JSON.stringify({ items: state.items, plans: state.plans, settings: { ...state.settings, Gemini_API_Anahtari: '' } }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      downloadDataUrl(url, `kilik-yedek-${todayIso()}.json`);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    $('btn-import-json').onclick = () => $('import-json-input').click();
    $('import-json-input').onchange = (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(r.result);
          if (Array.isArray(parsed.items)) state.items = parsed.items;
          if (Array.isArray(parsed.plans)) state.plans = parsed.plans;
          saveLocal();
          renderAll();
          toast('JSON yedeği yüklendi.', 'ok');
        } catch (err) { toast('Geçersiz JSON dosyası.', 'err'); }
      };
      r.readAsText(file);
    };
    $('btn-reset-demo').onclick = () => {
      if (!confirm('Yerel veriler silinip demo gardırop yüklenecek. Onaylıyor musunuz?')) return;
      const demo = buildDemoData();
      state.items = demo.items;
      state.plans = demo.plans;
      saveLocal();
      renderAll();
      toast('Demo gardırop sıfırlandı.', 'ok');
    };
  }

  /* ---------- Service Worker (auto-update) ---------- */
  function registerSw() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').then((reg) => {
          reg.update().catch(() => {});
        }).catch(() => {});
      });
    }
  }

  /* ---------- Boot ---------- */
  function init() {
    loadLocal();
    bindEvents();
    renderAll();
    fetchWeather(false);
    if (state.settings.gasUrl) {
      pullFromDrive(true);
    }
    registerSw();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
