/* ==========================================================================
   KILIK — Akıllı Gardırop & Stil Asistanı (Vanilla JS PWA)
   Relative paths only for GitHub Pages subpath hosting.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- Constants & Taxonomy ---------- */
  const STORAGE_KEYS = {
    ITEMS: 'kilik_items_v1',
    PLANS: 'kilik_plans_v1',
    SETTINGS: 'kilik_settings_v1',
    WEATHER: 'kilik_weather_v1'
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
    pendingItemImage: null, // { base64, mime, dataUrl }
    pendingShopImage: null, // { base64, mime, dataUrl }
    selectedPlanItemIds: new Set(),
    selectedMqItemIds: new Set(),
    activeWornPlanId: null,
    activeModalMqPlanId: null,
    activeModalMqItemIds: [],
    lastAiCombo: null,
    lastShopResult: null,
    lastMqDataUrl: null,
    lastModalMqDataUrl: null,
    isGasConnected: false
  };

  /* ---------- Helper Utilities ---------- */
  function $(id) { return document.getElementById(id); }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayIso() {
    return toLocalIso(new Date());
  }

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

  function daysSince(iso) {
    if (!iso) return 999;
    const diff = Date.now() - parseIso(iso).getTime();
    return Math.max(0, Math.floor(diff / 86400000));
  }

  function getMondayIso(offsetWeeks) {
    const now = new Date();
    const day = now.getDay(); // 0=Sun..6=Sat
    const diffToMon = (day === 0 ? -6 : 1 - day) + offsetWeeks * 7;
    const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
    return toLocalIso(mon);
  }

  function colorToHex(colorName) {
    if (!colorName) return '#646c7a';
    const clean = String(colorName).trim();
    if (/^#[0-9a-f]{3,6}$/i.test(clean)) return clean;
    for (const [k, v] of Object.entries(COLOR_HEX)) {
      if (clean.toLowerCase().includes(k.toLowerCase())) return v;
    }
    return '#6b7280';
  }

  function isArchive(status) {
    const s = String(status || '').toLowerCase();
    return s === 'eskiler' || s === 'arşiv' || s === 'arsiv';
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
    }, 3200);
  }

  function generateId(prefix) {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;
  }

  /* ---------- Stylized SVG Placeholder Generator (for Offline Demo) ---------- */
  function makeGarmentSvg(category, subCategory, colorName, label) {
    const hex = colorToHex(colorName);
    const isLight = ['#f1f3f6', '#e7dfd0', '#c7b89c'].includes(hex.toLowerCase());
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
              <line x1="94" y1="78" x2="194" y2="78" stroke="${stroke}" stroke-width="2" stroke-opacity="0.6"/>
              <line x1="144" y1="58" x2="144" y2="112" stroke="${stroke}" stroke-width="2" stroke-opacity="0.5"/>`;
    } else if (category === 'Dış Giyim') {
      path = `<path d="M88 60 L122 48 L144 64 L166 48 L200 60 L242 98 L224 214 L196 210 L194 128 L192 260 L96 260 L94 128 L92 210 L64 214 L46 98 Z" fill="${hex}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
              <path d="M122 48 L144 132 L106 88 Z M166 48 L144 132 L182 88 Z" fill="${hi}" stroke="${stroke}" stroke-width="2.2"/>
              <line x1="144" y1="132" x2="144" y2="260" stroke="${stroke}" stroke-width="2.5"/>`;
    } else if (category === 'Ayakkabı') {
      path = `<path d="M52 178 C62 142 98 138 118 148 L156 168 L220 176 C236 180 242 196 236 208 L52 208 Z" fill="${hex}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
              <rect x="50" y="206" width="188" height="14" rx="5" fill="${isLight ? '#2c313c' : '#e5e8ee'}"/>`;
    } else {
      path = `<circle cx="144" cy="152" r="56" fill="${hex}" stroke="${stroke}" stroke-width="3.5"/>
              <circle cx="144" cy="152" r="42" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-opacity="0.6"/>
              <rect x="128" y="64" width="32" height="36" rx="4" fill="${hex}" stroke="${stroke}" stroke-width="2.5"/>
              <rect x="128" y="204" width="32" height="36" rx="4" fill="${hex}" stroke="${stroke}" stroke-width="2.5"/>
              <line x1="144" y1="152" x2="144" y2="124" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
              <line x1="144" y1="152" x2="168" y2="160" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round"/>`;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 288 340">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#191c22"/>
          <stop offset="100%" stop-color="#0d0e12"/>
        </linearGradient>
      </defs>
      <rect width="288" height="340" fill="url(#bg)"/>
      <circle cx="144" cy="156" r="102" fill="rgba(255,255,255,0.03)"/>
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

  /* ---------- Demo Seed ---------- */
  function buildDemoData() {
    const today = todayIso();
    const items = [
      { ID: 'KLK-D01', 'Adı': 'Siyah Merino Boğazlı Kazak', Kategori: 'Üst Giyim', Alt_Kategori: 'Kazak', Renk: 'Siyah', Mevsim: 'Kış', Tarz: 'Şık', Durum: 'Aktif', Gorsel_URL: '', Kaynak_Link: '', Fiyat: 1450, Alinma_Tarihi: addDays(today, -120), Giyilme_Sayisi: 14, Notlar: 'Slim fit, sıcak tutar', AI_Etiketleri: 'minimalist, yün, şık, kış' },
      { ID: 'KLK-D02', 'Adı': 'Beyaz Oxford Düğmeli Gömlek', Kategori: 'Üst Giyim', Alt_Kategori: 'Gömlek', Renk: 'Beyaz', Mevsim: 'Mevsimlik', Tarz: 'İş', Durum: 'Aktif', Gorsel_URL: '', Kaynak_Link: '', Fiyat: 1190, Alinma_Tarihi: addDays(today, -80), Giyilme_Sayisi: 11, Notlar: 'Ceket altı ve tek başına uygun', AI_Etiketleri: 'klasik, iş, pamuk, nefes-alır' },
      { ID: 'KLK-D03', 'Adı': 'Antrasit Kaşe Blazer Ceket', Kategori: 'Dış Giyim', Alt_Kategori: 'Ceket', Renk: 'Antrasit', Mevsim: 'Kış', Tarz: 'İş', Durum: 'Aktif', Gorsel_URL: '', Kaynak_Link: '', Fiyat: 3890, Alinma_Tarihi: addDays(today, -60), Giyilme_Sayisi: 9, Notlar: '183 cm için ideal uzunluk', AI_Etiketleri: 'janti, toplantı, yün-karışım, antrasit' },
      { ID: 'KLK-D04', 'Adı': 'Lacivert Kumaş Pantolon', Kategori: 'Alt Giyim', Alt_Kategori: 'Kumaş Pantolon', Renk: 'Lacivert', Mevsim: 'Mevsimlik', Tarz: 'İş', Durum: 'Aktif', Gorsel_URL: '', Kaynak_Link: '', Fiyat: 1650, Alinma_Tarihi: addDays(today, -70), Giyilme_Sayisi: 12, Notlar: 'Regular tapered kesim', AI_Etiketleri: 'smart-casual, ofis, lacivert' },
      { ID: 'KLK-D05', 'Adı': 'Koyu Kot Pantolon (Selvedge)', Kategori: 'Alt Giyim', Alt_Kategori: 'Kot Pantolon', Renk: 'Lacivert', Mevsim: 'Mevsimlik', Tarz: 'Günlük', Durum: 'Aktif', Gorsel_URL: '', Kaynak_Link: '', Fiyat: 1850, Alinma_Tarihi: addDays(today, -150), Giyilme_Sayisi: 19, Notlar: 'Günlük kurtarıcı', AI_Etiketleri: 'denim, dayanıklı, casual' },
      { ID: 'KLK-D06', 'Adı': 'Gri Kapüşonlu Sweatshirt', Kategori: 'Üst Giyim', Alt_Kategori: 'Sweatshirt', Renk: 'Gri', Mevsim: 'Kış', Tarz: 'Spor', Durum: 'Kirlide', Gorsel_URL: '', Kaynak_Link: '', Fiyat: 980, Alinma_Tarihi: addDays(today, -40), Giyilme_Sayisi: 7, Notlar: 'Kalın 3 iplik şardonlu', AI_Etiketleri: 'rahat, spor, hafta-sonu' },
      { ID: 'KLK-D07', 'Adı': 'Siyah Şişme Mont', Kategori: 'Dış Giyim', Alt_Kategori: 'Mont', Renk: 'Siyah', Mevsim: 'Kış', Tarz: 'Günlük', Durum: 'Aktif', Gorsel_URL: '', Kaynak_Link: '', Fiyat: 3250, Alinma_Tarihi: addDays(today, -45), Giyilme_Sayisi: 10, Notlar: 'Su itici kumaş', AI_Etiketleri: 'yağmur, soğuk, dış-giyim' },
      { ID: 'KLK-D08', 'Adı': 'Beyaz Deri Minimal Sneaker', Kategori: 'Ayakkabı', Alt_Kategori: 'Sneaker', Renk: 'Beyaz', Mevsim: 'Mevsimlik', Tarz: 'Günlük', Durum: 'Aktif', Gorsel_URL: '', Kaynak_Link: '', Fiyat: 2790, Alinma_Tarihi: addDays(today, -95), Giyilme_Sayisi: 16, Notlar: 'Her kombinle uyumlu', AI_Etiketleri: 'minimal, sneaker, deri' },
      { ID: 'KLK-D09', 'Adı': 'Siyah Chelsea Deri Bot', Kategori: 'Ayakkabı', Alt_Kategori: 'Bot', Renk: 'Siyah', Mevsim: 'Kış', Tarz: 'Şık', Durum: 'Aktif', Gorsel_URL: '', Kaynak_Link: '', Fiyat: 3490, Alinma_Tarihi: addDays(today, -50), Giyilme_Sayisi: 8, Notlar: 'Takım ve kotla uyumlu', AI_Etiketleri: 'deri, şık, kışlık-bot' },
      { ID: 'KLK-D10', 'Adı': 'Gümüş Kasa Deri Kayış Saat', Kategori: 'Aksesuar', Alt_Kategori: 'Saat', Renk: 'Siyah', Mevsim: 'Mevsimlik', Tarz: 'Şık', Durum: 'Aktif', Gorsel_URL: '', Kaynak_Link: '', Fiyat: 4600, Alinma_Tarihi: addDays(today, -200), Giyilme_Sayisi: 22, Notlar: 'Otomatik mekanizma', AI_Etiketleri: 'saat, gümüş, klasik' },
      { ID: 'KLK-D11', 'Adı': 'Bordo Desenli Hırka', Kategori: 'Üst Giyim', Alt_Kategori: 'Hırka', Renk: 'Bordo', Mevsim: 'Kış', Tarz: 'Günlük', Durum: 'Aktif', Gorsel_URL: '', Kaynak_Link: '', Fiyat: 890, Alinma_Tarihi: addDays(today, -145), Giyilme_Sayisi: 0, Notlar: 'Uzun süredir giyilmedi', AI_Etiketleri: 'vintage, örgü' },
      { ID: 'KLK-D12', 'Adı': 'Bej Ketensi Şort', Kategori: 'Alt Giyim', Alt_Kategori: 'Şort', Renk: 'Bej', Mevsim: 'Yaz', Tarz: 'Günlük', Durum: 'Aktif', Gorsel_URL: '', Kaynak_Link: '', Fiyat: 720, Alinma_Tarihi: addDays(today, -165), Giyilme_Sayisi: 0, Notlar: 'Yaz sonundan beri dolapta', AI_Etiketleri: 'keten, yazlık' }
    ];

    const tomorrow = addDays(today, 1);
    const plans = [
      {
        Plan_ID: 'PLN-D01',
        Tarih: today,
        Gun_Adi: TR_DAYS[parseIso(today).getDay()],
        Zaman_Dilimi: 'Ana Kombin',
        Etkinlik_Adi: 'Günlük Ofis & Şehir',
        Kiyafet_ID_Listesi: ['KLK-D03', 'KLK-D01', 'KLK-D04', 'KLK-D09', 'KLK-D10'],
        AI_Manken_Gorsel_URL: '',
        Hava_Durumu_Notu: 'Serin',
        Giyildi_Mi: false
      },
      {
        Plan_ID: 'PLN-D02',
        Tarih: tomorrow,
        Gun_Adi: TR_DAYS[parseIso(tomorrow).getDay()],
        Zaman_Dilimi: 'Ek Etkinlik-Toplantı',
        Etkinlik_Adi: '19:30 Akşam Yemeği',
        Kiyafet_ID_Listesi: ['KLK-D03', 'KLK-D02', 'KLK-D05', 'KLK-D09', 'KLK-D10'],
        AI_Manken_Gorsel_URL: '',
        Hava_Durumu_Notu: '',
        Giyildi_Mi: false
      }
    ];

    return { items, plans };
  }

  /* ---------- Persistence & Theme ---------- */
  function loadLocal() {
    try {
      const savedSet = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (savedSet) {
        state.settings = Object.assign({}, state.settings, JSON.parse(savedSet));
      }
      const savedItems = localStorage.getItem(STORAGE_KEYS.ITEMS);
      const savedPlans = localStorage.getItem(STORAGE_KEYS.PLANS);
      if (savedItems) {
        state.items = JSON.parse(savedItems);
        state.plans = savedPlans ? JSON.parse(savedPlans) : [];
      } else {
        const demo = buildDemoData();
        state.items = demo.items;
        state.plans = demo.plans;
        saveLocal();
      }
      const savedWeather = localStorage.getItem(STORAGE_KEYS.WEATHER);
      if (savedWeather) {
        state.weather = JSON.parse(savedWeather);
      }
    } catch (err) {
      const demo = buildDemoData();
      state.items = demo.items;
      state.plans = demo.plans;
    }
    state.isGasConnected = Boolean(state.settings.gasUrl && state.settings.gasUrl.startsWith('http'));
    applyTheme(state.settings.Tema);
  }

  function saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(state.items));
      localStorage.setItem(STORAGE_KEYS.PLANS, JSON.stringify(state.plans));
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(state.settings));
    } catch (err) {
      toast('Yerel depolama doldu! Eski görselleri temizlemeyi veya Drive kullanmayı deneyin.', 'err');
    }
  }

  function applyTheme(themeName) {
    const isLight = String(themeName || '').toLowerCase() === 'açık' || String(themeName || '').toLowerCase() === 'light';
    document.documentElement.setAttribute('data-theme', isLight ? 'light' : 'dark');
    const meta = $('meta-theme-color');
    if (meta) meta.setAttribute('content', isLight ? '#F3F4F6' : '#0A0B0D');
  }

  function updateSyncBadges(connected, labelText) {
    const sb = $('sidebar-sync-badge');
    const tb = $('topbar-sync-btn');
    const cb = $('settings-conn-badge');
    const lbl = labelText || (connected ? 'Drive Bağlı' : 'Yerel Demo');
    [sb, tb].forEach((el) => {
      if (!el) return;
      el.classList.toggle('connected', connected);
      const sp = el.querySelector('.sync-label');
      if (sp) sp.textContent = el === tb ? (connected ? 'Drive' : 'Demo') : lbl;
    });
    if (cb) {
      cb.textContent = connected ? 'Drive Bağlı' : 'Demo Modu';
      cb.className = 'badge ' + (connected ? 'badge-ok' : 'badge-warn');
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

  async function pullFromDrive(silent) {
    if (!state.settings.gasUrl) return;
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
      applyTheme(state.settings.Tema);
      saveLocal();
      updateSyncBadges(true);
      renderAll();
      if (!silent) toast('Google Drive verileri eşitlendi.', 'ok');
    } catch (err) {
      state.isGasConnected = false;
      updateSyncBadges(false, 'Bağlantı Hatası');
      if (!silent) toast('Drive eşitlenemedi: ' + err.message, 'err');
    }
  }

  /* ---------- Weather (Open-Meteo, No API Key) ---------- */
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
        current: data.current ? {
          temp: Math.round(data.current.temperature_2m),
          code: data.current.weather_code
        } : null,
        daily: dailyMap
      };
      localStorage.setItem(STORAGE_KEYS.WEATHER, JSON.stringify(state.weather));
    } catch (err) {
      // Offline / error fallback quietly preserves cached weather
    }
    renderWeatherUI();
    if (state.activeView === 'calendar') renderCalendar();
  }

  function getWeatherTip(temp) {
    if (temp == null) return 'Kombin önerileri güncel sıcaklığa göre optimize edilir.';
    if (temp <= 8) return 'Hava oldukça soğuk: Kaşe ceket/mont, yün kazak ve bot tercih edin.';
    if (temp <= 15) return 'Serin bir gün: Katmanlı giyim (kazak/gömlek + blazer veya hafif mont) ideal.';
    if (temp <= 22) return 'Ilık ve konforlu: Gömlek veya mevsimlik üst giyim yeterli olur.';
    return 'Sıcak hava: Nefes alan açık renk tişört/gömlek ve rahat ayakkabıları seçin.';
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
      $('dash-weather-range').textContent = todayW
        ? `Yüksek ${todayW.max}° / Düşük ${todayW.min}°`
        : 'İnternet bağlantısı bekleniyor';
    }
    if ($('dash-weather-tip')) {
      $('dash-weather-tip').textContent = getWeatherTip(cur ? cur.temp : null);
    }
  }

  /* ---------- Image Compression Pipeline ---------- */
  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxSide = 900;
          let w = img.width;
          let h = img.height;
          if (w > maxSide || h > maxSide) {
            if (w >= h) { h = Math.round((h * maxSide) / w); w = maxSide; }
            else { w = Math.round((w * maxSide) / h); h = maxSide; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
          const base64 = dataUrl.split(',')[1];
          const kb = Math.round((base64.length * 0.75) / 1024);
          resolve({ dataUrl, base64, mime: 'image/jpeg', kb, w, h });
        };
        img.onerror = () => reject(new Error('Görsel okunamadı.'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('Dosya okunamadı.'));
      reader.readAsDataURL(file);
    });
  }

  /* ---------- Gemini API Helpers ---------- */
  function getGeminiKey() {
    return (state.settings.Gemini_API_Anahtari || '').trim();
  }

  async function callGemini(parts, expectJson) {
    const key = getGeminiKey();
    if (!key) throw new Error('Gemini API anahtarı girilmemiş.');
    const model = state.settings.geminiModel || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
    const body = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.45,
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

  /* ---------- Local Smart Fallback Engines ---------- */
  function generateLocalCombo(promptText, dateIso) {
    const clean = state.items.filter((x) => x.Durum === 'Aktif');
    if (!clean.length) return { title: 'Temiz Parça Yok', itemIds: [], reason: 'Dolabınızda aktif ve temiz kıyafet bulunamadı.' };

    const p = String(promptText || '').toLowerCase();
    const w = state.weather && state.weather.daily && state.weather.daily[dateIso];
    const temp = w ? Math.round((w.max + w.min) / 2) : (state.weather?.current?.temp ?? 15);
    const wantFormal = /toplant|iş|ofis|müşteri|şık|yemek|davet|janti/.test(p);
    const wantSport = /spor|rahat|yürüyüş|kahve|hafta sonu|jogger/.test(p);

    const pickBest = (cat) => {
      const pool = clean.filter((i) => i.Kategori === cat);
      if (!pool.length) return null;
      pool.sort((a, b) => {
        let sa = 0, sb = 0;
        if (wantFormal) {
          if (a.Tarz === 'İş' || a.Tarz === 'Şık') sa += 4;
          if (b.Tarz === 'İş' || b.Tarz === 'Şık') sb += 4;
        } else if (wantSport) {
          if (a.Tarz === 'Spor' || a.Tarz === 'Günlük') sa += 4;
          if (b.Tarz === 'Spor' || b.Tarz === 'Günlük') sb += 4;
        }
        if (temp <= 14) {
          if (a.Mevsim === 'Kış') sa += 3;
          if (b.Mevsim === 'Kış') sb += 3;
        } else if (temp >= 23) {
          if (a.Mevsim === 'Yaz') sa += 3;
          if (b.Mevsim === 'Yaz') sb += 3;
        }
        // Slight preference for matching mentioned colors
        Object.keys(COLOR_HEX).forEach((c) => {
          if (p.includes(c.toLowerCase())) {
            if ((a.Renk || '').toLowerCase().includes(c.toLowerCase())) sa += 5;
            if ((b.Renk || '').toLowerCase().includes(c.toLowerCase())) sb += 5;
          }
        });
        return sb - sa;
      });
      return pool[0];
    };

    const chosen = [
      pickBest('Üst Giyim'),
      pickBest('Alt Giyim'),
      temp <= 19 || wantFormal ? pickBest('Dış Giyim') : null,
      pickBest('Ayakkabı'),
      pickBest('Aksesuar')
    ].filter(Boolean);

    return {
      title: wantFormal ? 'Janti İş & Etkinlik Kombini' : (wantSport ? 'Rahat Spor-Şık Kombin' : 'Günün Dengeli Kombini'),
      itemIds: chosen.map((x) => x.ID),
      reason: `Yerel akıllı motor (${temp}°C ve ${wantFormal ? 'şık/iş' : (wantSport ? 'spor/günlük' : 'dengeli')} tercihiniz için ${chosen.length} aktif & temiz parça eşleştirildi). Gemini API anahtarı ekleyerek çok daha derin stil yorumları alabilirsiniz.`,
      eventName: wantFormal ? 'İş / Akşam Kombini' : 'Günlük Kombin'
    };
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
      const colorOk = isNeutral || neutrals.some((n) => ic.includes(n));
      return styleOk && colorOk;
    });

    const dupCount = active.filter((i) => i.Kategori === candidate.Kategori && String(i.Renk || '').toLowerCase() === candColor).length;
    let score = 62 + (isNeutral ? 16 : 6) + Math.min(18, matched.length * 3) - dupCount * 12;
    score = Math.max(25, Math.min(97, Math.round(score)));
    const combos = Math.max(1, Math.min(matched.length + 1, 8));

    return {
      score,
      verdict: score >= 82 ? 'Kesinlikle Alınabilir' : (score >= 65 ? 'İyi Uyum — Düşünülebilir' : 'Tekrar / Uyum Riski'),
      combos,
      matchedIds: matched.slice(0, 6).map((x) => x.ID),
      summary: `Bu parça dolabındaki ${matched.slice(0, 3).map((x) => x['Adı']).join(', ') || 'mevcut parçalar'} ile yaklaşık ${combos} farklı kombin çıkarır.`,
      advice: dupCount > 0
        ? `Dolabınızda aynı kategori ve renkte ${dupCount} benzer parça zaten var; farklı bir ton daha çok çeşitlilik sağlar.`
        : `${candidate.Renk || 'Bu ton'}, mevcut ${candidate.Tarz.toLowerCase()} ağırlıklı gardırobunuzla zahmetsizce eşleşiyor.`
    };
  }

  /* ---------- Views & Navigation ---------- */
  const VIEW_TITLES = {
    dashboard: 'Gardırop Özeti',
    wardrobe: 'Dolabım',
    calendar: 'Haftalık Takvim',
    ai: 'Stil AI Asistanı',
    settings: 'Ayarlar'
  };

  function switchView(viewName) {
    state.activeView = viewName;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    const target = $('view-' + viewName);
    if (target) target.classList.add('active');

    document.querySelectorAll('.nav-btn, .bnav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === viewName);
    });
    if ($('topbar-subtitle')) $('topbar-subtitle').textContent = VIEW_TITLES[viewName] || 'Kılık';
    const fab = $('fab-add-item');
    if (fab) fab.classList.toggle('hidden', viewName !== 'wardrobe');

    if (viewName === 'dashboard') renderDashboard();
    if (viewName === 'wardrobe') renderWardrobe();
    if (viewName === 'calendar') renderCalendar();
    if (viewName === 'ai') renderAiView();
    if (viewName === 'settings') renderSettings();
  }

  /* ---------- Render All ---------- */
  function renderAll() {
    renderWeatherUI();
    renderDashboard();
    renderWardrobe();
    renderCalendar();
    renderAiView();
    renderSettings();
    updateSyncBadges(state.isGasConnected);
  }

  /* ---------- Render: Dashboard ---------- */
  function renderDashboard() {
    const activeAll = state.items.filter((i) => !isArchive(i.Durum));
    const cleanCount = state.items.filter((i) => i.Durum === 'Aktif').length;
    const dirtyCount = state.items.filter((i) => i.Durum === 'Kirlide').length;
    const archiveCount = state.items.filter((i) => isArchive(i.Durum)).length;

    // Today's Outfit Card
    const today = todayIso();
    const todayD = parseIso(today);
    if ($('dash-today-date')) {
      $('dash-today-date').textContent = `${todayD.getDate()} ${TR_MONTHS[todayD.getMonth()]} ${TR_DAYS[todayD.getDay()]}`;
    }
    const todayPlans = state.plans.filter((p) => p.Tarih === today);
    const todayBox = $('dash-today-outfit');
    if (todayBox) {
      if (!todayPlans.length) {
        todayBox.innerHTML = `<p class="muted-small mb-12">Bugün için henüz kombin planlanmadı.</p>
          <button class="btn btn-sm btn-silver" type="button" id="dash-quick-plan">+ Bugüne Kombin Planla</button>`;
        const qBtn = $('dash-quick-plan');
        if (qBtn) qBtn.onclick = () => openPlanModal({ date: today, slot: 'Ana Kombin' });
      } else {
        const plan = todayPlans[0];
        const pcs = (plan.Kiyafet_ID_Listesi || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
        todayBox.innerHTML = `
          <div class="muted-small mb-12">${escapeHtml(plan.Etkinlik_Adi || plan.Zaman_Dilimi)} ${plan.Giyildi_Mi ? '<span class="badge badge-ok">Giyildi ✓</span>' : ''}</div>
          <div class="today-thumbs">
            ${pcs.map((p) => `<div class="today-thumb"><img src="${itemImage(p)}" alt="${escapeHtml(p['Adı'])}"><span>${escapeHtml(p['Adı'])}</span></div>`).join('')}
          </div>
          <div class="btn-group mt-16">
            <button class="btn btn-sm btn-silver" type="button" id="dash-today-mq">Manken Üzerinde Gör</button>
            ${!plan.Giyildi_Mi ? `<button class="btn btn-sm btn-primary" type="button" id="dash-today-worn">Giyildi ✓</button>` : ''}
          </div>`;
        if ($('dash-today-mq')) $('dash-today-mq').onclick = () => openMannequinModal(plan.Plan_ID, pcs.map((x) => x.ID), plan.Etkinlik_Adi || 'Bugünün Kılığı');
        if ($('dash-today-worn')) $('dash-today-worn').onclick = () => openWornModal(plan.Plan_ID);
      }
    }

    // KPIs
    const kpiBox = $('dash-kpis');
    if (kpiBox) {
      kpiBox.innerHTML = `
        <div class="kpi-card"><div class="kpi-label">Aktif Parça</div><div class="kpi-value">${activeAll.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">Temiz / Hazır</div><div class="kpi-value" style="color:var(--ok)">${cleanCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">Kirlide</div><div class="kpi-value" style="color:var(--warn)">${dirtyCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">Eskiler (Arşiv)</div><div class="kpi-value" style="color:var(--muted)">${archiveCount}</div></div>
      `;
    }

    // Category distribution bars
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

    // Top 5 Most Worn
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
      topBox.querySelectorAll('[data-detail-id]').forEach((el) => {
        el.onclick = () => openDetailModal(el.dataset.detailId);
      });
    }

    // 90+ Days Unworn Alert
    const unworn = activeAll.filter((item) => Number(item.Giyilme_Sayisi || 0) === 0 && daysSince(item.Alinma_Tarihi) >= 90);
    if ($('dash-unworn-count')) $('dash-unworn-count').textContent = `${unworn.length} parça`;
    const unwornBox = $('dash-unworn-list');
    if (unwornBox) {
      unwornBox.innerHTML = unworn.length
        ? unworn.map((item) => `
          <div class="unworn-item">
            <img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}">
            <div class="mini-item-info">
              <div class="mini-item-name">${escapeHtml(item['Adı'])}</div>
              <div class="mini-item-meta">${daysSince(item.Alinma_Tarihi)} gündür giyilmedi · Eskilere ayırmayı düşün</div>
            </div>
            <button class="btn btn-sm btn-ghost" data-archive-id="${escapeHtml(item.ID)}" type="button">Arşivle</button>
          </div>`).join('')
        : '<p class="muted-small">Harika! 90+ gündür hiç giyilmeyen aktif parçanız yok.</p>';
      unwornBox.querySelectorAll('[data-archive-id]').forEach((btn) => {
        btn.onclick = () => changeItemStatus(btn.dataset.archiveId, 'Eskiler');
      });
    }
  }

  /* ---------- Render: Wardrobe ---------- */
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

    grid.querySelectorAll('[data-item-id]').forEach((card) => {
      card.onclick = () => openDetailModal(card.dataset.itemId);
    });
  }

  /* ---------- Render: Weekly Calendar ---------- */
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
              ${plan.Giyildi_Mi ? '<span class="badge badge-ok">Giyildi</span>' : `<span class="badge">${isExtra ? 'Ek Etkinlik' : 'Ana Kombin'}</span>`}
            </div>
            <div class="plan-slot-thumbs">
              ${pcs.length ? pcs.map((p) => `<img src="${itemImage(p)}" title="${escapeHtml(p['Adı'])}" alt="${escapeHtml(p['Adı'])}">`).join('') : '<span class="muted-small">Parça seçilmemiş</span>'}
            </div>
            <div class="plan-slot-actions">
              ${!plan.Giyildi_Mi ? `<button class="btn btn-sm btn-primary" data-act="worn" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Giyildi ✓</button>` : ''}
              <button class="btn btn-sm btn-silver" data-act="mq" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Manken Gör</button>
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

    wrap.querySelectorAll('[data-add-plan]').forEach((btn) => {
      btn.onclick = () => openPlanModal({ date: btn.dataset.addPlan, slot: btn.dataset.slot });
    });
    wrap.querySelectorAll('[data-act]').forEach((btn) => {
      const planId = btn.dataset.plan;
      const act = btn.dataset.act;
      btn.onclick = () => {
        if (act === 'worn') openWornModal(planId);
        if (act === 'edit') openPlanModal({ planId });
        if (act === 'del') deletePlan(planId);
        if (act === 'mq') {
          const plan = state.plans.find((p) => p.Plan_ID === planId);
          if (plan) openMannequinModal(plan.Plan_ID, plan.Kiyafet_ID_Listesi || [], plan.Etkinlik_Adi || `${plan.Tarih} Kombini`);
        }
      };
    });
  }

  /* ---------- Render: AI View ---------- */
  function renderAiView() {
    const ind = $('ai-mode-indicator');
    if (ind) {
      ind.innerHTML = getGeminiKey()
        ? `● Gemini API aktif (<strong>${escapeHtml(state.settings.geminiModel)}</strong>) · Boy: ${escapeHtml(state.settings.Boy || 183)} cm`
        : '○ Gemini API anahtarı girilmemiş — Akıllı yerel öneri motoru &amp; HTML5 Canvas Manken aktif.';
    }
    if ($('mq-height-badge')) $('mq-height-badge').textContent = `${state.settings.Boy || 183} cm`;
    if ($('ai-combo-date') && !$('ai-combo-date').value) $('ai-combo-date').value = addDays(todayIso(), 1);

    // Populate shopping category select once
    const shopCat = $('shop-cat');
    if (shopCat && !shopCat.children.length) {
      shopCat.innerHTML = Object.keys(CATEGORIES).map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    }

    // Populate mannequin picker
    const mqPicker = $('mq-piece-picker');
    if (mqPicker) {
      const actives = state.items.filter((i) => !isArchive(i.Durum));
      if (!state.selectedMqItemIds.size && actives.length) {
        actives.slice(0, 4).forEach((i) => state.selectedMqItemIds.add(i.ID));
      }
      mqPicker.innerHTML = actives.map((item) => `
        <div class="mq-pick-card ${state.selectedMqItemIds.has(item.ID) ? 'selected' : ''}" data-mq-id="${escapeHtml(item.ID)}">
          <img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}">
          <span>${escapeHtml(item['Adı'])}</span>
        </div>`).join('');
      mqPicker.querySelectorAll('[data-mq-id]').forEach((card) => {
        card.onclick = () => {
          const id = card.dataset.mqId;
          if (state.selectedMqItemIds.has(id)) state.selectedMqItemIds.delete(id);
          else state.selectedMqItemIds.add(id);
          card.classList.toggle('selected');
          renderMannequinCanvas($('ai-mannequin-canvas'), [...state.selectedMqItemIds], 'Kılık Studio Kombini');
        };
      });
    }

    if ($('ai-mannequin-canvas')) {
      renderMannequinCanvas($('ai-mannequin-canvas'), [...state.selectedMqItemIds], 'Kılık Studio Kombini');
    }
  }

  /* ---------- Render: Settings ---------- */
  function renderSettings() {
    if ($('set-gas-url')) $('set-gas-url').value = state.settings.gasUrl || '';
    if ($('set-gemini-key')) $('set-gemini-key').value = state.settings.Gemini_API_Anahtari || '';
    if ($('set-gemini-model')) $('set-gemini-model').value = state.settings.geminiModel || 'gemini-2.5-flash';
    if ($('set-city')) $('set-city').value = state.settings.Sehir || 'İstanbul/Sultanbeyli';
    if ($('set-height')) $('set-height').value = state.settings.Boy || '183';
    if ($('set-theme')) $('set-theme').value = state.settings.Tema || 'Koyu';
  }

  /* ---------- Item CRUD & Modals ---------- */
  function openModal(id) {
    const el = $(id);
    if (el) el.classList.remove('hidden');
  }
  function closeModal(id) {
    const el = $(id);
    if (el) el.classList.add('hidden');
  }

  function populateSubcategories(cat, selectedSub) {
    const subSel = $('item-subcategory');
    if (!subSel) return;
    const subs = CATEGORIES[cat] || ['Diğer'];
    subSel.innerHTML = subs.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
    if (selectedSub && subs.includes(selectedSub)) subSel.value = selectedSub;
  }

  function openItemModal(editItem, prefill) {
    state.pendingItemImage = null;
    $('item-img-preview').classList.add('hidden');
    $('item-upload-placeholder').classList.remove('hidden');
    $('item-compress-info').textContent = 'Otomatik boyutlandırma (max 900px, kota dostu)';

    const catSel = $('item-category');
    if (!catSel.children.length) {
      catSel.innerHTML = Object.keys(CATEGORIES).map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    }
    const swBox = $('item-color-swatches');
    if (!swBox.children.length) {
      swBox.innerHTML = Object.entries(COLOR_HEX).map(([name, hex]) => `<button type="button" class="swatch" style="background:${hex}" title="${escapeHtml(name)}" data-color="${escapeHtml(name)}"></button>`).join('');
      swBox.querySelectorAll('.swatch').forEach((s) => {
        s.onclick = () => { $('item-color').value = s.dataset.color; };
      });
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
    $('item-price').value = src.Fiyat !== undefined && src.Fiyat !== '' ? src.Fiyat : '';
    $('item-date').value = src.Alinma_Tarihi || todayIso();
    $('item-src-url').value = src.Kaynak_Link || '';
    $('item-ai-tags').value = src.AI_Etiketleri || '';
    $('item-notes').value = src.Notlar || '';

    if (src.Gorsel_URL) {
      $('item-img-preview').src = src.Gorsel_URL;
      $('item-img-preview').classList.remove('hidden');
      $('item-upload-placeholder').classList.add('hidden');
    }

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
          <span class="badge ${archived ? '' : (dirty ? 'badge-warn' : 'badge-ok')}">${escapeHtml(item.Durum === 'Aktif' ? 'Aktif / Temiz' : item.Durum)}</span>
          <span class="badge badge-gold">${Number(item.Giyilme_Sayisi || 0)} kez giyildi</span>
        </div>
        <div class="detail-meta-grid">
          <div class="detail-kv"><small>Kategori</small><strong>${escapeHtml(item.Kategori)} / ${escapeHtml(item.Alt_Kategori || '—')}</strong></div>
          <div class="detail-kv"><small>Renk</small><strong>${escapeHtml(item.Renk || '—')}</strong></div>
          <div class="detail-kv"><small>Mevsim / Tarz</small><strong>${escapeHtml(item.Mevsim)} · ${escapeHtml(item.Tarz)}</strong></div>
          <div class="detail-kv"><small>Fiyat / Tarih</small><strong>${item.Fiyat ? item.Fiyat + ' ₺' : '—'} · ${escapeHtml(item.Alinma_Tarihi || '—')}</strong></div>
        </div>
        ${item.AI_Etiketleri ? `<div class="muted-small"><strong>Etiketler:</strong> ${escapeHtml(item.AI_Etiketleri)}</div>` : ''}
        ${item.Notlar ? `<div class="muted-small"><strong>Notlar:</strong> ${escapeHtml(item.Notlar)}</div>` : ''}
        ${item.Kaynak_Link ? `<a href="${escapeHtml(item.Kaynak_Link)}" target="_blank" rel="noopener" class="btn btn-sm btn-ghost">Ürün Linkini Aç ↗</a>` : ''}
        <div class="btn-group mt-8">
          ${!archived ? `<button class="btn btn-sm btn-silver" id="det-toggle-dirty" type="button">${dirty ? 'Temiz Olarak İşaretle' : 'Kirlide İşaretle'}</button>` : ''}
          <button class="btn btn-sm ${archived ? 'btn-primary' : 'btn-danger-ghost'}" id="det-toggle-archive" type="button">${archived ? 'Aktife Geri Al' : 'Eskilere Taşı'}</button>
          <button class="btn btn-sm btn-ghost" id="det-edit" type="button">Düzenle</button>
        </div>
      </div>`;

    if ($('det-toggle-dirty')) {
      $('det-toggle-dirty').onclick = () => {
        changeItemStatus(item.ID, dirty ? 'Aktif' : 'Kirlide');
        closeModal('modal-detail');
      };
    }
    $('det-toggle-archive').onclick = () => {
      changeItemStatus(item.ID, archived ? 'Aktif' : 'Eskiler');
      closeModal('modal-detail');
    };
    $('det-edit').onclick = () => {
      closeModal('modal-detail');
      openItemModal(item);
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
      try {
        await gasPost({ action: 'updateItem', item: { ID: itemId, Durum: newStatus } });
      } catch (err) {
        toast('Yerelde güncellendi, Drive senkronizasyonu bekleyebilir.', 'err');
      }
    }
  }

  async function handleItemSubmit(e) {
    e.preventDefault();
    const editId = $('item-id').value;
    const existing = editId ? state.items.find((i) => i.ID === editId) : null;
    const record = {
      ID: editId || generateId('KLK'),
      'Adı': $('item-name').value.trim(),
      Kategori: $('item-category').value,
      Alt_Kategori: $('item-subcategory').value,
      Renk: $('item-color').value.trim(),
      Mevsim: $('item-season').value,
      Tarz: $('item-style').value,
      Durum: $('item-status').value,
      Gorsel_URL: state.pendingItemImage ? state.pendingItemImage.dataUrl : (existing ? existing.Gorsel_URL : ''),
      Kaynak_Link: $('item-src-url').value.trim(),
      Fiyat: $('item-price').value ? Number($('item-price').value) : '',
      Alinma_Tarihi: $('item-date').value || todayIso(),
      Giyilme_Sayisi: existing ? Number(existing.Giyilme_Sayisi || 0) : 0,
      Notlar: $('item-notes').value.trim(),
      AI_Etiketleri: $('item-ai-tags').value.trim()
    };

    const btn = $('btn-item-save');
    btn.disabled = true;
    btn.textContent = 'Kaydediliyor...';

    try {
      if (state.settings.gasUrl) {
        const res = await gasPost({
          action: existing ? 'updateItem' : 'addItem',
          item: { ...record, Gorsel_URL: state.pendingItemImage ? '' : record.Gorsel_URL },
          imageBase64: state.pendingItemImage ? state.pendingItemImage.base64 : undefined,
          imageMime: state.pendingItemImage ? state.pendingItemImage.mime : undefined
        });
        if (res.ok && res.item) {
          record.Gorsel_URL = res.item.Gorsel_URL || record.Gorsel_URL;
        }
      }

      if (existing) {
        const idx = state.items.findIndex((x) => x.ID === existing.ID);
        state.items[idx] = record;
      } else {
        state.items.unshift(record);
      }
      saveLocal();
      closeModal('modal-item');
      renderAll();
      toast(existing ? 'Kıyafet güncellendi.' : 'Kıyafet gardıroba eklendi.', 'ok');
    } catch (err) {
      if (existing) {
        const idx = state.items.findIndex((x) => x.ID === existing.ID);
        state.items[idx] = record;
      } else {
        state.items.unshift(record);
      }
      saveLocal();
      closeModal('modal-item');
      renderAll();
      toast('Yerelde kaydedildi (Drive hatası: ' + err.message + ')', 'err');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Kaydet';
    }
  }

  /* ---------- Fetch URL Metadata (CORS via GAS Proxy) ---------- */
  async function fetchProductMeta(url) {
    if (!url || !/^https?:\/\//i.test(url)) {
      toast('Lütfen geçerli bir http/https linki girin.', 'err');
      return null;
    }
    if (state.settings.gasUrl) {
      try {
        const res = await gasGet({ action: 'fetchUrlMeta', url });
        if (res && res.ok) return res;
        toast(res.error || 'Site bilgisi alınamadı.', 'err');
      } catch (err) {
        toast('Link okuma proxy hatası: ' + err.message, 'err');
      }
    } else {
      toast('Otomatik link okuma için Ayarlar > Apps Script URL bağlayın veya bilgileri manuel girin.', 'err');
    }
    return null;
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
                <img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}">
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
    const ids = [...state.selectedPlanItemIds];
    if (!ids.length) {
      toast('Lütfen en az bir kıyafet seçin.', 'err');
      return;
    }
    const existingId = $('plan-id').value;
    const existing = existingId ? state.plans.find((p) => p.Plan_ID === existingId) : null;
    const w = state.weather && state.weather.daily && state.weather.daily[dateIso];
    const plan = {
      Plan_ID: existingId || generateId('PLN'),
      Tarih: dateIso,
      Gun_Adi: TR_DAYS[parseIso(dateIso).getDay()],
      Zaman_Dilimi: $('plan-slot').value,
      Etkinlik_Adi: $('plan-event-name').value.trim() || ($('plan-slot').value === 'Ana Kombin' ? 'Günlük Kombin' : 'Ek Etkinlik'),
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
      try { await gasPost({ action: 'savePlan', plan }); } catch (err) { toast('Drive plan senkronizasyon hatası.', 'err'); }
    }
  }

  async function deletePlan(planId) {
    state.plans = state.plans.filter((p) => p.Plan_ID !== planId);
    saveLocal();
    renderCalendar();
    renderDashboard();
    toast('Kombin silindi.');
    if (state.settings.gasUrl) {
      try { await gasPost({ action: 'deletePlan', planId }); } catch (err) {}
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
      try { await gasPost({ action: 'markPlanWorn', planId: plan.Plan_ID, dirtyItemIds: dirtyIds }); } catch (err) {}
    }
  }

  /* ---------- AI Flows: Auto-Tag, Combo, Shopping Scorer ---------- */
  async function runAiAutoTag() {
    if (!state.pendingItemImage) {
      toast('Önce bir kıyafet fotoğrafı yükleyin.', 'err');
      return;
    }
    if (!getGeminiKey()) {
      toast('AI etiketleme için Ayarlar ekranından Gemini API anahtarınızı girin.', 'err');
      return;
    }
    const btn = $('btn-item-ai-tag');
    btn.disabled = true;
    btn.textContent = 'Analiz...';
    try {
      const json = await callGemini([
        { inline_data: { mime_type: state.pendingItemImage.mime, data: state.pendingItemImage.base64 } },
        { text: `Bu kıyafet fotoğrafını analiz et ve SADECE şu JSON şemasını döndür: {"name":"kısa Türkçe ad","category":"Üst Giyim|Alt Giyim|Dış Giyim|Ayakkabı|Aksesuar","subCategory":"uygun alt kategori","color":"Türkçe renk","season":"Yaz|Kış|Mevsimlik","style":"Günlük|Spor|Şık|İş","tags":"virgülle 3-5 etiket"}` }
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
      toast('Fotoğraf AI ile etiketlendi!', 'ok');
    } catch (err) {
      toast('AI etiketleme hatası: ' + err.message, 'err');
    } finally {
      btn.disabled = false;
      btn.textContent = 'AI Etiketle';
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
      if (getGeminiKey() && cleanItems.length > 0) {
        const catalog = cleanItems.map((i) => ({ id: i.ID, ad: i['Adı'], kat: i.Kategori, alt: i.Alt_Kategori, renk: i.Renk, mevsim: i.Mevsim, tarz: i.Tarz }));
        const ai = await callGemini([
          { text: `Kullanıcı 183 cm erkek. İstek: "${prompt}". Hava durumu: ${w ? w.max + '°C / ' + w.min + '°C' : 'Bilinmiyor'}. SADECE aşağıdaki AKTİF & TEMİZ dolap parçalarından kombin seç ve şu JSON formatını döndür: {"title":"Kombin başlığı","eventName":"Kısa etkinlik adı","itemIds":["ID1","ID2"],"reason":"Neden bu kombin seçildi (Türkçe)"}. Dolap: ${JSON.stringify(catalog)}` }
        ], true);
        const validIds = (ai.itemIds || []).filter((id) => cleanItems.some((c) => c.ID === id));
        if (validIds.length >= 2) {
          result = { title: ai.title || 'AI Stil Önerisi', eventName: ai.eventName || 'AI Kombini', itemIds: validIds, reason: ai.reason || '' };
        }
      }
      if (!result) result = generateLocalCombo(prompt, dateIso);
    } catch (err) {
      toast('Gemini yanıt vermedi, yerel stil motoru kullanıldı.', 'err');
      result = generateLocalCombo(prompt, dateIso);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Kombin Oluştur';
    }

    state.lastAiCombo = { ...result, dateIso, slot };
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
          <button class="btn btn-silver" id="btn-mq-ai-combo" type="button">Manken Üzerinde Gör</button>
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
      Fiyat: $('shop-price').value ? Number($('shop-price').value) : '',
      Kaynak_Link: $('shop-url').value.trim()
    };
    const btn = $('btn-shop-score');
    btn.disabled = true;
    btn.textContent = 'Analiz ediliyor...';

    let result;
    const active = state.items.filter((i) => !isArchive(i.Durum));
    try {
      if (getGeminiKey() && active.length > 0) {
        const catalog = active.map((i) => ({ id: i.ID, ad: i['Adı'], kat: i.Kategori, renk: i.Renk, tarz: i.Tarz }));
        const parts = [];
        if (state.pendingShopImage) {
          parts.push({ inline_data: { mime_type: state.pendingShopImage.mime, data: state.pendingShopImage.base64 } });
        }
        parts.push({
          text: `Sen kıdemli erkek stil danışmanısın. Kullanıcı 183 cm boyunda. Aday ürün: ${JSON.stringify(candidate)}. Mevcut aktif dolap: ${JSON.stringify(catalog)}. 100 üzerinden uyum puanı ver ve SADECE şu JSON'u döndür: {"score":85,"verdict":"kısa hüküm","combos":4,"matchedIds":["ID1","ID2"],"summary":"Bu parça dolabındaki X, Y, Z parçalarıyla ... farklı kombin çıkarır.","advice":"Kısa stil ve alışveriş tavsiyesi"}`
        });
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
          <div class="score-ring" style="background:conic-gradient(${color} ${result.score * 3.6}deg, rgba(255,255,255,0.08) 0)">
            <span style="color:${color}">${result.score}</span>
          </div>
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

    $('btn-shop-buy-add').onclick = () => {
      openItemModal(null, {
        ...candidate,
        Gorsel_URL: state.pendingShopImage ? state.pendingShopImage.dataUrl : ''
      });
    };
  }

  /* ---------- HTML5 Canvas 183 cm Editorial Lookbook Engine ---------- */
  function loadImageForCanvas(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function renderMannequinCanvas(canvas, itemIds, titleText) {
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const heightCm = Number(state.settings.Boy || 183);

    // 1. Dark editorial studio background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#12141a');
    bg.addColorStop(0.55, '#0b0c10');
    bg.addColorStop(1, '#07080a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle hairline architectural frame
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    // Header
    ctx.fillStyle = '#d4af37';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('KILIK ATELIER  •  SANAL MANKEN', 58, 76);

    ctx.fillStyle = '#f5f6f8';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText((titleText || 'Kombin Panosu').slice(0, 34), 58, 120);

    ctx.fillStyle = '#8b92a1';
    ctx.font = '500 18px sans-serif';
    ctx.fillText(`Oran: ${heightCm} cm Erkek Silüeti  •  ${state.settings.Sehir || 'İstanbul'}`, 58, 152);

    // Items grouped by role
    const pcs = (itemIds || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    const outer = pcs.find((p) => p.Kategori === 'Dış Giyim');
    const top = pcs.find((p) => p.Kategori === 'Üst Giyim');
    const bottom = pcs.find((p) => p.Kategori === 'Alt Giyim');
    const shoe = pcs.find((p) => p.Kategori === 'Ayakkabı');

    // 2. Center tailored 183 cm male silhouette
    const cx = 310;
    // Spotlight glow
    const spot = ctx.createRadialGradient(cx, 560, 40, cx, 560, 320);
    spot.addColorStop(0, 'rgba(255,255,255,0.08)');
    spot.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 180, 620, 860);

    // Head & neck
    ctx.fillStyle = '#252932';
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, 255, 36, 46, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillRect(cx - 14, 298, 28, 28);

    // Torso (Top)
    ctx.fillStyle = top ? colorToHex(top.Renk) : '#2e333e';
    ctx.beginPath();
    ctx.moveTo(cx - 88, 342);
    ctx.lineTo(cx + 88, 342);
    ctx.lineTo(cx + 72, 608);
    ctx.lineTo(cx - 72, 608);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Arms & Jacket / Outerwear overlay
    if (outer) {
      ctx.fillStyle = colorToHex(outer.Renk);
      ctx.beginPath();
      ctx.moveTo(cx - 102, 336);
      ctx.lineTo(cx - 26, 336);
      ctx.lineTo(cx - 16, 628);
      ctx.lineTo(cx - 98, 624);
      ctx.lineTo(cx - 122, 616);
      ctx.lineTo(cx - 134, 386);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + 102, 336);
      ctx.lineTo(cx + 26, 336);
      ctx.lineTo(cx + 16, 628);
      ctx.lineTo(cx + 98, 624);
      ctx.lineTo(cx + 122, 616);
      ctx.lineTo(cx + 134, 386);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = top ? colorToHex(top.Renk) : '#2a2e38';
      ctx.beginPath(); ctx.roundRect(cx - 122, 344, 34, 240, 14); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(cx + 88, 344, 34, 240, 14); ctx.fill(); ctx.stroke();
    }

    // Legs (Bottom)
    ctx.fillStyle = bottom ? colorToHex(bottom.Renk) : '#1f232b';
    ctx.beginPath();
    ctx.moveTo(cx - 70, 612);
    ctx.lineTo(cx + 70, 612);
    ctx.lineTo(cx + 58, 976);
    ctx.lineTo(cx + 12, 976);
    ctx.lineTo(cx, 720);
    ctx.lineTo(cx - 12, 976);
    ctx.lineTo(cx - 58, 976);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Shoes
    ctx.fillStyle = shoe ? colorToHex(shoe.Renk) : '#15171c';
    ctx.beginPath(); ctx.roundRect(cx - 64, 980, 56, 26, 9); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(cx + 8, 980, 56, 26, 9); ctx.fill(); ctx.stroke();

    // Ground shadow & height ruler
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(cx, 1014, 104, 12, 0, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = 'rgba(212,175,55,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(92, 209); ctx.lineTo(92, 1006); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(82, 209); ctx.lineTo(102, 209); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(82, 1006); ctx.lineTo(102, 1006); ctx.stroke();
    ctx.fillStyle = '#d4af37';
    ctx.font = '600 15px sans-serif';
    ctx.fillText(`${heightCm} cm`, 62, 614);

    // 3. Right column framed garment cards with callout lines
    const cardX = 560;
    const cardW = 280;
    const cardH = 152;
    const gap = 18;
    const displayPcs = pcs.slice(0, 5);
    const startY = 196;

    for (let i = 0; i < displayPcs.length; i++) {
      const p = displayPcs[i];
      const y = startY + i * (cardH + gap);

      // Callout line
      ctx.strokeStyle = 'rgba(226,230,238,0.26)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx + 76, Math.min(980, Math.max(290, 380 + i * 145)));
      ctx.lineTo(cardX - 6, y + cardH / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Card
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(cardX, y, cardW, cardH, 16); ctx.fill(); ctx.stroke();

      const img = await loadImageForCanvas(itemImage(p));
      if (img) {
        ctx.save();
        ctx.beginPath(); ctx.roundRect(cardX + 12, y + 12, 104, 128, 10); ctx.clip();
        ctx.drawImage(img, cardX + 12, y + 12, 104, 128);
        ctx.restore();
      }
      ctx.fillStyle = '#d4af37';
      ctx.font = '600 13px sans-serif';
      ctx.fillText(p.Kategori.toUpperCase(), cardX + 130, y + 40);
      ctx.fillStyle = '#f5f6f8';
      ctx.font = '600 16px sans-serif';
      const line1 = (p['Adı'] || '').slice(0, 16);
      const line2 = (p['Adı'] || '').slice(16, 32);
      ctx.fillText(line1, cardX + 130, y + 68);
      if (line2) ctx.fillText(line2, cardX + 130, y + 90);

      // Color swatch
      ctx.fillStyle = colorToHex(p.Renk);
      ctx.beginPath(); ctx.arc(cardX + 138, y + 120, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.stroke();
      ctx.fillStyle = '#a1a7b3';
      ctx.font = '500 14px sans-serif';
      ctx.fillText(p.Renk || '—', cardX + 154, y + 125);
    }

    // Color palette strip & footer
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath(); ctx.moveTo(58, H - 96); ctx.lineTo(W - 58, H - 96); ctx.stroke();

    pcs.forEach((p, idx) => {
      ctx.fillStyle = colorToHex(p.Renk);
      ctx.beginPath(); ctx.arc(72 + idx * 32, H - 62, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.stroke();
    });

    ctx.fillStyle = '#8b92a1';
    ctx.font = '600 16px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`KILIK • ${heightCm} CM LOOKBOOK`, W - 58, H - 56);
    ctx.textAlign = 'left';

    const dataUrl = canvas.toDataURL('image/png');
    return dataUrl;
  }

  async function tryAiMannequinImage(itemIds, canvasEl, imgEl, loadingEl) {
    if (!getGeminiKey()) {
      toast('AI görsel üretimi için Gemini API anahtarı gerekli. Canvas lookbook hazır!', 'err');
      return null;
    }
    const pcs = itemIds.map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    const desc = pcs.map((p) => `${p.Renk} ${p.Alt_Kategori || p.Kategori} (${p['Adı']})`).join(', ');
    const prompt = `Full-body minimalist high-fashion editorial studio photo of a ${state.settings.Boy || 183}cm tall fit Turkish man wearing: ${desc}. Dark matte anthracite studio background, soft crisp lighting, ultra-clean realistic tailoring, no text, no watermarks.`;

    loadingEl.classList.remove('hidden');
    try {
      const key = getGeminiKey();
      const url = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: '3:4' } })
      });
      const data = await res.json();
      const b64 = data?.predictions?.[0]?.bytesBase64Encoded;
      if (!b64) throw new Error('API anahtarınız Imagen görsel üretimini desteklemiyor; Canvas lookbook kullanılıyor.');
      const dataUrl = `data:image/png;base64,${b64}`;
      imgEl.src = dataUrl;
      imgEl.classList.remove('hidden');
      canvasEl.classList.add('hidden');
      toast('AI sanal manken görseli oluşturuldu!', 'ok');
      return dataUrl;
    } catch (err) {
      toast(err.message, 'err');
      imgEl.classList.add('hidden');
      canvasEl.classList.remove('hidden');
      return null;
    } finally {
      loadingEl.classList.add('hidden');
    }
  }

  async function saveMannequinToDrive(dataUrl, planId) {
    if (!dataUrl) return;
    if (!state.settings.gasUrl) {
      toast('Drive kaydı için Ayarlar > Apps Script URL girin. PNG olarak indirebilirsiniz.', 'err');
      return;
    }
    try {
      const base64 = dataUrl.split(',')[1];
      const res = await gasPost({
        action: 'saveMannequinImage',
        planId: planId || '',
        imageBase64: base64,
        imageMime: 'image/png',
        fileName: `kilik_manken_${todayIso()}_${Date.now()}`
      });
      if (res.ok) {
        if (planId) {
          const p = state.plans.find((x) => x.Plan_ID === planId);
          if (p) p.AI_Manken_Gorsel_URL = res.imageUrl;
          saveLocal();
        }
        toast('Manken görseli Drive (04_AI_Kombin_ve_Manken_Gorselleri) klasörüne kaydedildi!', 'ok');
      } else {
        throw new Error(res.error || 'Kayıt başarısız');
      }
    } catch (err) {
      toast('Drive kayıt hatası: ' + err.message, 'err');
    }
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
    $('modal-mq-title').textContent = title || `Manken Üzerinde Gör (${state.settings.Boy || 183} cm)`;
    $('modal-mannequin-img').classList.add('hidden');
    $('modal-mannequin-canvas').classList.remove('hidden');
    openModal('modal-mannequin');
    state.lastModalMqDataUrl = await renderMannequinCanvas($('modal-mannequin-canvas'), itemIds, title);
  }

  /* ---------- Event Wiring ---------- */
  function bindEvents() {
    // Navigation
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    if ($('btn-dash-open-calendar')) $('btn-dash-open-calendar').onclick = () => switchView('calendar');
    if ($('topbar-sync-btn')) $('topbar-sync-btn').onclick = () => (state.settings.gasUrl ? pullFromDrive(false) : switchView('settings'));

    // Close modals
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.onclick = () => closeModal(btn.dataset.close);
    });
    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => { if (e.target === bd) bd.classList.add('hidden'); });
    });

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

    // Add Item triggers
    $('btn-add-item-top').onclick = () => openItemModal(null);
    $('fab-add-item').onclick = () => openItemModal(null);
    $('item-category').addEventListener('change', (e) => populateSubcategories(e.target.value));
    $('form-item').addEventListener('submit', handleItemSubmit);

    // Item source tabs
    document.querySelectorAll('#item-source-tabs .seg-btn').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('#item-source-tabs .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        $('item-link-box').classList.toggle('hidden', btn.dataset.srctab !== 'link');
      };
    });

    // Item image upload & camera
    $('item-upload-zone').onclick = () => $('item-img-input').click();
    $('btn-item-gallery').onclick = () => $('item-img-input').click();
    $('btn-item-camera').onclick = () => $('item-camera-input').click();
    const handleFile = async (file, target) => {
      if (!file || !file.type.startsWith('image/')) return;
      try {
        const res = await compressImageFile(file);
        if (target === 'item') {
          state.pendingItemImage = res;
          $('item-img-preview').src = res.dataUrl;
          $('item-img-preview').classList.remove('hidden');
          $('item-upload-placeholder').classList.add('hidden');
          $('item-compress-info').textContent = `${res.w}×${res.h}px · ~${res.kb} KB sıkıştırıldı`;
        } else {
          state.pendingShopImage = res;
          $('shop-img-preview').src = res.dataUrl;
          $('shop-img-preview').classList.remove('hidden');
          $('shop-upload-placeholder').classList.add('hidden');
        }
      } catch (err) { toast(err.message, 'err'); }
    };
    $('item-img-input').onchange = (e) => handleFile(e.target.files[0], 'item');
    $('item-camera-input').onchange = (e) => handleFile(e.target.files[0], 'item');
    $('shop-upload-zone').onclick = () => $('shop-img-input').click();
    $('shop-img-input').onchange = (e) => handleFile(e.target.files[0], 'shop');

    // Clipboard paste (Ctrl+V screenshot)
    document.addEventListener('paste', (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const it of items) {
        if (it.type && it.type.startsWith('image/')) {
          const file = it.getAsFile();
          if (!$('modal-item').classList.contains('hidden')) handleFile(file, 'item');
          else if (state.activeView === 'ai' && $('ai-panel-shop').classList.contains('active')) handleFile(file, 'shop');
          break;
        }
      }
    });

    $('btn-item-fetch-meta').onclick = async () => {
      const meta = await fetchProductMeta($('item-src-url').value.trim());
      if (meta) {
        if (meta.title) $('item-name').value = meta.title;
        if (meta.price) $('item-price').value = meta.price;
        if (meta.image) {
          $('item-img-preview').src = meta.image;
          $('item-img-preview').classList.remove('hidden');
          $('item-upload-placeholder').classList.add('hidden');
        }
        toast('Ürün bilgileri getirildi!', 'ok');
      }
    };
    $('btn-item-ai-tag').onclick = runAiAutoTag;

    // Calendar navigation
    $('btn-week-prev').onclick = () => { state.weekOffset--; renderCalendar(); };
    $('btn-week-next').onclick = () => { state.weekOffset++; renderCalendar(); };
    $('btn-week-today').onclick = () => { state.weekOffset = 0; renderCalendar(); };
    $('btn-cal-ai-week').onclick = () => { switchView('ai'); };
    $('form-plan').addEventListener('submit', handlePlanSubmit);
    $('btn-plan-ai-fill').onclick = () => {
      const c = generateLocalCombo($('plan-event-name').value, $('plan-date').value);
      state.selectedPlanItemIds = new Set(c.itemIds);
      renderPlanPicker();
      toast('Aktif & temiz parçalardan öneri dolduruldu.', 'ok');
    };
    $('btn-confirm-worn').onclick = confirmWorn;

    // AI subtabs
    document.querySelectorAll('#ai-subtabs .seg-btn').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('#ai-subtabs .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.ai-panel').forEach((p) => p.classList.remove('active'));
        $('ai-panel-' + btn.dataset.aitab).classList.add('active');
        if (btn.dataset.aitab === 'mannequin') {
          renderMannequinCanvas($('ai-mannequin-canvas'), [...state.selectedMqItemIds], 'Kılık Studio Kombini').then((d) => { state.lastMqDataUrl = d; });
        }
      };
    });
    document.querySelectorAll('[data-prompt]').forEach((chip) => {
      chip.onclick = () => { $('ai-combo-prompt').value = chip.dataset.prompt; };
    });
    $('btn-ai-generate-combo').onclick = runAiCombo;
    $('btn-shop-fetch').onclick = async () => {
      const meta = await fetchProductMeta($('shop-url').value.trim());
      if (meta) {
        if (meta.title) $('shop-name').value = meta.title;
        if (meta.price) $('shop-price').value = meta.price;
        if (meta.image) {
          $('shop-img-preview').src = meta.image;
          $('shop-img-preview').classList.remove('hidden');
          $('shop-upload-placeholder').classList.add('hidden');
        }
        toast('Ürün bilgisi alındı.', 'ok');
      }
    };
    $('btn-shop-score').onclick = runShoppingScorer;

    // Mannequin AI panel buttons
    $('btn-mq-render').onclick = async () => {
      $('ai-mannequin-generated-img').classList.add('hidden');
      $('ai-mannequin-canvas').classList.remove('hidden');
      state.lastMqDataUrl = await renderMannequinCanvas($('ai-mannequin-canvas'), [...state.selectedMqItemIds], 'Kılık Studio Kombini');
      toast('Manken panosu yenilendi.', 'ok');
    };
    $('btn-mq-ai-tryon').onclick = async () => {
      const url = await tryAiMannequinImage([...state.selectedMqItemIds], $('ai-mannequin-canvas'), $('ai-mannequin-generated-img'), $('mq-loading'));
      if (url) state.lastMqDataUrl = url;
    };
    $('btn-mq-save-drive').onclick = async () => {
      const d = state.lastMqDataUrl || $('ai-mannequin-canvas').toDataURL('image/png');
      await saveMannequinToDrive(d, '');
    };
    $('btn-mq-download').onclick = () => {
      const d = state.lastMqDataUrl || $('ai-mannequin-canvas').toDataURL('image/png');
      downloadDataUrl(d, `kilik-manken-${todayIso()}.png`);
    };

    // Modal mannequin buttons
    $('btn-modal-mq-ai').onclick = async () => {
      const url = await tryAiMannequinImage(state.activeModalMqItemIds, $('modal-mannequin-canvas'), $('modal-mannequin-img'), $('modal-mq-loading'));
      if (url) state.lastModalMqDataUrl = url;
    };
    $('btn-modal-mq-save').onclick = async () => {
      const d = state.lastModalMqDataUrl || $('modal-mannequin-canvas').toDataURL('image/png');
      await saveMannequinToDrive(d, state.activeModalMqPlanId);
    };
    $('btn-modal-mq-download').onclick = () => {
      const d = state.lastModalMqDataUrl || $('modal-mannequin-canvas').toDataURL('image/png');
      downloadDataUrl(d, `kilik-kombin-${todayIso()}.png`);
    };

    // Settings
    $('btn-toggle-key-vis').onclick = () => {
      const inp = $('set-gemini-key');
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      $('btn-toggle-key-vis').textContent = show ? 'Gizle' : 'Göster';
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

      if (state.settings.Sehir !== prevCity) {
        const geo = await geocodeCity(state.settings.Sehir);
        if (geo) { state.settings.lat = geo.lat; state.settings.lon = geo.lon; saveLocal(); }
        fetchWeather(true);
      }
      if (state.settings.gasUrl) {
        try {
          await gasPost({
            action: 'saveSettings',
            settings: {
              Gemini_API_Anahtari: state.settings.Gemini_API_Anahtari,
              Sehir: state.settings.Sehir,
              Boy: state.settings.Boy,
              Tema: state.settings.Tema
            }
          });
        } catch (err) {}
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
        updateSyncBadges(false, 'Hata');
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
      if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(r.result);
          if (Array.isArray(parsed.items)) state.items = parsed.items;
          if (Array.isArray(parsed.plans)) state.plans = parsed.plans;
          saveLocal();
          renderAll();
          toast('JSON yedeği başarıyla yüklendi.', 'ok');
        } catch (err) { toast('Geçersiz JSON dosyası.', 'err'); }
      };
      r.readAsText(file);
    };
    $('btn-reset-demo').onclick = () => {
      if (!confirm('Mevcut yerel veriler silinip demo gardırop geri yüklenecek. Onaylıyor musunuz?')) return;
      const demo = buildDemoData();
      state.items = demo.items;
      state.plans = demo.plans;
      saveLocal();
      renderAll();
      toast('Demo gardırop sıfırlandı.', 'ok');
    };
  }

  /* ---------- Service Worker ---------- */
  function registerSw() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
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
