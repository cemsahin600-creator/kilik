/* ==========================================================================
   KILIK v7 — YZ Şeffaf Kombin, Stok Kodu, Yasaklı Kombinler (Kara Liste),
   Yüzen YZ Sohbet Asistanı & Geliştirilmiş 3/4 Manken Kumaş Render
   Relative paths only for GitHub Pages subpath hosting.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- Constants & Taxonomy ---------- */
  const STORAGE_KEYS = {
    ITEMS: 'kilik_items_v1',
    PLANS: 'kilik_plans_v1',
    BLACKLIST: 'kilik_blacklist_v1',
    SETTINGS: 'kilik_settings_v1',
    WEATHER: 'kilik_weather_v1',
    DRAFT: 'kilik_item_draft_v2'
  };

  const MANNEQUIN_BASE_URL = './assets/mannequin-base.jpg';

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

  /* Calibrated normalized polygon masks on ./assets/mannequin-base.jpg (684x880) */
  const MQ_MASKS = {
    // Split outer left & right separately for clean inner-tee opening
    outerLeft: [
      [0.460, 0.175], [0.422, 0.194], [0.372, 0.214], [0.349, 0.315], [0.334, 0.484],
      [0.386, 0.492], [0.402, 0.342], [0.382, 0.496], [0.448, 0.506], [0.454, 0.218]
    ],
    outerRight: [
      [0.490, 0.214], [0.514, 0.176], [0.556, 0.154], [0.588, 0.174], [0.646, 0.204],
      [0.672, 0.326], [0.688, 0.482], [0.622, 0.492], [0.598, 0.336], [0.606, 0.502],
      [0.482, 0.510], [0.486, 0.264]
    ],
    innerTee: [
      [0.452, 0.202], [0.504, 0.198], [0.494, 0.448], [0.445, 0.448]
    ],
    trousersLeft: [
      [0.384, 0.496], [0.386, 0.618], [0.406, 0.878], [0.468, 0.876], [0.496, 0.622], [0.486, 0.496]
    ],
    trousersRight: [
      [0.482, 0.496], [0.490, 0.622], [0.552, 0.884], [0.618, 0.882], [0.624, 0.608], [0.608, 0.496]
    ],
    shoeLeft: [
      [0.338, 0.886], [0.415, 0.872], [0.468, 0.878], [0.472, 0.935], [0.336, 0.940]
    ],
    shoeRight: [
      [0.532, 0.880], [0.616, 0.880], [0.622, 0.944], [0.530, 0.944]
    ]
  };

  /* ---------- Runtime State ---------- */
  const state = {
    items: [],
    plans: [],
    blacklist: [],
    settings: {
      gasUrl: '',
      Gemini_API_Anahtari: '',
      geminiModel: 'gemini-3.5-flash-lite',
      Sehir: 'İstanbul/Sultanbeyli',
      lat: 40.9607,
      lon: 29.2707,
      Boy: '183',
      Tema: 'Koyu',
      noRepeatWeek: true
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
    wornChoices: {}, // itemId -> 'clean' | 'dirty'
    banContext: { itemIds: [], planId: null, mode: 'ikili', selectedIds: new Set() },
    itemCodeManuallyEdited: false,
    chatHistory: [],
    activeModalMqPlanId: null,
    activeModalMqItemIds: [],
    activeModalMqTitle: '',
    aiGeneratedUrls: { ai: '', modal: '' },
    baseMannequinImg: null,
    baseMannequinDataUrl: '',
    smoothShadingCanvas: null,
    isGasConnected: false,
    isSyncing: false,
    driveBase64Cache: new Map(),
    uploadChain: Promise.resolve()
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

  function isArchiveStatus(status) {
    const s = String(status || '').toLowerCase();
    return s === 'eskiler' || s === 'arşiv' || s === 'arsiv';
  }

  /* ---------- Stock Code Engine ---------- */
  function getStockPrefix(category, subCategory) {
    const s = String(subCategory || '').toLowerCase();
    const c = String(category || '').toLowerCase();
    if (s.includes('gömlek') || s.includes('gomlek')) return 'GML';
    if (s.includes('tişört') || s.includes('tisort') || s.includes('t-shirt')) return 'TSR';
    if (s.includes('sweat')) return 'SWT';
    if (s.includes('kazak')) return 'KZK';
    if (s.includes('hırka') || s.includes('hirka')) return 'HRK';
    if (s.includes('jogger')) return 'JGR';
    if (s.includes('şort') || s.includes('sort')) return 'SRT';
    if (s.includes('pantolon') || s.includes('kot') || s.includes('kumaş') || s.includes('kumas')) return 'PNT';
    if (s.includes('mont') || s.includes('kaban') || s.includes('parka')) return 'MNT';
    if (s.includes('yelek')) return 'YLK';
    if (s.includes('ceket') || s.includes('blazer')) return 'CKT';
    if (c.includes('ayakkab') || s.includes('sneaker') || s.includes('bot') || s.includes('loafer')) return 'AYK';
    if (c.includes('aksesuar')) return 'AKS';
    if (c.includes('üst') || c.includes('ust')) return 'UST';
    if (c.includes('alt')) return 'PNT';
    if (c.includes('dış') || c.includes('dis')) return 'CKT';
    return 'KLK';
  }

  function generateNextStockCode(category, subCategory, extraUsed) {
    const prefix = getStockPrefix(category, subCategory);
    const re = new RegExp(`^${prefix}-(\\d+)$`, 'i');
    let maxNum = 0;
    state.items.forEach((it) => {
      const m = String(it.Kod || '').trim().match(re);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    });
    if (Array.isArray(extraUsed)) {
      extraUsed.forEach((code) => {
        const m = String(code || '').trim().match(re);
        if (m) maxNum = Math.max(maxNum, Number(m[1]));
      });
    }
    const next = maxNum + 1;
    return `${prefix}-${String(next).padStart(2, '0')}`;
  }

  function ensureLocalStockCodes() {
    const maxByPrefix = {};
    state.items.forEach((it) => {
      const c = String(it.Kod || '').trim().toUpperCase();
      it.Kod = c;
      const m = c.match(/^([A-Z]{2,4})-(\d+)$/);
      if (m) maxByPrefix[m[1]] = Math.max(maxByPrefix[m[1]] || 0, Number(m[2]));
    });
    let changed = false;
    state.items.forEach((it) => {
      if (!it.Kod) {
        const prefix = getStockPrefix(it.Kategori, it.Alt_Kategori);
        const next = (maxByPrefix[prefix] || 0) + 1;
        maxByPrefix[prefix] = next;
        it.Kod = `${prefix}-${String(next).padStart(2, '0')}`;
        changed = true;
      }
    });
    return changed;
  }

  function itemCodeLabel(item) {
    return item ? (item.Kod || item.ID || '') : '';
  }

  function shortItemName(name, maxLen) {
    const str = String(name || '').trim();
    const limit = maxLen || 22;
    return str.length > limit ? str.slice(0, limit - 1) + '…' : str;
  }

  /* ---------- Blacklist Engine ---------- */
  function isOutfitBlacklisted(itemIds, blacklist) {
    const rules = blacklist || state.blacklist || [];
    if (!rules.length || !Array.isArray(itemIds) || !itemIds.length) return null;
    const set = new Set(itemIds.map(String));
    const sortedSig = [...set].sort().join('|');
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      const rIds = (r.Kiyafet_ID_Listesi || []).map(String).filter(Boolean);
      if (!rIds.length) continue;
      if (r.Tur === 'ikili' || rIds.length === 2) {
        if (rIds.every((id) => set.has(id))) return r;
      } else {
        const rSig = [...new Set(rIds)].sort().join('|');
        if (rSig === sortedSig) return r;
      }
    }
    return null;
  }

  function formatBlacklistForPrompt() {
    if (!state.blacklist.length) return 'Yok.';
    return state.blacklist.map((r) => {
      const labels = (r.Kiyafet_ID_Listesi || []).map((id) => {
        const it = state.items.find((x) => x.ID === id);
        return it ? `${it.Kod || id} (${it['Adı']})` : id;
      });
      const turTxt = r.Tur === 'ikili' ? 'İKİLİ YASAK (yan yana gelmesin)' : 'TAM KOMBİN YASAK';
      return `- [${turTxt}] ID: ${JSON.stringify(r.Kiyafet_ID_Listesi)} => ${labels.join(' + ')}${r.Sebep ? ` (${r.Sebep})` : ''}`;
    }).join('\n');
  }

  function updateBlacklistBadges() {
    const n = state.blacklist.length;
    const calBtn = $('btn-cal-blacklist');
    if (calBtn) calBtn.textContent = `🚫 Yasaklılar (${n})`;
    const sb = $('settings-blacklist-badge');
    if (sb) {
      sb.textContent = `${n} kural`;
      sb.className = 'badge ' + (n > 0 ? 'badge-warn' : '');
    }
  }

  /* ---------- Multi-Quantity Normalization ---------- */
  function normalizeItemQty(item) {
    const hasQty = item.Toplam_Adet !== '' && item.Toplam_Adet !== null && item.Toplam_Adet !== undefined && !isNaN(Number(item.Toplam_Adet));
    if (!hasQty) {
      const st = String(item.Durum || 'Aktif').toLowerCase();
      if (isArchiveStatus(st)) {
        item.Toplam_Adet = 1; item.Temiz_Adet = 0; item.Kirli_Adet = 0; item.Eski_Adet = 1; item.Durum = 'Eskiler';
      } else if (st === 'kirlide') {
        item.Toplam_Adet = 1; item.Temiz_Adet = 0; item.Kirli_Adet = 1; item.Eski_Adet = 0; item.Durum = 'Kirlide';
      } else {
        item.Toplam_Adet = 1; item.Temiz_Adet = 1; item.Kirli_Adet = 0; item.Eski_Adet = 0; item.Durum = 'Aktif';
      }
      return item;
    }
    const total = Math.max(1, Math.round(Number(item.Toplam_Adet || 1)));
    let clean = Math.max(0, Math.round(Number(item.Temiz_Adet == null || item.Temiz_Adet === '' ? total : item.Temiz_Adet)));
    let dirty = Math.max(0, Math.round(Number(item.Kirli_Adet || 0)));
    let archived = Math.max(0, Math.round(Number(item.Eski_Adet || 0)));
    if (clean + dirty + archived !== total) {
      archived = Math.min(archived, total);
      dirty = Math.min(dirty, total - archived);
      clean = Math.max(0, total - archived - dirty);
    }
    item.Toplam_Adet = total;
    item.Temiz_Adet = clean;
    item.Kirli_Adet = dirty;
    item.Eski_Adet = archived;
    item.Durum = clean > 0 ? 'Aktif' : (dirty > 0 ? 'Kirlide' : 'Eskiler');
    return item;
  }

  function isItemClean(item) { return Number(item.Temiz_Adet || 0) > 0; }
  function isItemActivePool(item) { return (Number(item.Temiz_Adet || 0) + Number(item.Kirli_Adet || 0)) > 0; }
  function isItemFullyArchived(item) { return Number(item.Eski_Adet || 0) >= Number(item.Toplam_Adet || 1); }

  function formatQtySummary(item) {
    const parts = [];
    if (item.Temiz_Adet > 0) parts.push(`${item.Temiz_Adet} Temiz`);
    if (item.Kirli_Adet > 0) parts.push(`${item.Kirli_Adet} Kirli`);
    if (item.Eski_Adet > 0) parts.push(`${item.Eski_Adet} Eski`);
    return parts.join(' • ');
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
    return String(key || '').trim().length > 0;
  }

  function getGeminiKey() { return (state.settings.Gemini_API_Anahtari || '').trim(); }

  /* ---------- Stylized SVG Placeholder ---------- */
  function makeGarmentSvg(category, subCategory, colorName, label) {
    const hex = colorToHex(colorName);
    const isLight = ['#f1f3f6', '#e7dfd0', '#c7b89c', '#e5dccb'].includes(hex.toLowerCase());
    const stroke = isLight ? '#2c313c' : '#d8dce4';
    const hi = isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.14)';
    let path = '';
    if (category === 'Üst Giyim') {
      path = (subCategory || '').includes('Gömlek')
        ? `<path d="M90 66 L120 52 L144 68 L168 52 L198 66 L236 96 L216 142 L192 126 L192 252 L96 252 L96 126 L72 142 L52 96 Z" fill="${hex}" stroke="${stroke}" stroke-width="3"/><path d="M120 52 L144 90 L126 100 L110 66 Z M168 52 L144 90 L162 100 L178 66 Z" fill="${hi}" stroke="${stroke}" stroke-width="2"/>`
        : `<path d="M96 64 C112 78 176 78 192 64 L236 92 L218 148 L192 132 L192 252 L96 252 L96 132 L70 148 L52 92 Z" fill="${hex}" stroke="${stroke}" stroke-width="3"/>`;
    } else if (category === 'Alt Giyim') {
      path = `<path d="M96 58 L192 58 L204 256 L158 256 L144 134 L130 256 L84 256 Z" fill="${hex}" stroke="${stroke}" stroke-width="3"/>`;
    } else if (category === 'Dış Giyim') {
      path = `<path d="M88 60 L122 48 L144 64 L166 48 L200 60 L242 98 L224 214 L196 210 L194 128 L192 260 L96 260 L94 128 L92 210 L64 214 L46 98 Z" fill="${hex}" stroke="${stroke}" stroke-width="3"/>`;
    } else if (category === 'Ayakkabı') {
      path = `<path d="M52 178 C62 142 98 138 118 148 L156 168 L220 176 C236 180 242 196 236 208 L52 208 Z" fill="${hex}" stroke="${stroke}" stroke-width="3"/><rect x="50" y="206" width="188" height="14" rx="5" fill="${isLight ? '#2c313c' : '#e5e8ee'}"/>`;
    } else {
      path = `<circle cx="144" cy="152" r="56" fill="${hex}" stroke="${stroke}" stroke-width="3.5"/>`;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 288 340"><rect width="288" height="340" fill="#12141a"/>${path}<text x="144" y="308" text-anchor="middle" fill="#c7ccd6" font-family="sans-serif" font-size="13" font-weight="600">${escapeHtml((label || subCategory || '').slice(0, 22))}</text><text x="144" y="325" text-anchor="middle" fill="#7c8494" font-family="sans-serif" font-size="10">${escapeHtml(colorName || '')}</text></svg>`;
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
      { ID: 'KLK-D01', Kod: 'TSR-01', 'Adı': 'Siyah Pamuklu Tişört', Kategori: 'Üst Giyim', Alt_Kategori: 'Tişört', Renk: 'Siyah', Mevsim: 'Mevsimlik', Tarz: 'Günlük', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 14, Notlar: 'Temel parça', AI_Etiketleri: 'günlük, rahat', Toplam_Adet: 3, Temiz_Adet: 2, Kirli_Adet: 1, Eski_Adet: 0 },
      { ID: 'KLK-D02', Kod: 'GML-01', 'Adı': 'Beyaz Oxford Gömlek', Kategori: 'Üst Giyim', Alt_Kategori: 'Gömlek', Renk: 'Beyaz', Mevsim: 'Mevsimlik', Tarz: 'İş', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 11, Notlar: '', AI_Etiketleri: 'iş, toplantı', Toplam_Adet: 1, Temiz_Adet: 1, Kirli_Adet: 0, Eski_Adet: 0 },
      { ID: 'KLK-D03', Kod: 'CKT-01', 'Adı': 'Antrasit Blazer Ceket', Kategori: 'Dış Giyim', Alt_Kategori: 'Ceket', Renk: 'Antrasit', Mevsim: 'Kış', Tarz: 'İş', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 9, Notlar: '', AI_Etiketleri: 'toplantı, janti', Toplam_Adet: 1, Temiz_Adet: 1, Kirli_Adet: 0, Eski_Adet: 0 },
      { ID: 'KLK-D04', Kod: 'PNT-01', 'Adı': 'Lacivert Kumaş Pantolon', Kategori: 'Alt Giyim', Alt_Kategori: 'Kumaş Pantolon', Renk: 'Lacivert', Mevsim: 'Mevsimlik', Tarz: 'İş', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 12, Notlar: '', AI_Etiketleri: 'ofis, şık', Toplam_Adet: 1, Temiz_Adet: 1, Kirli_Adet: 0, Eski_Adet: 0 },
      { ID: 'KLK-D05', Kod: 'AYK-01', 'Adı': 'Beyaz Deri Sneaker', Kategori: 'Ayakkabı', Alt_Kategori: 'Sneaker', Renk: 'Beyaz', Mevsim: 'Mevsimlik', Tarz: 'Günlük', Durum: 'Aktif', Gorsel_URL: '', Giyilme_Sayisi: 16, Notlar: '', AI_Etiketleri: 'günlük, rahat', Toplam_Adet: 1, Temiz_Adet: 1, Kirli_Adet: 0, Eski_Adet: 0 }
    ];
    return {
      items,
      plans: [{
        Plan_ID: 'PLN-D01',
        Tarih: today,
        Gun_Adi: TR_DAYS[parseIso(today).getDay()],
        Zaman_Dilimi: 'Ana Kombin',
        Etkinlik_Adi: 'Günlük Kombin',
        Kiyafet_ID_Listesi: ['KLK-D03', 'KLK-D01', 'KLK-D04', 'KLK-D05'],
        AI_Manken_Gorsel_URL: '',
        Hava_Durumu_Notu: '',
        Giyildi_Mi: false,
        Kaynak: 'fallback',
        Sebep: 'Demo başlangıç kombini: nötr koyu tonlar ve beyaz sneaker dengesi.'
      }]
    };
  }

  /* ---------- Persistence & Theme ---------- */
  function loadLocal() {
    try {
      const savedSet = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (savedSet) state.settings = Object.assign({}, state.settings, JSON.parse(savedSet));
      if (!state.settings.geminiModel || state.settings.geminiModel === 'gemini-2.5-flash' || state.settings.geminiModel === 'gemini-1.5-flash') {
        state.settings.geminiModel = 'gemini-3.5-flash-lite';
      }
      const savedItems = localStorage.getItem(STORAGE_KEYS.ITEMS);
      const savedPlans = localStorage.getItem(STORAGE_KEYS.PLANS);
      const savedBlk = localStorage.getItem(STORAGE_KEYS.BLACKLIST);
      if (savedBlk) state.blacklist = JSON.parse(savedBlk) || [];
      if (savedItems) {
        state.items = JSON.parse(savedItems).map(normalizeItemQty);
        state.plans = savedPlans ? JSON.parse(savedPlans) : [];
        if (ensureLocalStockCodes()) saveLocal();
      } else if (!state.settings.gasUrl) {
        const demo = buildDemoData();
        state.items = demo.items.map(normalizeItemQty);
        state.plans = demo.plans;
        ensureLocalStockCodes();
        saveLocal();
      }
      const savedWeather = localStorage.getItem(STORAGE_KEYS.WEATHER);
      if (savedWeather) state.weather = JSON.parse(savedWeather);
    } catch (err) {
      if (!state.settings.gasUrl) {
        const demo = buildDemoData();
        state.items = demo.items.map(normalizeItemQty);
        state.plans = demo.plans;
        ensureLocalStockCodes();
      }
    }
    applyTheme(state.settings.Tema);
  }

  function saveLocal() {
    try {
      const sanitizedItems = state.settings.gasUrl
        ? state.items.map((it) => (String(it.Gorsel_URL || '').startsWith('data:image/jpeg;base64,') && String(it.Gorsel_URL).length > 50000
          ? { ...it, Gorsel_URL: '' }
          : it))
        : state.items;
      localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(sanitizedItems));
      localStorage.setItem(STORAGE_KEYS.PLANS, JSON.stringify(state.plans));
      localStorage.setItem(STORAGE_KEYS.BLACKLIST, JSON.stringify(state.blacklist));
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
      if (hint) hint.innerHTML = 'API anahtarı: <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" class="text-link">aistudio.google.com/apikey</a> (<code>AIzaSy...</code> veya <code>AQ....</code>).';
      return;
    }
    if (badge) { badge.textContent = 'Girildi'; badge.className = 'badge badge-ok'; }
    if (hint) hint.innerHTML = 'Anahtar kaydedildi. Canlı bağlantı kontrolü için <strong>API Anahtarını Test Et</strong> butonuna basın.';
  }

  /* ---------- GAS Client ---------- */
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
      if (Array.isArray(data.kiyafetler)) state.items = data.kiyafetler.map(normalizeItemQty);
      if (Array.isArray(data.haftalikPlan)) state.plans = data.haftalikPlan;
      if (Array.isArray(data.yasakliKombinler)) state.blacklist = data.yasakliKombinler;
      ensureLocalStockCodes();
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
      if (!url) { result[p.ID] = makeGarmentSvg(p.Kategori, p.Alt_Kategori, p.Renk, p['Adı']); return; }
      if (url.startsWith('data:')) { result[p.ID] = url; return; }
      const fid = extractDriveFileId(url);
      if (fid) {
        if (state.driveBase64Cache.has(fid)) result[p.ID] = state.driveBase64Cache.get(fid);
        else needDriveIds.push({ itemId: p.ID, fileId: fid });
      } else {
        result[p.ID] = url;
      }
    });

    if (needDriveIds.length && state.settings.gasUrl) {
      try {
        const uniq = [...new Set(needDriveIds.map((x) => x.fileId))];
        const res = await gasGet({ action: 'getImagesBase64', ids: uniq.join(',') });
        if (res && res.ok && res.images) {
          Object.entries(res.images).forEach(([fid, dataUrl]) => state.driveBase64Cache.set(fid, dataUrl));
        }
      } catch (ignore) {}
      needDriveIds.forEach(({ itemId, fileId }) => {
        if (state.driveBase64Cache.has(fileId)) result[itemId] = state.driveBase64Cache.get(fileId);
      });
    }
    return result;
  }

  /* ---------- Weather ---------- */
  async function geocodeCity(cityRaw) {
    const query = String(cityRaw || 'İstanbul').split('/')[0].trim();
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=tr&format=json`);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.results?.[0] ? { lat: data.results[0].latitude, lon: data.results[0].longitude } : null;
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
          dailyMap[iso] = { code: data.daily.weather_code[i], max: Math.round(data.daily.temperature_2m_max[i]), min: Math.round(data.daily.temperature_2m_min[i]) };
        });
      }
      state.weather = { updatedAt: now, current: data.current ? { temp: Math.round(data.current.temperature_2m), code: data.current.weather_code } : null, daily: dailyMap };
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
    if ($('dash-weather-range')) $('dash-weather-range').textContent = todayW ? `Yüksek ${todayW.max}° / Düşük ${todayW.min}°` : 'Hava verisi bekleniyor';
    if ($('dash-weather-tip')) $('dash-weather-tip').textContent = getWeatherTip(cur ? cur.temp : null);
  }

  /* ---------- Low-RAM Camera Compression ---------- */
  async function compressImageFile(file) {
    const maxSide = 800;
    let bitmap = null;
    let objUrl = null;
    let canvas = null;
    try {
      let srcW, srcH, drawSource;
      if (window.createImageBitmap) {
        try { bitmap = await createImageBitmap(file, { resizeWidth: maxSide, resizeQuality: 'medium' }); }
        catch (e) { bitmap = await createImageBitmap(file); }
        srcW = bitmap.width; srcH = bitmap.height; drawSource = bitmap;
      } else {
        objUrl = URL.createObjectURL(file);
        const img = await new Promise((resolve, reject) => {
          const im = new Image(); im.onload = () => resolve(im); im.onerror = () => reject(new Error('Görsel okunamadı.')); im.src = objUrl;
        });
        srcW = img.naturalWidth || img.width; srcH = img.naturalHeight || img.height; drawSource = img;
      }
      let w = srcW, h = srcH;
      if (w > maxSide || h > maxSide) {
        if (w >= h) { h = Math.round((h * maxSide) / w); w = maxSide; } else { w = Math.round((w * maxSide) / h); h = maxSide; }
      }
      canvas = document.createElement('canvas');
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(drawSource, 0, 0, canvas.width, canvas.height);

      let detectedColor = '';
      try {
        const px = ctx.getImageData(Math.floor(w * 0.3), Math.floor(h * 0.3), Math.max(1, Math.floor(w * 0.4)), Math.max(1, Math.floor(h * 0.4))).data;
        let sr = 0, sg = 0, sb = 0, cnt = 0;
        for (let i = 0; i < px.length; i += 16) { sr += px[i]; sg += px[i + 1]; sb += px[i + 2]; cnt++; }
        if (cnt > 0) detectedColor = nearestTurkishColor(sr / cnt, sg / cnt, sb / cnt);
      } catch (ignore) {}

      const dataUrl = canvas.toDataURL('image/jpeg', 0.74);
      const base64 = dataUrl.split(',')[1];
      return { dataUrl, base64, mime: 'image/jpeg', kb: Math.round((base64.length * 0.75) / 1024), w: canvas.width, h: canvas.height, detectedColor };
    } finally {
      if (bitmap && bitmap.close) { try { bitmap.close(); } catch (ignore) {} }
      if (objUrl) { try { URL.revokeObjectURL(objUrl); } catch (ignore) {} }
      if (canvas) { canvas.width = 0; canvas.height = 0; }
    }
  }

  function saveItemDraft() {
    try {
      sessionStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify({
        name: $('item-name').value, cat: $('item-category').value, sub: $('item-subcategory').value,
        color: $('item-color').value, season: $('item-season').value, style: $('item-style').value,
        status: $('item-status').value, qty: $('item-qty').value, tags: $('item-ai-tags').value, notes: $('item-notes').value
      }));
    } catch (ignore) {}
  }
  function clearItemDraft() { try { sessionStorage.removeItem(STORAGE_KEYS.DRAFT); } catch (ignore) {} }

  /* ---------- Gemini API Helpers ---------- */
  async function callGemini(parts, expectJson) {
    const key = getGeminiKey();
    if (!key) throw new Error('Gemini API anahtarı girilmemiş.');
    const preferredModel = state.settings.geminiModel || 'gemini-3.5-flash-lite';
    const modelsToTry = preferredModel === 'gemini-3.5-flash-lite'
      ? [preferredModel]
      : [preferredModel, 'gemini-3.5-flash-lite'];
    const bodyStr = JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: { temperature: 0.4, ...(expectJson ? { responseMimeType: 'application/json' } : {}) }
    });

    let lastErr = null;
    for (let mi = 0; mi < modelsToTry.length; mi++) {
      const model = modelsToTry[mi];
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
      let retryNextModel = false;
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: bodyStr
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && !data.error) {
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
          return expectJson ? JSON.parse(text.replace(/```json|```/g, '').trim()) : text;
        }
        lastErr = (data.error && data.error.message) || (`Gemini HTTP ${res.status}`);
        if (/no longer available/i.test(lastErr)) retryNextModel = true;
      } catch (err) {
        lastErr = err.message;
      }
      if (!retryNextModel) break;
    }
    throw new Error(lastErr || 'Gemini isteği başarısız.');
  }

  /* ---------- Dual-Layer Fixed 3/4 Mannequin Engine ---------- */
  function loadImgElement(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      if (!src.startsWith('data:') && !src.startsWith('./')) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function ensureBaseMannequinLoaded() {
    if (state.baseMannequinImg) return state.baseMannequinImg;
    const img = await loadImgElement(MANNEQUIN_BASE_URL);
    if (img) {
      state.baseMannequinImg = img;
      const w = img.naturalWidth || 684;
      const h = img.naturalHeight || 880;
      try {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(img, 0, 0);
        state.baseMannequinDataUrl = c.toDataURL('image/jpeg', 0.9);
      } catch (ignore) {}
      try {
        // Pre-compute smooth grayscale fold-shading canvas to eliminate houndstooth moire while preserving studio lighting & folds
        const sc = document.createElement('canvas');
        sc.width = w;
        sc.height = h;
        const sctx = sc.getContext('2d');
        sctx.fillStyle = '#808080';
        sctx.fillRect(0, 0, w, h);
        sctx.filter = 'grayscale(1) blur(3.2px) contrast(1.06)';
        sctx.drawImage(img, 0, 0, w, h);
        sctx.filter = 'none';
        state.smoothShadingCanvas = sc;
      } catch (ignore) {}
    }
    return img;
  }

  function makeFabricPatternCanvas(imgEl, fallbackHex, category) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const fb = fallbackHex || '#3a3f4a';
    const fbRgb = hexToRgb(fb);

    const drawSolidFabric = (r, g, b) => {
      // Soften overly bright/saturated colors gently for realistic matte cloth
      const lum = (r + g + b) / 3;
      const sr = Math.round(lum + (r - lum) * 0.85);
      const sg = Math.round(lum + (g - lum) * 0.85);
      const sb = Math.round(lum + (b - lum) * 0.85);
      ctx.fillStyle = `rgb(${Math.min(242, Math.max(18, sr))}, ${Math.min(242, Math.max(18, sg))}, ${Math.min(242, Math.max(18, sb))})`;
      ctx.fillRect(0, 0, size, size);
      // Subtle woven micro-grain so solid fabrics read like cloth, not flat plastic
      const grain = ctx.getImageData(0, 0, size, size);
      const gd = grain.data;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const i = (y * size + x) * 4;
          const weave = (((x % 4 === 0) ? 2 : 0) + ((y % 4 === 0) ? -2 : 0) + (((x * 13 + y * 7) % 5) - 2));
          gd[i] = Math.min(250, Math.max(10, gd[i] + weave));
          gd[i + 1] = Math.min(250, Math.max(10, gd[i + 1] + weave));
          gd[i + 2] = Math.min(250, Math.max(10, gd[i + 2] + weave));
        }
      }
      ctx.putImageData(grain, 0, 0);
      return { canvas: c, isSolid: true };
    };

    if (!imgEl || (imgEl.naturalWidth || imgEl.width) <= 0) {
      return drawSolidFabric(fbRgb.r, fbRgb.g, fbRgb.b);
    }

    const iw = imgEl.naturalWidth || imgEl.width;
    const ih = imgEl.naturalHeight || imgEl.height;
    // Center crop (for trousers/shorts sample left pant leg to avoid background gap between legs!)
    let sx, sy, sw, sh;
    if (category === 'Alt Giyim') {
      sx = Math.floor(iw * 0.25);
      sy = Math.floor(ih * 0.30);
      sw = Math.max(24, Math.floor(iw * 0.16));
      sh = Math.max(24, Math.floor(ih * 0.26));
    } else {
      // Cover-square center crop avoiding edges/hangers/walls
      const cropSide = Math.max(32, Math.floor(Math.min(iw, ih) * 0.42));
      sx = Math.floor((iw - cropSide) / 2);
      sy = Math.floor(ih * 0.28);
      if (sy + cropSide > ih) sy = Math.max(0, Math.floor((ih - cropSide) / 2));
      sw = Math.min(cropSide, iw - sx);
      sh = Math.min(cropSide, ih - sy);
    }

    // Analyze sample variance to distinguish solid fabric vs plaid/striped/patterned fabric
    const probe = document.createElement('canvas');
    probe.width = 48; probe.height = 48;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    pctx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, 48, 48);
    const pd = pctx.getImageData(0, 0, 48, 48).data;
    let sumR = 0, sumG = 0, sumB = 0, cnt = 0;
    for (let i = 0; i < pd.length; i += 4) {
      sumR += pd[i]; sumG += pd[i + 1]; sumB += pd[i + 2]; cnt++;
    }
    const avgR = sumR / cnt, avgG = sumG / cnt, avgB = sumB / cnt;
    let varSum = 0;
    for (let i = 0; i < pd.length; i += 4) {
      const dr = pd[i] - avgR, dg = pd[i + 1] - avgG, db = pd[i + 2] - avgB;
      varSum += (dr * dr + dg * dg + db * db) / 3;
    }
    const stdDev = Math.sqrt(varSum / cnt);

    if (stdDev < 22) {
      return drawSolidFabric(avgR, avgG, avgB);
    }

    // Patterned garment: cover-crop into seamless mirrored tile with softened contrast & saturation
    const tile = size / 2;
    const coverScale = Math.max(tile / sw, tile / sh);
    const cw = Math.min(sw, tile / coverScale);
    const ch = Math.min(sh, tile / coverScale);
    const cx = sx + (sw - cw) / 2;
    const cy = sy + (sh - ch) / 2;

    ctx.save();
    ctx.filter = 'saturate(0.85) contrast(0.95) brightness(0.96)';
    [[0, 0, 1, 1], [tile, 0, -1, 1], [0, tile, 1, -1], [tile, tile, -1, -1]].forEach(([dx, dy, fx, fy]) => {
      ctx.save();
      ctx.translate(dx + (fx === -1 ? tile : 0), dy + (fy === -1 ? tile : 0));
      ctx.scale(fx, fy);
      ctx.drawImage(imgEl, cx, cy, cw, ch, 0, 0, tile, tile);
      ctx.restore();
    });
    ctx.restore();
    return { canvas: c, isSolid: false };
  }

  function traceMask(ctx, normPoints, W, H) {
    ctx.beginPath();
    normPoints.forEach(([nx, ny], idx) => {
      if (idx === 0) ctx.moveTo(nx * W, ny * H);
      else ctx.lineTo(nx * W, ny * H);
    });
    ctx.closePath();
  }

  function applyGarmentLayer(ctx, baseImg, W, H, polygons, fabricInfo, colorHex, intensity) {
    const tmp = document.createElement('canvas');
    tmp.width = W; tmp.height = H;
    const tctx = tmp.getContext('2d');
    const shadingSource = state.smoothShadingCanvas || baseImg;
    const isSolid = fabricInfo && fabricInfo.isSolid;
    const fabricCanvas = fabricInfo ? fabricInfo.canvas : null;

    tctx.save();
    polygons.forEach((poly) => {
      traceMask(tctx, poly, W, H);
      tctx.save();
      tctx.clip();

      if (fabricCanvas) {
        const pat = tctx.createPattern(fabricCanvas, 'repeat');
        // Scale down slightly for natural fabric density instead of giant blown-up stripes/plaids
        if (pat && pat.setTransform && !isSolid && window.DOMMatrix) {
          pat.setTransform(new DOMMatrix().scale(0.56, 0.56));
        }
        tctx.fillStyle = pat || colorHex;
        tctx.fillRect(0, 0, W, H);
      } else {
        tctx.fillStyle = colorHex;
        tctx.fillRect(0, 0, W, H);
      }

      // Apply smooth grayscale fold-shading (eliminates houndstooth moire while keeping realistic studio folds!)
      tctx.globalCompositeOperation = 'multiply';
      tctx.globalAlpha = isSolid ? 0.72 : 0.64;
      tctx.drawImage(shadingSource, 0, 0, W, H);

      // Gentle studio highlight lift so dark fabrics don't crush into flat black
      tctx.globalCompositeOperation = 'soft-light';
      tctx.globalAlpha = isSolid ? 0.36 : 0.28;
      tctx.drawImage(shadingSource, 0, 0, W, H);

      // Subtle brightness equalizer for dark regions
      tctx.globalCompositeOperation = 'screen';
      tctx.globalAlpha = 0.14;
      tctx.drawImage(shadingSource, 0, 0, W, H);

      tctx.restore();
    });
    tctx.restore();

    ctx.save();
    ctx.globalAlpha = intensity;
    ctx.filter = 'blur(0.75px)';
    ctx.drawImage(tmp, 0, 0);
    ctx.filter = 'none';
    ctx.restore();
  }

  async function renderStaticMannequin(canvas, items, corsSafeImgMap) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const baseImg = await ensureBaseMannequinLoaded();

    ctx.fillStyle = '#17181b';
    ctx.fillRect(0, 0, W, H);
    if (!baseImg) {
      ctx.fillStyle = '#8b92a1';
      ctx.font = '600 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Manken görseli yüklenemedi', W / 2, H / 2);
      ctx.textAlign = 'left';
      return;
    }

    ctx.drawImage(baseImg, 0, 0, W, H);

    const top = items.find((p) => p.Kategori === 'Üst Giyim');
    const outer = items.find((p) => p.Kategori === 'Dış Giyim');
    const bottom = items.find((p) => p.Kategori === 'Alt Giyim');
    const shoe = items.find((p) => p.Kategori === 'Ayakkabı');

    // Upper garment: keep fixed 3/4 overshirt/shirt form regardless of T-shirt vs shirt!
    if (outer && top) {
      const outerImg = await loadImgElement((corsSafeImgMap && corsSafeImgMap[outer.ID]) || itemImage(outer));
      const outerFab = makeFabricPatternCanvas(outerImg, colorToHex(outer.Renk), 'Dış Giyim');
      applyGarmentLayer(ctx, baseImg, W, H, [MQ_MASKS.outerLeft, MQ_MASKS.outerRight], outerFab, colorToHex(outer.Renk), 0.90);

      const topImg = await loadImgElement((corsSafeImgMap && corsSafeImgMap[top.ID]) || itemImage(top));
      const topFab = makeFabricPatternCanvas(topImg, colorToHex(top.Renk), 'Üst Giyim');
      applyGarmentLayer(ctx, baseImg, W, H, [MQ_MASKS.innerTee], topFab, colorToHex(top.Renk), 0.88);
    } else if (outer || top) {
      const mainUpper = outer || top;
      const uImg = await loadImgElement((corsSafeImgMap && corsSafeImgMap[mainUpper.ID]) || itemImage(mainUpper));
      const uFab = makeFabricPatternCanvas(uImg, colorToHex(mainUpper.Renk), mainUpper.Kategori);
      applyGarmentLayer(ctx, baseImg, W, H, [MQ_MASKS.outerLeft, MQ_MASKS.outerRight], uFab, colorToHex(mainUpper.Renk), 0.90);
    }

    // Lower garment (fixed straight trousers form)
    if (bottom) {
      const bImg = await loadImgElement((corsSafeImgMap && corsSafeImgMap[bottom.ID]) || itemImage(bottom));
      const bFab = makeFabricPatternCanvas(bImg, colorToHex(bottom.Renk), 'Alt Giyim');
      applyGarmentLayer(ctx, baseImg, W, H, [MQ_MASKS.trousersLeft, MQ_MASKS.trousersRight], bFab, colorToHex(bottom.Renk), 0.88);
    }

    // Pixel-exact shoe recolor (matches ONLY warm brown leather pixels on base mannequin — zero box artifacts!)
    if (shoe) {
      const shRgb = hexToRgb(colorToHex(shoe.Renk));
      const x0 = Math.floor(W * 0.31);
      const y0 = Math.floor(H * 0.865);
      const rw = Math.floor(W * 0.34);
      const rh = Math.floor(H * 0.09);
      const imgData = ctx.getImageData(x0, y0, rw, rh);
      const d = imgData.data;
      const isWhiteShoe = (shRgb.r + shRgb.g + shRgb.b) / 3 > 205;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        // Brown leather on mannequin has strong red/green warmth over blue (pedestal & background are neutral dark gray)
        const warmth = r - b;
        if (warmth > 14 && r > 36 && r > g - 4) {
          const strength = Math.min(1, (warmth - 14) / 28);
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          let nr, ng, nb;
          if (isWhiteShoe) {
            const bright = Math.min(248, Math.round(145 + lum * 135));
            nr = Math.round(bright * (shRgb.r / 245));
            ng = Math.round(bright * (shRgb.g / 245));
            nb = Math.round(bright * (shRgb.b / 245));
          } else {
            const shade = 0.35 + lum * 1.15;
            nr = Math.min(255, Math.round(shRgb.r * shade));
            ng = Math.min(255, Math.round(shRgb.g * shade));
            nb = Math.min(255, Math.round(shRgb.b * shade));
          }
          d[i] = Math.round(r * (1 - strength) + nr * strength);
          d[i + 1] = Math.round(g * (1 - strength) + ng * strength);
          d[i + 2] = Math.round(b * (1 - strength) + nb * strength);
        }
      }
      ctx.putImageData(imgData, x0, y0);
    }
  }

  function renderSelectedPiecesStrip(stripEl, items) {
    if (!stripEl) return;
    if (!items.length) {
      stripEl.innerHTML = '<span class="muted-small">Henüz parça seçilmedi.</span>';
      return;
    }
    stripEl.innerHTML = items.map((p) => `
      <div class="strip-item" title="${escapeHtml(itemCodeLabel(p) + ' • ' + p['Adı'])}">
        <img src="${itemImage(p)}" alt="${escapeHtml(p['Adı'])}">
        <span>${escapeHtml(p['Adı'])}</span>
        <small>${escapeHtml(itemCodeLabel(p))}</small>
      </div>`).join('');
  }

  async function renderMannequinStage(targetKey, itemIds, showInstant) {
    const isModal = targetKey === 'modal';
    const canvas = $(isModal ? 'modal-mannequin-canvas' : 'ai-mannequin-canvas');
    const aiImg = $(isModal ? 'modal-mannequin-img' : 'ai-mannequin-generated-img');
    const loading = $(isModal ? 'modal-mq-loading' : 'mq-loading');
    const loadingText = $(isModal ? 'modal-mq-loading-text' : 'mq-loading-text');
    const strip = $(isModal ? 'modal-mq-selected-strip' : 'ai-mq-selected-strip');

    const pcs = (itemIds || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    renderSelectedPiecesStrip(strip, pcs);

    if (showInstant || !state.aiGeneratedUrls[targetKey]) {
      aiImg.classList.add('hidden');
      canvas.classList.remove('hidden');
    }

    loadingText.textContent = 'Kumaş dokuları mankene yansıtılıyor...';
    loading.classList.remove('hidden');
    try {
      const imgMap = await resolveCorsSafeImages(pcs);
      await renderStaticMannequin(canvas, pcs, imgMap);
    } finally {
      loading.classList.add('hidden');
    }
  }

  async function runRealisticAiTryOn(targetKey, itemIds, planId) {
    const key = getGeminiKey();
    if (!key) {
      toast('Gerçekçi AI ile Giydir için Ayarlar ekranından Gemini API anahtarı girin.', 'err');
      return;
    }
    const pcs = (itemIds || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    if (!pcs.length) { toast('Önce en az bir kıyafet seçin.', 'err'); return; }

    const isModal = targetKey === 'modal';
    const canvas = $(isModal ? 'modal-mannequin-canvas' : 'ai-mannequin-canvas');
    const aiImg = $(isModal ? 'modal-mannequin-img' : 'ai-mannequin-generated-img');
    const loading = $(isModal ? 'modal-mq-loading' : 'mq-loading');
    const loadingText = $(isModal ? 'modal-mq-loading-text' : 'mq-loading-text');

    loadingText.textContent = 'Gerçekçi AI stüdyo çekimi hazırlanıyor (gerçek ayakkabı dahil)...';
    loading.classList.remove('hidden');

    try {
      await ensureBaseMannequinLoaded();
      const imgMap = await resolveCorsSafeImages(pcs);

      const parts = [];
      if (state.baseMannequinDataUrl) {
        parts.push({ inline_data: { mime_type: 'image/jpeg', data: state.baseMannequinDataUrl.split(',')[1] } });
      }
      const descList = [];
      pcs.forEach((p, idx) => {
        const src = imgMap[p.ID];
        if (src && src.startsWith('data:image/')) {
          const [meta, b64] = src.split(',');
          const mime = (meta.match(/data:([^;]+);/) || [])[1] || 'image/jpeg';
          if (mime !== 'image/svg+xml') {
            parts.push({ inline_data: { mime_type: mime, data: b64 } });
            descList.push(`Image ${idx + 2}: ${p.Kategori} (${p.Alt_Kategori || ''}) — "${p['Adı']}" (${p.Renk})`);
          }
        } else {
          descList.push(`${p.Kategori}: ${p.Renk} ${p['Adı']}`);
        }
      });

      const prompt = `Keep the EXACT same matte dark-anthracite 3/4-angle faceless male mannequin, exact pose, circular dark pedestal, and minimalist dark gray studio background from Image 1.
Dress the mannequin realistically in these EXACT garments from the attached product photos:
${descList.join('\n')}
CRITICAL RULES:
- Preserve exact fabric texture, plaid/stripe/knit pattern, collar, buttons, and color of the shirt/jacket and trousers.
- For the shoes, faithfully recreate the EXACT sneaker/boot silhouette, stripes, logo placement, sole shape, and colorway from the attached shoe photo (do NOT substitute generic brown leather shoes).
- Natural studio lighting, realistic fabric folds, crisp high-resolution fashion catalog photography. No text, no watermarks, no UI buttons.`;

      parts.unshift({ text: prompt });

      // Dynamically discover active Gemini image-generation models on generativelanguage.googleapis.com
      let modelsToTry = [];
      try {
        if (!state._discoveredImgModels) {
          const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}&pageSize=100`);
          const listData = await listRes.json().catch(() => ({}));
          if (listRes.ok && Array.isArray(listData.models)) {
            const imgModels = listData.models
              .filter((m) => {
                const n = String(m.name || '').toLowerCase();
                const methods = m.supportedGenerationMethods || [];
                return methods.includes('generateContent') && (n.includes('image') || n.includes('banana'));
              })
              .map((m) => String(m.name).replace(/^models\//, ''));
            imgModels.sort((a, b) => {
              const score = (x) => (x.includes('3.') || x.includes('3-') ? 30 : (x.includes('2.5') ? 20 : 10)) + (x.includes('flash') ? 5 : 0);
              return score(b) - score(a);
            });
            state._discoveredImgModels = imgModels;
          }
        }
        modelsToTry = state._discoveredImgModels ? [...state._discoveredImgModels] : [];
      } catch (ignore) {}

      // Fallback active model names on Gemini Developer API (never hit disabled Agent Platform API)
      ['gemini-2.5-flash-image', 'gemini-3.1-flash-image-preview', 'gemini-3-pro-image-preview', 'gemini-2.0-flash-exp-image-generation'].forEach((m) => {
        if (!modelsToTry.includes(m)) modelsToTry.push(m);
      });

      let generatedDataUrl = null;
      let lastErr = null;

      for (const m of modelsToTry) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(key)}`;
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts }],
              generationConfig: { responseModalities: ['IMAGE', 'TEXT'] }
            })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || data.error) {
            lastErr = (data.error && data.error.message) || (`HTTP ${res.status}`);
            continue;
          }
          const respParts = data.candidates?.[0]?.content?.parts || [];
          const imgPart = respParts.find((p) => p.inlineData || p.inline_data);
          if (imgPart) {
            const idata = imgPart.inlineData || imgPart.inline_data;
            generatedDataUrl = `data:${idata.mimeType || idata.mime_type || 'image/png'};base64,${idata.data}`;
            break;
          }
        } catch (err) {
          lastErr = err.message;
        }
      }

      if (!generatedDataUrl) {
        const cleanMsg = /quota|billing|limit:\s*0/i.test(String(lastErr || ''))
          ? 'Görsel üretim modeli için hesabınızda aktif kota/faturalandırma bulunmuyor; Anlık Önizleme kullanabilirsiniz.'
          : (lastErr ? String(lastErr).slice(0, 180) : 'Bu API anahtarında görsel üretim modeli aktif değil.');
        throw new Error(cleanMsg);
      }

      state.aiGeneratedUrls[targetKey] = generatedDataUrl;
      aiImg.src = generatedDataUrl;
      aiImg.classList.remove('hidden');
      canvas.classList.add('hidden');
      toast('Gerçekçi AI kombin görseli hazır!', 'ok');

      // Save automatically to 04_AI_Kombin_ve_Manken_Gorselleri/ on Drive
      if (state.settings.gasUrl) {
        queueDriveTask(async () => {
          try {
            const res = await gasPost({
              action: 'saveMannequinImage',
              planId: planId || '',
              imageBase64: generatedDataUrl.split(',')[1],
              imageMime: 'image/png',
              fileName: `kilik_ai_kombin_${todayIso()}_${Date.now()}`
            });
            if (res.ok && planId) {
              const p = state.plans.find((x) => x.Plan_ID === planId);
              if (p) p.AI_Manken_Gorsel_URL = res.imageUrl;
              saveLocal();
            }
            if (res.ok) toast('AI görsel Drive (04_AI_Kombin_ve_Manken_Gorselleri) klasörüne kaydedildi!', 'ok');
          } catch (ignore) {}
        });
      }
    } catch (err) {
      toast('AI Giydirme: ' + err.message, 'err');
    } finally {
      loading.classList.add('hidden');
    }
  }

  /* ---------- Smart Weekly Rotation (uses Temiz_Adet > 0!) ---------- */
  function isRainyCode(code) { return [51, 53, 55, 61, 63, 65, 80, 81, 82, 95].includes(Number(code)); }

  function pickOutfitForDay({ dateIso, occasionText, usedTopIds, usedBottomHistory, sameDayIds, excludedSignatures, noRepeat }) {
    const clean = state.items.filter(isItemClean);
    if (!clean.length) return { title: 'Temiz Parça Yok', itemIds: [], reason: 'Temiz adedi > 0 olan kıyafet bulunamadı.', eventName: 'Günlük Kombin' };
    const noRepeatStrict = noRepeat !== undefined ? Boolean(noRepeat) : Boolean(state.settings.noRepeatWeek);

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
      if (temp <= 11) {
        if (item.Mevsim === 'Kış') s += 10; else if (item.Mevsim === 'Mevsimlik') s += 5; else s -= 12;
        if (/kısa kollu|şort/.test(tags + ' ' + notes + ' ' + name)) s -= 15;
      } else if (temp <= 19) {
        if (item.Mevsim === 'Mevsimlik') s += 9; else if (item.Mevsim === 'Kış') s += 4; else s -= 2;
      } else {
        if (item.Mevsim === 'Yaz') s += 10; else if (item.Mevsim === 'Mevsimlik') s += 5; else s -= 10;
      }
      if (rainy && /yağmur|su itici|bot|mont/.test(tags + ' ' + notes + ' ' + name)) s += 6;
      if (wantFormal && (item.Tarz === 'İş' || item.Tarz === 'Şık')) s += 8;
      else if ((wantSport || isWeekend) && (item.Tarz === 'Spor' || item.Tarz === 'Günlük')) s += 6;
      else if (item.Tarz === 'Günlük' || item.Tarz === 'İş') s += 4;
      Object.keys(COLOR_HEX).forEach((c) => {
        if (p.includes(c.toLowerCase()) && String(item.Renk || '').toLowerCase().includes(c.toLowerCase())) s += 10;
      });
      if (sameSet.has(item.ID)) s -= 60;
      if (item.Kategori === 'Üst Giyim' && topUsedSet.has(item.ID)) {
        // Multi-qty items (e.g. 3x black tee) can still be reused more gently if clean count > 1
        if (noRepeatStrict && Number(item.Temiz_Adet || 1) <= 1) s -= 120;
        else s -= Number(item.Temiz_Adet || 1) > 1 ? 12 : 45;
      }
      if (item.Kategori === 'Alt Giyim') {
        const lastIdx = bottomHist.lastIndexOf(item.ID);
        if (noRepeatStrict && lastIdx !== -1 && Number(item.Temiz_Adet || 1) <= 1) s -= 100;
        else if (lastIdx === bottomHist.length - 1 && bottomHist.length > 0) s -= 40;
        else if (lastIdx !== -1) s -= 10 * (bottomHist.length - lastIdx <= 2 ? 2 : 1);
      }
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
    const maxTops = Math.min(tops.length, 14);
    const maxBots = Math.min(bottoms.length, 12);
    for (let ti = 0; ti < Math.max(1, maxTops); ti++) {
      for (let bi = 0; bi < Math.max(1, maxBots); bi++) {
        const chosen = [tops[ti], bottoms[bi], outers[0], shoes[0], accs[0]].filter(Boolean);
        if (!chosen.length) continue;
        const cIds = chosen.map((x) => x.ID);
        if (isOutfitBlacklisted(cIds, state.blacklist)) continue;
        const sig = [...cIds].sort().join('|');
        if (exclSet.has(sig)) continue;
        let sc = (tops[ti] ? scoreItem(tops[ti]) : 0) + (bottoms[bi] ? scoreItem(bottoms[bi]) : 0);
        if (tops[ti] && bottoms[bi] && (neutralize(tops[ti].Renk) || neutralize(bottoms[bi].Renk))) sc += 5;
        sc += Math.random() * 1.6;
        if (sc > bestComboScore) { bestComboScore = sc; bestCombo = chosen; }
      }
    }
    // If still blocked (e.g. outer/shoe triggers a pair ban), try minimal top+bottom combination
    if (!bestCombo) {
      for (let ti = 0; ti < tops.length; ti++) {
        for (let bi = 0; bi < bottoms.length; bi++) {
          const minimal = [tops[ti], bottoms[bi]].filter(Boolean);
          if (!isOutfitBlacklisted(minimal.map((x) => x.ID), state.blacklist)) {
            bestCombo = minimal;
            break;
          }
        }
        if (bestCombo) break;
      }
    }
    if (!bestCombo) bestCombo = [];

    return {
      title: wantFormal ? 'Şık İş & Etkinlik Kombini' : (isWeekend ? 'Hafta Sonu Rahat Kombin' : 'Günün Dengeli Kombini'),
      eventName: wantFormal ? 'İş / Toplantı Kombini' : (isWeekend ? 'Hafta Sonu' : 'Günlük Kombin'),
      itemIds: bestCombo.map((x) => x.ID),
      source: 'fallback',
      reason: bestCombo.length
        ? `${temp}°C${rainy ? ' yağışlı' : ''} hava için nötr renk uyumu ve temiz rotasyonla hızlı eşleşme yapıldı.`
        : 'Yasaklı kurallar ve temiz stok kısıtıyla uygun kombin bulunamadı; kuralları gözden geçirin.'
    };
  }

  function smartAutoSelectMannequinIds() {
    const clean = state.items.filter(isItemClean);
    const active = state.items.filter(isItemActivePool);
    const picks = [];
    ['Üst Giyim', 'Alt Giyim', 'Dış Giyim', 'Ayakkabı', 'Aksesuar'].forEach((cat) => {
      const found = clean.find((i) => i.Kategori === cat) || active.find((i) => i.Kategori === cat);
      if (found) picks.push(found.ID);
    });
    return picks;
  }

  function scoreShoppingLocal(candidate) {
    const active = state.items.filter(isItemActivePool);
    const neutrals = ['siyah', 'beyaz', 'antrasit', 'gri', 'lacivert', 'bej', 'ekru'];
    const candColor = String(candidate.Renk || '').toLowerCase();
    const isNeutral = neutrals.some((n) => candColor.includes(n));
    const matched = active.filter((i) => i.Kategori !== candidate.Kategori && (i.Tarz === candidate.Tarz || i.Tarz === 'Günlük' || candidate.Tarz === 'Günlük') && (isNeutral || neutrals.some((n) => String(i.Renk || '').toLowerCase().includes(n))));
    const dupCount = active.filter((i) => i.Kategori === candidate.Kategori && String(i.Renk || '').toLowerCase() === candColor).length;
    const score = Math.max(25, Math.min(97, Math.round(62 + (isNeutral ? 16 : 6) + Math.min(18, matched.length * 3) - dupCount * 12)));
    const combos = Math.max(1, Math.min(matched.length + 1, 8));
    return {
      score,
      verdict: score >= 82 ? 'Kesinlikle Alınabilir' : (score >= 65 ? 'İyi Uyum — Düşünülebilir' : 'Tekrar / Uyum Riski'),
      combos,
      matchedIds: matched.slice(0, 6).map((x) => x.ID),
      summary: `Bu parça dolabındaki ${matched.slice(0, 3).map((x) => x['Adı']).join(', ') || 'mevcut parçalar'} ile yaklaşık ${combos} farklı kombin çıkarır.`,
      advice: dupCount > 0 ? `Aynı kategori ve renkte ${dupCount} benzer parça zaten var.` : `${candidate.Renk || 'Bu renk'}, mevcut dolabınızla uyumlu.`
    };
  }

  /* ---------- Views & Rendering ---------- */
  const VIEW_TITLES = { dashboard: 'Gardırop Özeti', wardrobe: 'Dolabım', calendar: 'Haftalık Takvim', ai: 'Stil AI & Manken', settings: 'Ayarlar' };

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
    updateBlacklistBadges();
    renderBlacklistManager();
    updateSyncBadges(state.isGasConnected, undefined, state.isSyncing);
    updateGeminiKeyHint();
    const chatLbl = $('ai-chat-mode-label');
    if (chatLbl) chatLbl.textContent = getGeminiKey() ? `Gemini ${state.settings.geminiModel} · Gardırobunuza bağlı` : 'Yerel akıllı yanıt modu (API anahtarı yok)';
  }

  function renderDashboard() {
    const activeAll = state.items.filter(isItemActivePool);
    const totalCleanUnits = state.items.reduce((s, i) => s + Number(i.Temiz_Adet || 0), 0);
    const totalDirtyUnits = state.items.reduce((s, i) => s + Number(i.Kirli_Adet || 0), 0);
    const totalArchUnits = state.items.reduce((s, i) => s + Number(i.Eski_Adet || 0), 0);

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
          <div class="today-thumbs">${pcs.map((p) => `<div class="today-thumb" data-detail-id="${escapeHtml(p.ID)}" style="cursor:pointer"><img src="${itemImage(p)}" alt="${escapeHtml(p['Adı'])}"><span>${escapeHtml(itemCodeLabel(p) ? itemCodeLabel(p) + ' · ' : '')}${escapeHtml(p['Adı'])}</span></div>`).join('')}</div>
          <div class="btn-group mt-16">
            <button class="btn btn-sm btn-silver" type="button" id="dash-today-mq">Mankende Gör</button>
            ${!plan.Giyildi_Mi ? `<button class="btn btn-sm btn-primary" type="button" id="dash-today-worn">Giyildi ✓</button>` : ''}
          </div>`;
        if ($('dash-today-mq')) $('dash-today-mq').onclick = () => openMannequinModal(plan.Plan_ID, pcs.map((x) => x.ID), plan.Etkinlik_Adi || 'Bugünün Kılığı');
        if ($('dash-today-worn')) $('dash-today-worn').onclick = () => openWornModal(plan.Plan_ID);
        todayBox.querySelectorAll('[data-detail-id]').forEach((el) => { el.onclick = () => openDetailModal(el.dataset.detailId); });
      }
    }

    const kpiBox = $('dash-kpis');
    if (kpiBox) {
      kpiBox.innerHTML = `
        <div class="kpi-card"><div class="kpi-label">Aktif Model</div><div class="kpi-value">${state.isSyncing ? '…' : activeAll.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">Temiz Adet</div><div class="kpi-value" style="color:var(--ok)">${state.isSyncing ? '…' : totalCleanUnits}</div></div>
        <div class="kpi-card"><div class="kpi-label">Bu Hafta Planlı</div><div class="kpi-value" style="color:var(--gold)">${state.isSyncing ? '…' : weekPlannedCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">Kirli / Eski</div><div class="kpi-value" style="color:var(--muted)">${state.isSyncing ? '…' : `${totalDirtyUnits} / ${totalArchUnits}`}</div></div>`;
    }

    const catBox = $('dash-category-bars');
    if (catBox) {
      const total = Math.max(1, activeAll.length);
      if ($('dash-active-ratio')) $('dash-active-ratio').textContent = `${activeAll.length} aktif model`;
      catBox.innerHTML = Object.keys(CATEGORIES).map((cat) => {
        const count = activeAll.filter((i) => i.Kategori === cat).length;
        const pct = Math.round((count / total) * 100);
        return `<div class="cat-bar-row"><div class="cat-bar-top"><span>${escapeHtml(cat)}</span><strong>${count} (${pct}%)</strong></div><div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct}%"></div></div></div>`;
      }).join('');
    }

    const topBox = $('dash-top-worn');
    if (topBox) {
      const top5 = [...activeAll].sort((a, b) => Number(b.Giyilme_Sayisi || 0) - Number(a.Giyilme_Sayisi || 0)).slice(0, 5);
      topBox.innerHTML = top5.length
        ? top5.map((item) => `<div class="mini-item" data-detail-id="${escapeHtml(item.ID)}"><img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}"><div class="mini-item-info"><div class="mini-item-name">${escapeHtml(item['Adı'])}</div><div class="mini-item-meta">${escapeHtml(item.Alt_Kategori || item.Kategori)} · ${escapeHtml(item.Renk)}</div></div><span class="badge badge-gold">${Number(item.Giyilme_Sayisi || 0)}×</span></div>`).join('')
        : '<p class="muted-small">Henüz veri yok.</p>';
      topBox.querySelectorAll('[data-detail-id]').forEach((el) => { el.onclick = () => openDetailModal(el.dataset.detailId); });
    }

    const unworn = activeAll.filter((item) => Number(item.Giyilme_Sayisi || 0) === 0);
    if ($('dash-unworn-count')) $('dash-unworn-count').textContent = `${unworn.length} parça`;
    const unwornBox = $('dash-unworn-list');
    if (unwornBox) {
      unwornBox.innerHTML = unworn.length
        ? unworn.slice(0, 8).map((item) => `<div class="unworn-item"><img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}"><div class="mini-item-info"><div class="mini-item-name">${escapeHtml(item['Adı'])}</div><div class="mini-item-meta">${escapeHtml(item.Mevsim)} · ${escapeHtml(item.Tarz)} · Henüz giyilmedi</div></div><button class="btn btn-sm btn-ghost" data-archive-id="${escapeHtml(item.ID)}" type="button">Arşivle</button></div>`).join('')
        : '<p class="muted-small">Harika! Tüm aktif parçalarınızı kullanıyorsunuz.</p>';
      unwornBox.querySelectorAll('[data-archive-id]').forEach((btn) => { btn.onclick = () => archiveOne(btn.dataset.archiveId); });
    }
  }

  function renderWardrobe() {
    const chipsBox = $('wardrobe-cat-chips');
    if (chipsBox && !chipsBox.children.length) {
      chipsBox.innerHTML = ['Tümü', ...Object.keys(CATEGORIES)].map((c) => `<button class="chip-btn ${c === 'Tümü' ? 'active' : ''}" data-cat="${escapeHtml(c)}" type="button">${escapeHtml(c)}</button>`).join('');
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
      if (f.status === 'aktif_hepsi' && !isItemActivePool(item)) return false;
      if (f.status === 'Aktif' && !isItemClean(item)) return false;
      if (f.status === 'Kirlide' && Number(item.Kirli_Adet || 0) === 0) return false;
      if (f.status === 'Eskiler' && Number(item.Eski_Adet || 0) === 0) return false;
      if (f.category !== 'Tümü' && item.Kategori !== f.category) return false;
      if (f.season && item.Mevsim !== f.season) return false;
      if (f.style && item.Tarz !== f.style) return false;
      if (q) {
        const hay = [item.Kod, item['Adı'], item.Kategori, item.Alt_Kategori, item.Renk, item.Notlar, item.AI_Etiketleri].join(' ').toLowerCase();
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
      const hasClean = isItemClean(item);
      const stClass = isItemFullyArchived(item) ? 'archive' : (hasClean ? '' : 'dirty');
      const stLabel = isItemFullyArchived(item) ? 'Eskiler' : (hasClean ? 'Temiz' : 'Kirlide');
      const isMulti = Number(item.Toplam_Adet || 1) > 1;
      return `
        <article class="item-card" data-item-id="${escapeHtml(item.ID)}">
          <div class="item-img-wrap">
            <img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}" loading="lazy">
            <span class="item-status-pill ${stClass}">${escapeHtml(stLabel)}</span>
            ${isMulti ? `<span class="item-qty-badge">${item.Toplam_Adet}x</span>` : ''}
            ${item.Kod ? `<span class="item-code-pill">${escapeHtml(item.Kod)}</span>` : ''}
            <span class="item-wear-pill">${Number(item.Giyilme_Sayisi || 0)}×</span>
          </div>
          <div class="item-body">
            <div class="item-name">${escapeHtml(item['Adı'])}</div>
            <div class="item-sub">${escapeHtml(item.Alt_Kategori || item.Kategori)} · ${escapeHtml(item.Mevsim)}</div>
            ${isMulti ? `<div class="item-qty-summary">${escapeHtml(formatQtySummary(item))}</div>` : ''}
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

  /* ---------- Weekly Calendar ---------- */
  function renderCalendar() {
    const monIso = getMondayIso(state.weekOffset);
    const sunIso = addDays(monIso, 6);
    const monD = parseIso(monIso);
    const sunD = parseIso(sunIso);
    if ($('cal-week-label')) $('cal-week-label').textContent = `${monD.getDate()} ${TR_MONTHS[monD.getMonth()]} — ${sunD.getDate()} ${TR_MONTHS[sunD.getMonth()]} ${sunD.getFullYear()}`;
    if ($('cal-no-repeat-toggle')) $('cal-no-repeat-toggle').checked = state.settings.noRepeatWeek !== false;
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
        const src = String(plan.Kaynak || '').toLowerCase();
        const srcBadge = src === 'ai'
          ? '<span class="source-badge ai">✨ YZ Önerisi</span>'
          : (src === 'fallback' ? '<span class="source-badge fallback">⚙️ Hızlı Eşleşme</span>' : '<span class="source-badge manual">✎ Manuel</span>');
        return `
          <div class="plan-slot ${isExtra ? 'extra' : ''} ${plan.Giyildi_Mi ? 'worn' : ''}">
            <div class="plan-slot-head">
              <span class="plan-slot-title">${isExtra ? '★ ' : ''}${escapeHtml(plan.Etkinlik_Adi || plan.Zaman_Dilimi)}</span>
              ${plan.Giyildi_Mi ? '<span class="badge badge-ok">Giyildi ✓</span>' : `<span class="badge">${isExtra ? 'Ek Etkinlik' : 'Ana Kombin'}</span>`}
            </div>
            <div class="plan-meta-line">${srcBadge}</div>
            ${plan.Sebep ? `<p class="plan-reason ${src === 'ai' ? '' : 'fallback'}">${escapeHtml(plan.Sebep)}</p>` : ''}
            <div class="cal-piece-list">
              ${pcs.length
                ? pcs.map((p) => `
                  <button type="button" class="cal-piece-chip" data-detail-id="${escapeHtml(p.ID)}" title="${escapeHtml(itemCodeLabel(p) + ' • ' + p['Adı'])}">
                    <img src="${itemImage(p)}" alt="${escapeHtml(p['Adı'])}" loading="lazy">
                    <div class="cal-piece-chip-info">
                      <span class="cal-piece-code">${escapeHtml(itemCodeLabel(p))}</span>
                      <span class="cal-piece-name">${escapeHtml(shortItemName(p['Adı'], 20))}</span>
                    </div>
                  </button>`).join('')
                : '<span class="muted-small">Parça seçilmemiş</span>'}
            </div>
            <div class="plan-slot-actions">
              ${!plan.Giyildi_Mi
                ? `<button class="btn btn-sm btn-primary" data-act="worn" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Giyildi ✓</button>
                   <button class="btn btn-sm btn-silver" data-act="swap" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Değiştir ↻</button>`
                : `<button class="btn btn-sm btn-ghost" data-act="unworn" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Geri Al</button>`}
              <button class="btn btn-sm btn-silver" data-act="mq" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Mankende</button>
              <button class="btn btn-sm btn-ghost" data-act="edit" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Düzenle</button>
              <button class="btn btn-sm btn-danger-ghost" data-act="ban" data-plan="${escapeHtml(plan.Plan_ID)}" type="button" title="Bu kombini bir daha yapma">🚫</button>
              <button class="btn btn-sm btn-danger-ghost" data-act="del" data-plan="${escapeHtml(plan.Plan_ID)}" type="button">Sil</button>
            </div>
          </div>`;
      };

      html += `
        <article class="day-card ${isToday ? 'today' : ''}">
          <div class="day-head">
            <div><div class="day-name">${TR_DAYS[d.getDay()]} ${isToday ? '<span class="badge badge-gold">Bugün</span>' : ''}</div><div class="day-date-str">${d.getDate()} ${TR_MONTHS[d.getMonth()]} ${d.getFullYear()}</div></div>
            ${w ? `<div class="day-weather" title="${escapeHtml(wMeta.text)}"><span>${wMeta.icon}</span><span>${w.max}° / ${w.min}°</span></div>` : '<span class="muted-small">—</span>'}
          </div>
          ${mainPlan ? renderSlot(mainPlan, false) : `<button class="empty-slot-btn" data-add-plan="${iso}" data-slot="Ana Kombin" type="button">+ Ana Kombin Seç</button>`}
          ${extraPlans.map((ep) => renderSlot(ep, true)).join('')}
          <button class="btn btn-sm btn-ghost" data-add-plan="${iso}" data-slot="Ek Etkinlik-Toplantı" type="button">+ Ek Kombin Ekle (Toplantı / Etkinlik)</button>
        </article>`;
    }

    wrap.innerHTML = html;
    wrap.querySelectorAll('[data-add-plan]').forEach((btn) => { btn.onclick = () => openPlanModal({ date: btn.dataset.addPlan, slot: btn.dataset.slot }); });
    wrap.querySelectorAll('[data-detail-id]').forEach((chip) => { chip.onclick = () => openDetailModal(chip.dataset.detailId); });
    wrap.querySelectorAll('[data-act]').forEach((btn) => {
      const planId = btn.dataset.plan;
      const act = btn.dataset.act;
      btn.onclick = () => {
        if (act === 'worn') openWornModal(planId);
        if (act === 'unworn') unmarkPlanWorn(planId);
        if (act === 'swap') swapSinglePlan(planId);
        if (act === 'edit') openPlanModal({ planId });
        if (act === 'del') deletePlan(planId);
        if (act === 'ban') {
          const plan = state.plans.find((p) => p.Plan_ID === planId);
          if (plan) openBanModal(plan.Kiyafet_ID_Listesi || [], plan.Plan_ID);
        }
        if (act === 'mq') {
          const plan = state.plans.find((p) => p.Plan_ID === planId);
          if (plan) openMannequinModal(plan.Plan_ID, plan.Kiyafet_ID_Listesi || [], plan.Etkinlik_Adi || `${plan.Tarih} Kombini`);
        }
      };
    });
  }

  async function fillEntireWeek(onlyEmpty) {
    const cleanItems = state.items.filter(isItemClean);
    if (!cleanItems.length) { toast('Dolabınızda temiz kıyafet (Temiz_Adet > 0) yok.', 'err'); return; }
    const noRepeat = state.settings.noRepeatWeek !== false;
    const monIso = getMondayIso(state.weekOffset);
    const weekDates = Array.from({ length: 7 }, (_, i) => addDays(monIso, i));
    const existingMain = state.plans.filter((p) => weekDates.includes(p.Tarih) && p.Zaman_Dilimi === 'Ana Kombin');
    const unwornExisting = existingMain.filter((p) => !p.Giyildi_Mi);
    let overwriteUnworn = false;
    if (!onlyEmpty && existingMain.length > 0 && unwornExisting.length > 0) {
      if (existingMain.length >= 7) {
        if (!confirm('Bu hafta zaten tamamen dolu. "Giyildi" işaretlenmemiş günler yeniden oluşturulsun mu?')) return;
        overwriteUnworn = true;
      } else {
        overwriteUnworn = confirm('Bazı günler zaten planlı.\n\n• Tamam: Giyilmemiş tüm günleri yeniden doldur\n• İptal: Sadece boş günleri doldur');
      }
    }

    const targetDates = weekDates.filter((iso) => {
      const existing = state.plans.find((p) => p.Tarih === iso && p.Zaman_Dilimi === 'Ana Kombin');
      return !(existing && (existing.Giyildi_Mi || !overwriteUnworn));
    });
    if (!targetDates.length) { toast('Doldurulacak boş gün kalmadı.', 'ok'); return; }

    const usedTopIds = [];
    const usedBottomHistory = [];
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

    const fillBtn = $('btn-cal-fill-week');
    if (fillBtn) { fillBtn.disabled = true; fillBtn.textContent = '✨ YZ Planlıyor...'; }

    let aiDayMap = {};
    let usedFallbackReason = '';
    if (isLikelyValidGeminiKey(getGeminiKey())) {
      try {
        const catalog = cleanItems.map((i) => ({
          id: i.ID, kod: itemCodeLabel(i), ad: i['Adı'], kat: i.Kategori,
          alt: i.Alt_Kategori, renk: i.Renk, mevsim: i.Mevsim, tarz: i.Tarz,
          temiz: i.Temiz_Adet, giyilme: Number(i.Giyilme_Sayisi || 0)
        }));
        const daysPayload = targetDates.map((iso) => {
          const w = state.weather && state.weather.daily && state.weather.daily[iso];
          const wMeta = w ? (WMO_MAP[w.code] || { text: 'Bulutlu' }) : null;
          return {
            tarih: iso,
            gun: TR_DAYS[parseIso(iso).getDay()],
            hava: w ? `${w.max}°C/${w.min}°C (${wMeta.text}${isRainyCode(w.code) ? ', yağışlı' : ''})` : 'Bilinmiyor'
          };
        });
        const prompt = `Sen erkek stil danışmanısın. Kullanıcı ${state.settings.Boy || 183} cm, şehir: ${state.settings.Sehir || 'İstanbul/Sultanbeyli'}.
Aşağıdaki günler için SADECE verilen TEMİZ kıyafetlerden haftalık kombin planı oluştur.
KURALLAR:
1. ${noRepeat ? 'HAFTALIK TEKRARSIZ MOD AÇIK: temiz adedi 1 olan üst ve alt giyimleri aynı hafta içinde KESİNLİKLE tekrar kullanma; bu hafta zaten kullanılan ID\'ler: ' + JSON.stringify([...new Set([...usedTopIds, ...usedBottomHistory])]) : 'Üst giyimleri haftaya dengeli dağıt, art arda aynı pantolonu seçme (temiz adet > 1 değilse).'}
2. Hava durumuna (sıcaklık ve yağış) ve hafta içi/sonu tarzına dikkat et.
3. YASAKLI / KARA LİSTE KURALLARINA KESİNLİKLE UY — yasaklı ikilileri veya kombinleri ASLA üretme:
${formatBlacklistForPrompt()}
4. Her gün için 1 kısa Türkçe sebep cümlesi yaz ("reason").
SADECE JSON döndür: {"days":[{"tarih":"YYYY-MM-DD","eventName":"Günlük Kombin","itemIds":["ID1","ID2"],"reason":"1 cümlelik Türkçe sebep"}]}.
Günler: ${JSON.stringify(daysPayload)}
Temiz Dolap: ${JSON.stringify(catalog)}`;
        const aiRes = await callGemini([{ text: prompt }], true);
        const list = Array.isArray(aiRes?.days) ? aiRes.days : [];
        list.forEach((d) => {
          if (!d || !d.tarih || !Array.isArray(d.itemIds)) return;
          const validIds = [...new Set(d.itemIds.map(String))].filter((id) => cleanItems.some((c) => c.ID === id));
          if (validIds.length >= 2 && !isOutfitBlacklisted(validIds, state.blacklist)) {
            aiDayMap[d.tarih] = { eventName: d.eventName || 'Günlük Kombin', itemIds: validIds, reason: d.reason || 'YZ hava ve renk uyumuna göre seçti.' };
          }
        });
        if (Object.keys(aiDayMap).length === 0) usedFallbackReason = 'Gemini geçerli/yasaksız kombin döndürmedi.';
      } catch (err) {
        usedFallbackReason = 'Gemini hatası: ' + String(err.message || '').slice(0, 70);
      }
    } else {
      usedFallbackReason = 'Gemini API anahtarı girilmedi.';
    }

    if (fillBtn) { fillBtn.disabled = false; fillBtn.textContent = '✨ Tüm Haftayı Doldur'; }

    const batchPlans = [];
    let aiCount = 0;
    let fallbackCount = 0;
    targetDates.forEach((iso) => {
      const existing = state.plans.find((p) => p.Tarih === iso && p.Zaman_Dilimi === 'Ana Kombin');
      const w = state.weather && state.weather.daily && state.weather.daily[iso];
      let chosen;
      if (aiDayMap[iso]) {
        chosen = { ...aiDayMap[iso], source: 'ai' };
        aiCount++;
      } else {
        const sameDayIds = state.plans.filter((p) => p.Tarih === iso && p.Zaman_Dilimi !== 'Ana Kombin').flatMap((p) => p.Kiyafet_ID_Listesi || []);
        const fb = pickOutfitForDay({ dateIso: iso, occasionText: '', usedTopIds, usedBottomHistory, sameDayIds, excludedSignatures: [], noRepeat });
        chosen = { eventName: fb.eventName, itemIds: fb.itemIds, reason: fb.reason, source: 'fallback' };
        fallbackCount++;
      }
      if (!chosen.itemIds.length) return;
      const plan = {
        Plan_ID: existing ? existing.Plan_ID : generateId('PLN'),
        Tarih: iso, Gun_Adi: TR_DAYS[parseIso(iso).getDay()], Zaman_Dilimi: 'Ana Kombin',
        Etkinlik_Adi: chosen.eventName || 'Günlük Kombin', Kiyafet_ID_Listesi: chosen.itemIds,
        AI_Manken_Gorsel_URL: '', Hava_Durumu_Notu: w ? `${w.max}°/${w.min}°` : '', Giyildi_Mi: false,
        Kaynak: chosen.source, Sebep: chosen.reason || ''
      };
      if (existing) state.plans[state.plans.findIndex((p) => p.Plan_ID === existing.Plan_ID)] = plan;
      else state.plans.push(plan);
      batchPlans.push(plan);
      chosen.itemIds.forEach((id) => {
        const it = state.items.find((x) => x.ID === id);
        if (it && it.Kategori === 'Üst Giyim') usedTopIds.push(id);
        if (it && it.Kategori === 'Alt Giyim') usedBottomHistory.push(id);
      });
    });

    if (!batchPlans.length) { toast('Uygun temiz kombin üretilemedi (kara listeyi kontrol edin).', 'err'); return; }
    saveLocal(); renderCalendar(); renderDashboard();
    if (aiCount > 0 && fallbackCount === 0) {
      toast(`✨ ${aiCount} gün Gemini YZ tarafından planlandı!`, 'ok');
    } else if (aiCount > 0) {
      toast(`✨ ${aiCount} gün YZ, ⚙️ ${fallbackCount} gün hızlı eşleşme ile dolduruldu.`, 'ok');
    } else {
      toast(`⚙️ Hızlı eşleşme kullanıldı (${usedFallbackReason}) — ${fallbackCount} gün planlandı.`, '');
    }
    if (state.settings.gasUrl) queueDriveTask(() => gasPost({ action: 'savePlansBatch', plans: batchPlans }).catch(() => {}));
  }

  async function swapSinglePlan(planId, silentBanner) {
    const planIdx = state.plans.findIndex((p) => p.Plan_ID === planId);
    if (planIdx === -1) return;
    const plan = state.plans[planIdx];
    if (plan.Giyildi_Mi) { toast('Giyildi işaretli kombin değiştirilemez; önce "Geri Al" yapın.', 'err'); return; }
    const oldSig = [...(plan.Kiyafet_ID_Listesi || [])].sort().join('|');
    if (!state.rejectedCombosByPlan[planId]) state.rejectedCombosByPlan[planId] = [];
    if (oldSig && !state.rejectedCombosByPlan[planId].includes(oldSig)) state.rejectedCombosByPlan[planId].push(oldSig);

    const targetDate = plan.Tarih;
    const monIso = getMondayIso(state.weekOffset);
    const weekDates = Array.from({ length: 7 }, (_, i) => addDays(monIso, i));
    const prevDate = addDays(targetDate, -1);
    const nextDate = addDays(targetDate, 1);
    const usedTopIds = [], usedBottomHistory = [], sameDayIds = [];
    state.plans.forEach((other) => {
      if (other.Plan_ID === planId) return;
      if (other.Tarih === targetDate) sameDayIds.push(...(other.Kiyafet_ID_Listesi || []));
      else if (weekDates.includes(other.Tarih)) {
        (other.Kiyafet_ID_Listesi || []).forEach((id) => {
          const it = state.items.find((x) => x.ID === id);
          if (it && it.Kategori === 'Üst Giyim') usedTopIds.push(id);
          if (it && it.Kategori === 'Alt Giyim' && (other.Tarih === prevDate || other.Tarih === nextDate)) usedBottomHistory.push(id);
        });
      }
    });

    const cleanItems = state.items.filter(isItemClean);
    let nextPick = null;
    let fallbackNote = '';
    const w = state.weather && state.weather.daily && state.weather.daily[targetDate];

    if (isLikelyValidGeminiKey(getGeminiKey()) && cleanItems.length >= 2) {
      if (!silentBanner) toast(`${plan.Gun_Adi} için YZ yeni kombin hazırlıyor...`, '');
      try {
        const catalog = cleanItems.map((i) => ({ id: i.ID, kod: itemCodeLabel(i), ad: i['Adı'], kat: i.Kategori, alt: i.Alt_Kategori, renk: i.Renk, mevsim: i.Mevsim, tarz: i.Tarz, temiz: i.Temiz_Adet }));
        const prompt = `Sadece ${plan.Tarih} (${plan.Gun_Adi}) günü için "${plan.Etkinlik_Adi || 'Günlük Kombin'}" adına ALTERNATİF bir erkek kombini öner.
Hava: ${w ? `${w.max}°C/${w.min}°C` : 'Bilinmiyor'}.
Bu gün için DAHA ÖNCE REDDEDİLEN imza: ${JSON.stringify(state.rejectedCombosByPlan[planId])}. Aynı kombini tekrar önerme!
YASAKLI / KARA LİSTE KURALLARI (ASLA kullanma):
${formatBlacklistForPrompt()}
SADECE JSON döndür: {"itemIds":["ID1","ID2"],"reason":"1 cümlelik Türkçe sebep"}.
Temiz Dolap: ${JSON.stringify(catalog)}`;
        const ai = await callGemini([{ text: prompt }], true);
        const validIds = [...new Set((ai.itemIds || []).map(String))].filter((id) => cleanItems.some((c) => c.ID === id));
        const newSig = [...validIds].sort().join('|');
        if (validIds.length >= 2 && !state.rejectedCombosByPlan[planId].includes(newSig) && !isOutfitBlacklisted(validIds, state.blacklist)) {
          nextPick = { itemIds: validIds, source: 'ai', reason: ai.reason || 'Gemini YZ alternatif olarak seçti.' };
        } else {
          fallbackNote = 'YZ önerisi filtreye takıldı';
        }
      } catch (err) {
        fallbackNote = 'YZ erişilemedi';
      }
    }

    if (!nextPick) {
      const fb = pickOutfitForDay({ dateIso: targetDate, occasionText: plan.Etkinlik_Adi || '', usedTopIds, usedBottomHistory, sameDayIds, excludedSignatures: state.rejectedCombosByPlan[planId] });
      if (!fb.itemIds.length) {
        state.rejectedCombosByPlan[planId] = [oldSig];
        const retryFb = pickOutfitForDay({ dateIso: targetDate, occasionText: plan.Etkinlik_Adi || '', usedTopIds, usedBottomHistory, sameDayIds, excludedSignatures: [] });
        nextPick = { itemIds: retryFb.itemIds, source: 'fallback', reason: retryFb.reason };
      } else {
        nextPick = { itemIds: fb.itemIds, source: 'fallback', reason: fb.reason };
      }
    }
    if (!nextPick.itemIds.length) { toast('Yasaklı kurallar dışında uygun temiz kombin bulunamadı.', 'err'); return; }

    const updatedPlan = { ...plan, Kiyafet_ID_Listesi: nextPick.itemIds, AI_Manken_Gorsel_URL: '', Kaynak: nextPick.source, Sebep: nextPick.reason };
    state.plans[planIdx] = updatedPlan;
    saveLocal(); renderCalendar(); renderDashboard();
    if (!silentBanner) {
      if (nextPick.source === 'ai') toast(`✨ ${plan.Gun_Adi} kombini Gemini YZ ile yenilendi.`, 'ok');
      else toast(`⚙️ ${plan.Gun_Adi} kombini hızlı eşleşmeyle yenilendi${fallbackNote ? ` (${fallbackNote})` : ''}.`, '');
    }
    if (state.settings.gasUrl) queueDriveTask(() => gasPost({ action: 'savePlan', plan: updatedPlan }).catch(() => {}));
  }

  /* ---------- Render AI View ---------- */
  function renderAiView() {
    const ind = $('ai-mode-indicator');
    const key = getGeminiKey();
    if (ind) {
      if (key) ind.innerHTML = `● Gemini API aktif (<strong>${escapeHtml(state.settings.geminiModel)}</strong>) · Boy: ${escapeHtml(state.settings.Boy || 183)} cm`;
      else ind.innerHTML = '○ Gemini anahtarı yok — Anlık Önizleme &amp; yerel akıllı öneri aktif.';
    }
    if ($('mq-height-badge')) $('mq-height-badge').textContent = `${state.settings.Boy || 183} cm`;
    if ($('ai-combo-date') && !$('ai-combo-date').value) $('ai-combo-date').value = addDays(todayIso(), 1);
    const shopCat = $('shop-cat');
    if (shopCat && !shopCat.children.length) shopCat.innerHTML = Object.keys(CATEGORIES).map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');

    const mqPicker = $('mq-piece-picker');
    if (mqPicker) {
      const actives = state.items.filter(isItemActivePool);
      if (!state.selectedMqItemIds.size && actives.length) smartAutoSelectMannequinIds().forEach((id) => state.selectedMqItemIds.add(id));
      mqPicker.innerHTML = actives.map((item) => `
        <div class="mq-pick-card ${state.selectedMqItemIds.has(item.ID) ? 'selected' : ''}" data-mq-id="${escapeHtml(item.ID)}">
          <img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}" loading="lazy">
          <span>${escapeHtml(item['Adı'])}</span>
        </div>`).join('');
      mqPicker.querySelectorAll('[data-mq-id]').forEach((card) => {
        card.onclick = () => {
          const id = card.dataset.mqId;
          const item = state.items.find((x) => x.ID === id);
          if (state.selectedMqItemIds.has(id)) state.selectedMqItemIds.delete(id);
          else {
            if (item) {
              for (const sid of [...state.selectedMqItemIds]) {
                const sit = state.items.find((x) => x.ID === sid);
                if (sit && sit.Kategori === item.Kategori) state.selectedMqItemIds.delete(sid);
              }
            }
            state.selectedMqItemIds.add(id);
          }
          state.aiGeneratedUrls.ai = '';
          renderAiView();
        };
      });
    }

    if ($('ai-panel-mannequin')?.classList.contains('active')) {
      renderMannequinStage('ai', [...state.selectedMqItemIds], !state.aiGeneratedUrls.ai);
    }
  }

  function renderSettings() {
    if ($('set-gas-url')) $('set-gas-url').value = state.settings.gasUrl || '';
    if ($('set-gemini-key')) $('set-gemini-key').value = state.settings.Gemini_API_Anahtari || '';
    if ($('set-gemini-model')) $('set-gemini-model').value = state.settings.geminiModel || 'gemini-3.5-flash-lite';
    if ($('set-city')) $('set-city').value = state.settings.Sehir || 'İstanbul/Sultanbeyli';
    if ($('set-height')) $('set-height').value = state.settings.Boy || '183';
    if ($('set-theme')) $('set-theme').value = state.settings.Tema || 'Koyu';
    updateGeminiKeyHint();
  }

  /* ---------- Modals & Quantity Actions ---------- */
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
    document.querySelectorAll('#item-source-tabs .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.srctab === 'photo'));
    $('item-link-box').classList.add('hidden');
    $('item-img-preview').removeAttribute('src');
    $('item-img-preview').classList.add('hidden');
    $('item-upload-placeholder').classList.remove('hidden');
    $('item-compress-info').textContent = 'Düşük bellek modu (max 800px, hızlı & güvenli)';
    setAiBanner('Fotoğraf eklediğinizde kategori, alt kategori, renk ve isim otomatik doldurulur.', '');

    const catSel = $('item-category');
    if (!catSel.children.length) catSel.innerHTML = Object.keys(CATEGORIES).map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    const swBox = $('item-color-swatches');
    if (!swBox.children.length) {
      swBox.innerHTML = Object.entries(COLOR_HEX).map(([name, hex]) => `<button type="button" class="swatch" style="background:${hex}" title="${escapeHtml(name)}" data-color="${escapeHtml(name)}"></button>`).join('');
      swBox.querySelectorAll('.swatch').forEach((s) => { s.onclick = () => { $('item-color').value = s.dataset.color; }; });
    }

    const src = editItem || prefill || {};
    state.itemCodeManuallyEdited = Boolean(editItem && editItem.Kod);
    $('modal-item-title').textContent = editItem ? 'Kıyafeti Düzenle' : 'Yeni Kıyafet Ekle';
    $('item-id').value = editItem ? editItem.ID : '';
    $('item-name').value = src['Adı'] || '';
    $('item-category').value = src.Kategori && CATEGORIES[src.Kategori] ? src.Kategori : 'Üst Giyim';
    populateSubcategories($('item-category').value, src.Alt_Kategori);
    if ($('item-code')) $('item-code').value = (editItem && editItem.Kod) ? editItem.Kod : generateNextStockCode($('item-category').value, $('item-subcategory').value);
    $('item-color').value = src.Renk || '';
    $('item-season').value = src.Mevsim || 'Mevsimlik';
    $('item-style').value = src.Tarz || 'Günlük';
    $('item-status').value = src.Durum || 'Aktif';
    $('item-qty').value = editItem ? Number(editItem.Toplam_Adet || 1) : 1;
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

  function syncItemUpdate(item, msg) {
    normalizeItemQty(item);
    saveLocal();
    renderAll();
    if (msg) toast(msg, 'ok');
    if (state.settings.gasUrl) {
      queueDriveTask(() => gasPost({ action: 'updateItem', item }).catch(() => {}));
    }
  }

  function washOne(id) {
    const it = state.items.find((x) => x.ID === id);
    if (!it || it.Kirli_Adet <= 0) return;
    it.Kirli_Adet -= 1; it.Temiz_Adet += 1;
    syncItemUpdate(it, '1 adet temizlendi!');
  }
  function washAll(id) {
    const it = state.items.find((x) => x.ID === id);
    if (!it || it.Kirli_Adet <= 0) return;
    it.Temiz_Adet += it.Kirli_Adet; it.Kirli_Adet = 0;
    syncItemUpdate(it, 'Tüm kirli adetler temizlendi!');
  }
  function dirtyOne(id) {
    const it = state.items.find((x) => x.ID === id);
    if (!it || it.Temiz_Adet <= 0) return;
    it.Temiz_Adet -= 1; it.Kirli_Adet += 1;
    syncItemUpdate(it, '1 adet kirliye alındı.');
  }
  function archiveOne(id) {
    const it = state.items.find((x) => x.ID === id);
    if (!it) return;
    if (it.Temiz_Adet > 0) { it.Temiz_Adet -= 1; it.Eski_Adet += 1; }
    else if (it.Kirli_Adet > 0) { it.Kirli_Adet -= 1; it.Eski_Adet += 1; }
    else return;
    syncItemUpdate(it, '1 adet Eskiler arşivine ayrıldı.');
  }
  function restoreOne(id) {
    const it = state.items.find((x) => x.ID === id);
    if (!it || it.Eski_Adet <= 0) return;
    it.Eski_Adet -= 1; it.Temiz_Adet += 1;
    syncItemUpdate(it, '1 adet tekrar aktife alındı.');
  }

  function openDetailModal(itemId) {
    const item = state.items.find((i) => i.ID === itemId);
    if (!item) return;
    normalizeItemQty(item);
    $('detail-title').textContent = item['Adı'];

    $('detail-body').innerHTML = `
      <div class="detail-hero">
        <img src="${itemImage(item)}" class="detail-img" alt="${escapeHtml(item['Adı'])}">
        <div class="btn-group">
          ${item.Kod ? `<span class="code-tag">${escapeHtml(item.Kod)}</span>` : ''}
          <span class="badge ${isItemClean(item) ? 'badge-ok' : (item.Kirli_Adet > 0 ? 'badge-warn' : '')}">${isItemClean(item) ? 'Kombinlenebilir' : (item.Kirli_Adet > 0 ? 'Tümü Kirlide' : 'Arşivde')}</span>
          <span class="badge badge-gold">${Number(item.Giyilme_Sayisi || 0)} kez giyildi</span>
        </div>
        <div class="detail-qty-grid">
          <div class="detail-qty-box"><small>Toplam</small><strong>${item.Toplam_Adet}</strong></div>
          <div class="detail-qty-box"><small>Temiz</small><strong style="color:var(--ok)">${item.Temiz_Adet}</strong></div>
          <div class="detail-qty-box"><small>Kirli</small><strong style="color:var(--warn)">${item.Kirli_Adet}</strong></div>
          <div class="detail-qty-box"><small>Eski</small><strong style="color:var(--muted)">${item.Eski_Adet}</strong></div>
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
          ${item.Kirli_Adet > 0 ? `<button class="btn btn-sm btn-primary" id="det-wash-all" type="button">Tümünü Temizle (${item.Kirli_Adet})</button>` : ''}
          ${item.Kirli_Adet > 1 ? `<button class="btn btn-sm btn-silver" id="det-wash-one" type="button">1 Temizle</button>` : ''}
          ${item.Temiz_Adet > 0 ? `<button class="btn btn-sm btn-silver" id="det-dirty-one" type="button">1 Kirliye At</button>` : ''}
          ${(item.Temiz_Adet + item.Kirli_Adet) > 0 ? `<button class="btn btn-sm btn-ghost" id="det-arch-one" type="button">1 Eskilere Ayır</button>` : ''}
          ${item.Eski_Adet > 0 ? `<button class="btn btn-sm btn-silver" id="det-restore-one" type="button">1 Aktife Al</button>` : ''}
          <button class="btn btn-sm btn-ghost" id="det-edit" type="button">Düzenle</button>
          <button class="btn btn-sm btn-danger-ghost" id="det-perm-delete" type="button">Kalıcı Sil</button>
        </div>
      </div>`;

    if ($('det-wash-all')) $('det-wash-all').onclick = () => { washAll(item.ID); openDetailModal(item.ID); };
    if ($('det-wash-one')) $('det-wash-one').onclick = () => { washOne(item.ID); openDetailModal(item.ID); };
    if ($('det-dirty-one')) $('det-dirty-one').onclick = () => { dirtyOne(item.ID); openDetailModal(item.ID); };
    if ($('det-arch-one')) $('det-arch-one').onclick = () => { archiveOne(item.ID); openDetailModal(item.ID); };
    if ($('det-restore-one')) $('det-restore-one').onclick = () => { restoreOne(item.ID); openDetailModal(item.ID); };
    $('det-edit').onclick = () => { closeModal('modal-detail'); openItemModal(item); };
    $('det-perm-delete').onclick = () => {
      if (!confirm(`"${item['Adı']}" kalıcı olarak silinecek. Onaylıyor musunuz?`)) return;
      permanentDeleteItem(item.ID);
      closeModal('modal-detail');
    };
    openModal('modal-detail');
  }

  async function permanentDeleteItem(itemId) {
    state.items = state.items.filter((i) => i.ID !== itemId);
    state.plans.forEach((p) => { p.Kiyafet_ID_Listesi = (p.Kiyafet_ID_Listesi || []).filter((id) => id !== itemId); });
    saveLocal(); renderAll(); toast('Kıyafet kalıcı olarak silindi.');
    if (state.settings.gasUrl) queueDriveTask(() => gasPost({ action: 'permanentDeleteItem', id: itemId }).catch(() => {}));
  }

  async function handleItemSubmit(e) {
    e.preventDefault();
    const editId = $('item-id').value;
    const existing = editId ? state.items.find((i) => i.ID === editId) : null;
    const pendingImg = state.pendingItemImage;
    const newTotal = Math.max(1, Math.min(30, parseInt($('item-qty').value, 10) || 1));
    const selStatus = $('item-status').value;

    let clean, dirty, archived;
    if (existing) {
      const old = normalizeItemQty({ ...existing });
      const delta = newTotal - old.Toplam_Adet;
      archived = old.Eski_Adet;
      dirty = old.Kirli_Adet;
      clean = old.Temiz_Adet + delta;
      if (clean < 0) {
        dirty = Math.max(0, dirty + clean);
        clean = 0;
        if (dirty + archived > newTotal) archived = Math.max(0, newTotal - dirty);
      }
    } else {
      if (selStatus === 'Kirlide') { clean = 0; dirty = newTotal; archived = 0; }
      else if (selStatus === 'Eskiler') { clean = 0; dirty = 0; archived = newTotal; }
      else { clean = newTotal; dirty = 0; archived = 0; }
    }

    const catVal = $('item-category').value;
    const subVal = $('item-subcategory').value;
    const rawCode = $('item-code') ? $('item-code').value.trim().toUpperCase() : '';
    const finalCode = rawCode || (existing && existing.Kod ? existing.Kod : generateNextStockCode(catVal, subVal));

    const record = normalizeItemQty({
      ID: editId || generateId('KLK'),
      Kod: finalCode,
      'Adı': $('item-name').value.trim() || `${$('item-color').value || ''} ${subVal}`.trim(),
      Kategori: catVal,
      Alt_Kategori: subVal,
      Renk: $('item-color').value.trim(),
      Mevsim: $('item-season').value,
      Tarz: $('item-style').value,
      Durum: selStatus,
      Gorsel_URL: pendingImg ? pendingImg.dataUrl : (existing ? existing.Gorsel_URL : ''),
      Kaynak_Link: $('item-src-url').value.trim(),
      Fiyat: existing ? (existing.Fiyat || '') : '',
      Alinma_Tarihi: existing ? (existing.Alinma_Tarihi || todayIso()) : todayIso(),
      Giyilme_Sayisi: existing ? Number(existing.Giyilme_Sayisi || 0) : 0,
      Notlar: $('item-notes').value.trim(),
      AI_Etiketleri: $('item-ai-tags').value.trim(),
      Toplam_Adet: newTotal,
      Temiz_Adet: clean,
      Kirli_Adet: dirty,
      Eski_Adet: archived
    });

    if (existing) state.items[state.items.findIndex((x) => x.ID === existing.ID)] = record;
    else state.items.unshift(record);

    state.pendingItemImage = null;
    clearItemDraft();
    saveLocal(); closeModal('modal-item'); renderAll();
    toast(state.settings.gasUrl ? 'Eklendi! Drive kaydı arka planda yapılıyor.' : 'Kıyafet gardıroba eklendi.', 'ok');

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
              saveLocal(); renderWardrobe();
            }
          }
        } catch (err) { toast('Arka plan Drive hatası: ' + err.message, 'err'); }
      });
    }
  }

  /* ---------- Plan Modal & Post-Wear Laundry Modal ---------- */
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
    const actives = state.items.filter(isItemActivePool);
    container.innerHTML = Object.keys(CATEGORIES).map((cat) => {
      const pool = actives.filter((i) => i.Kategori === cat);
      if (!pool.length) return '';
      return `<div><div class="picker-cat-title">${escapeHtml(cat)}</div><div class="picker-grid">${pool.map((item) => {
        const clean = isItemClean(item);
        return `<div class="pick-item ${state.selectedPlanItemIds.has(item.ID) ? 'selected' : ''} ${!clean ? 'dirty' : ''}" data-pick-id="${escapeHtml(item.ID)}"><img src="${itemImage(item)}" alt="${escapeHtml(item['Adı'])}" loading="lazy"><span>${escapeHtml(item['Adı'])}${item.Toplam_Adet > 1 ? ` (${item.Temiz_Adet}/${item.Toplam_Adet})` : (!clean ? ' (K)' : '')}</span></div>`;
      }).join('')}</div></div>`;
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
    if (!existing && slot === 'Ana Kombin') {
      const dupMain = state.plans.find((p) => p.Tarih === dateIso && p.Zaman_Dilimi === 'Ana Kombin');
      if (dupMain) { existing = dupMain; existingId = dupMain.Plan_ID; }
    }
    const w = state.weather && state.weather.daily && state.weather.daily[dateIso];
    const pendingMeta = state._pendingPlanMeta || null;
    state._pendingPlanMeta = null;
    const plan = {
      Plan_ID: existingId || generateId('PLN'),
      Tarih: dateIso, Gun_Adi: TR_DAYS[parseIso(dateIso).getDay()], Zaman_Dilimi: slot,
      Etkinlik_Adi: $('plan-event-name').value.trim() || (slot === 'Ana Kombin' ? 'Günlük Kombin' : 'Ek Etkinlik'),
      Kiyafet_ID_Listesi: ids, AI_Manken_Gorsel_URL: existing ? (existing.AI_Manken_Gorsel_URL || '') : '',
      Hava_Durumu_Notu: w ? `${w.max}°/${w.min}°` : '', Giyildi_Mi: existing ? Boolean(existing.Giyildi_Mi) : false,
      Kaynak: pendingMeta ? pendingMeta.Kaynak : (existing && existing.Kaynak ? existing.Kaynak : 'manual'),
      Sebep: pendingMeta ? pendingMeta.Sebep : (existing && existing.Sebep ? existing.Sebep : '')
    };
    if (existing) state.plans[state.plans.findIndex((p) => p.Plan_ID === existingId)] = plan;
    else state.plans.push(plan);
    saveLocal(); closeModal('modal-plan'); renderCalendar(); renderDashboard();
    toast('Kombin takvime kaydedildi.', 'ok');
    if (state.settings.gasUrl) queueDriveTask(() => gasPost({ action: 'savePlan', plan }).catch(() => {}));
  }

  async function deletePlan(planId) {
    state.plans = state.plans.filter((p) => p.Plan_ID !== planId);
    saveLocal(); renderCalendar(); renderDashboard(); toast('Kombin silindi.');
    if (state.settings.gasUrl) queueDriveTask(() => gasPost({ action: 'deletePlan', planId }).catch(() => {}));
  }

  /* Post-Wear Modal: [Temiz Kaldı] / [Kirliye At] */
  function openWornModal(planId) {
    const plan = state.plans.find((p) => p.Plan_ID === planId);
    if (!plan) return;
    state.activeWornPlanId = planId;
    state.wornChoices = {};
    const pcs = (plan.Kiyafet_ID_Listesi || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);

    pcs.forEach((p) => {
      // Smart default: Üst Giyim defaults to dirty if clean count > 0; Pants/Outer/Shoes default to Temiz Kaldı
      state.wornChoices[p.ID] = (p.Kategori === 'Üst Giyim' && p.Temiz_Adet > 0) ? 'dirty' : 'clean';
    });

    const box = $('worn-items-checklist');
    box.innerHTML = pcs.map((p) => `
      <div class="worn-row" data-worn-row="${escapeHtml(p.ID)}">
        <img src="${itemImage(p)}" alt="${escapeHtml(p['Adı'])}">
        <div class="worn-info">
          <div class="worn-name">${escapeHtml(p['Adı'])}</div>
          <div class="worn-meta">${escapeHtml(p.Alt_Kategori || p.Kategori)} · Temiz: ${p.Temiz_Adet}/${p.Toplam_Adet}</div>
        </div>
        <div class="worn-toggle">
          <button type="button" class="worn-opt clean ${state.wornChoices[p.ID] === 'clean' ? 'active' : ''}" data-choice="clean" data-item="${escapeHtml(p.ID)}">Temiz Kaldı</button>
          <button type="button" class="worn-opt dirty ${state.wornChoices[p.ID] === 'dirty' ? 'active' : ''}" data-choice="dirty" data-item="${escapeHtml(p.ID)}" ${p.Temiz_Adet <= 0 ? 'disabled' : ''}>Kirliye At</button>
        </div>
      </div>`).join('');

    box.querySelectorAll('.worn-opt').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.item;
        const ch = btn.dataset.choice;
        state.wornChoices[id] = ch;
        const row = btn.closest('.worn-toggle');
        row.querySelectorAll('.worn-opt').forEach((b) => b.classList.toggle('active', b === btn));
      };
    });
    openModal('modal-worn');
  }

  async function confirmWorn() {
    const plan = state.plans.find((p) => p.Plan_ID === state.activeWornPlanId);
    if (!plan) return;
    const dirtyIds = Object.entries(state.wornChoices).filter(([, v]) => v === 'dirty').map(([id]) => id);
    if (!plan.Giyildi_Mi) {
      plan.Giyildi_Mi = true;
      (plan.Kiyafet_ID_Listesi || []).forEach((id) => {
        const item = state.items.find((x) => x.ID === id);
        if (item) {
          item.Giyilme_Sayisi = Number(item.Giyilme_Sayisi || 0) + 1;
          if (dirtyIds.includes(id) && item.Temiz_Adet > 0) {
            item.Temiz_Adet -= 1;
            item.Kirli_Adet += 1;
          }
          normalizeItemQty(item);
        }
      });
    }
    saveLocal(); closeModal('modal-worn'); renderAll();
    toast(`${dirtyIds.length} parça kirliye alındı, diğerleri temiz kaldı.`, 'ok');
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
    saveLocal(); renderAll(); toast('Giyildi işareti geri alındı.', 'ok');
    if (state.settings.gasUrl) queueDriveTask(() => gasPost({ action: 'unmarkPlanWorn', planId }).catch(() => {}));
  }

  /* ---------- Blacklist Modal & Manager ---------- */
  function openBanModal(itemIds, planId) {
    const validItems = (itemIds || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    if (validItems.length < 2) {
      toast('Yasaklı kural oluşturmak için kombinde en az 2 parça olmalı.', 'err');
      return;
    }
    state.banContext = {
      itemIds: validItems.map((x) => x.ID),
      planId: planId || null,
      mode: 'ikili',
      selectedIds: new Set()
    };
    // Pre-select top + bottom if present for fast 1-tap pair banning
    const top = validItems.find((p) => p.Kategori === 'Üst Giyim');
    const bot = validItems.find((p) => p.Kategori === 'Alt Giyim');
    if (top && bot) { state.banContext.selectedIds.add(top.ID); state.banContext.selectedIds.add(bot.ID); }
    else { state.banContext.selectedIds.add(validItems[0].ID); state.banContext.selectedIds.add(validItems[1].ID); }

    if ($('ban-reason')) $('ban-reason').value = '';
    document.querySelectorAll('#ban-mode-tabs .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.banmode === 'ikili'));
    renderBanPicker();
    openModal('modal-ban');
  }

  function renderBanPicker() {
    const ctx = state.banContext;
    const isPair = ctx.mode === 'ikili';
    if ($('ban-mode-desc')) {
      $('ban-mode-desc').innerHTML = isPair
        ? 'Birlikte asla yan yana gelmesini istemediğiniz <strong>2 parçayı</strong> seçin.'
        : 'Bu kombindeki <strong>tüm parçaların</strong> aynı anda eşleştirilmesini engelleyin.';
    }
    const grid = $('ban-pick-grid');
    if (!grid) return;
    const pcs = ctx.itemIds.map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    grid.innerHTML = pcs.map((p) => {
      const sel = !isPair || ctx.selectedIds.has(p.ID);
      return `<div class="ban-pick-card ${sel ? 'selected' : ''}" data-ban-id="${escapeHtml(p.ID)}">
        <img src="${itemImage(p)}" alt="${escapeHtml(p['Adı'])}">
        <span class="cal-piece-code">${escapeHtml(itemCodeLabel(p))}</span>
        <span>${escapeHtml(shortItemName(p['Adı'], 18))}</span>
      </div>`;
    }).join('');
    grid.querySelectorAll('[data-ban-id]').forEach((card) => {
      card.onclick = () => {
        if (!isPair) return;
        const id = card.dataset.banId;
        if (ctx.selectedIds.has(id)) ctx.selectedIds.delete(id);
        else {
          if (ctx.selectedIds.size >= 2) {
            const first = [...ctx.selectedIds][0];
            ctx.selectedIds.delete(first);
          }
          ctx.selectedIds.add(id);
        }
        renderBanPicker();
      };
    });
  }

  async function confirmBan() {
    const ctx = state.banContext;
    const targetIds = ctx.mode === 'ikili' ? [...ctx.selectedIds] : [...ctx.itemIds];
    if (ctx.mode === 'ikili' && targetIds.length !== 2) {
      toast('Lütfen ikili yasak için tam olarak 2 parça seçin.', 'err');
      return;
    }
    if (targetIds.length < 2) {
      toast('En az 2 parça seçilmeli.', 'err');
      return;
    }
    const sortedIds = [...new Set(targetIds)].sort();
    const dup = state.blacklist.find((r) => r.Tur === ctx.mode && [...(r.Kiyafet_ID_Listesi || [])].sort().join('|') === sortedIds.join('|'));
    if (dup) {
      toast('Bu yasaklı kombin kuralı zaten kayıtlı.', '');
      closeModal('modal-ban');
      return;
    }
    const codes = sortedIds.map((id) => {
      const it = state.items.find((x) => x.ID === id);
      return it ? itemCodeLabel(it) : id;
    });
    const rule = {
      Kural_ID: generateId('BLK'),
      Tur: ctx.mode,
      Kiyafet_ID_Listesi: sortedIds,
      Kod_Listesi: codes,
      Sebep: ($('ban-reason') ? $('ban-reason').value.trim() : ''),
      Tarih: todayIso()
    };
    state.blacklist.unshift(rule);
    saveLocal();
    updateBlacklistBadges();
    renderBlacklistManager();
    closeModal('modal-ban');
    toast(`🚫 Engellendi (${codes.join(' + ')}). Bir daha önerilmeyecek!`, 'ok');

    if (state.settings.gasUrl) {
      queueDriveTask(() => gasPost({ action: 'addBlacklist', rule }).catch(() => {}));
    }
    // If banned straight from an unworn Calendar card, automatically swap it to a fresh valid combo!
    if (ctx.planId) {
      const plan = state.plans.find((p) => p.Plan_ID === ctx.planId);
      if (plan && !plan.Giyildi_Mi) {
        await swapSinglePlan(plan.Plan_ID, false);
      }
    }
  }

  function deleteBlacklistRule(kuralId) {
    state.blacklist = state.blacklist.filter((r) => r.Kural_ID !== kuralId);
    saveLocal();
    updateBlacklistBadges();
    renderBlacklistManager();
    toast('Engel kaldırıldı.', 'ok');
    if (state.settings.gasUrl) {
      queueDriveTask(() => gasPost({ action: 'deleteBlacklist', kuralId }).catch(() => {}));
    }
  }

  function renderBlacklistManager() {
    updateBlacklistBadges();
    const renderCards = (rules, compact) => {
      if (!rules.length) {
        return '<p class="muted-small">Henüz engellenen kombin veya ikili yok.</p>';
      }
      return rules.map((r) => {
        const chips = (r.Kiyafet_ID_Listesi || []).map((id, idx) => {
          const it = state.items.find((x) => x.ID === id);
          const code = (it && it.Kod) || (r.Kod_Listesi && r.Kod_Listesi[idx]) || id;
          const name = it ? shortItemName(it['Adı'], 16) : 'Silinmiş';
          const img = it ? itemImage(it) : makeGarmentSvg('', '', 'Gri', code);
          return `<div class="blacklist-item-chip"><img src="${img}" alt="${escapeHtml(name)}"><span><strong class="code-tag">${escapeHtml(code)}</strong> ${compact ? '' : escapeHtml(name)}</span></div>`;
        }).join('');
        return `<div class="blacklist-row">
          <div class="blacklist-row-head">
            <div class="plan-meta-line">
              <span class="badge ${r.Tur === 'ikili' ? 'badge-danger' : 'badge-warn'}">${r.Tur === 'ikili' ? 'İkili Yasak' : 'Tam Kombin'}</span>
              <span class="muted-small">${escapeHtml(r.Tarih || '')}</span>
            </div>
            <button class="btn btn-sm btn-ghost" data-unban-id="${escapeHtml(r.Kural_ID)}" type="button">Engeli Kaldır</button>
          </div>
          <div class="blacklist-thumbs">${chips}</div>
          ${r.Sebep ? `<div class="muted-small">Not: ${escapeHtml(r.Sebep)}</div>` : ''}
        </div>`;
      }).join('');
    };

    const preview = $('settings-blacklist-preview');
    if (preview) {
      preview.innerHTML = renderCards(state.blacklist.slice(0, 2), true);
      preview.querySelectorAll('[data-unban-id]').forEach((b) => { b.onclick = () => deleteBlacklistRule(b.dataset.unbanId); });
    }
    const mgr = $('blacklist-mgr-list');
    if (mgr) {
      mgr.innerHTML = renderCards(state.blacklist, false);
      mgr.querySelectorAll('[data-unban-id]').forEach((b) => { b.onclick = () => deleteBlacklistRule(b.dataset.unbanId); });
    }
  }

  /* ---------- Floating Global AI Wardrobe Chat Drawer ---------- */
  function hideChatCodeSuggest() {
    const bar = $('ai-chat-code-suggest');
    if (bar) { bar.classList.add('hidden'); bar.innerHTML = ''; }
  }

  function updateChatCodeSuggest() {
    const inp = $('ai-chat-input');
    const bar = $('ai-chat-code-suggest');
    if (!inp || !bar) return;
    const val = inp.value;
    const m = val.match(/(?:^|\s)([a-zA-ZçğıöşüÇĞİÖŞÜ]{1,4}-?\d{0,3})$/);
    if (!m) { hideChatCodeSuggest(); return; }
    const token = m[1].toUpperCase();
    // Only trigger when token looks like a stock code prefix (starts with a known prefix or contains '-')
    const matches = state.items
      .filter((it) => {
        const code = String(it.Kod || '').toUpperCase();
        if (!code) return false;
        return code.startsWith(token) || (token.includes('-') && code.includes(token));
      })
      .slice(0, 6);
    if (!matches.length) { hideChatCodeSuggest(); return; }
    bar.innerHTML = matches.map((it) => `
      <button type="button" class="chat-code-chip" data-insert-code="${escapeHtml(it.Kod)}" title="${escapeHtml(it.Kod + ' • ' + it['Adı'])}">
        <img src="${itemImage(it)}" alt="${escapeHtml(it['Adı'])}">
        <strong>${escapeHtml(it.Kod)}</strong>
        <span>${escapeHtml(shortItemName(it['Adı'], 14))}</span>
      </button>`).join('');
    bar.classList.remove('hidden');
    bar.querySelectorAll('[data-insert-code]').forEach((btn) => {
      btn.onclick = () => {
        const code = btn.dataset.insertCode;
        inp.value = inp.value.replace(/(?:^|\s)([a-zA-ZçğıöşüÇĞİÖŞÜ]{1,4}-?\d{0,3})$/, (full, tok) => {
          const lead = full.slice(0, full.length - tok.length);
          return `${lead}${code} `;
        });
        hideChatCodeSuggest();
        inp.focus();
      };
    });
  }

  function openAiChat() {
    if (!state.chatHistory.length) {
      state.chatHistory.push({
        role: 'assistant',
        source: getGeminiKey() ? 'ai' : 'fallback',
        text: 'Merhaba! Dolabındaki tüm parçalar, stok kodları (ör. GML-01), hava durumu ve yasaklı kurallarla ilgili bana istediğini sorabilirsin.',
        referencedIds: [],
        suggestedOutfitIds: []
      });
    }
    renderChatMessages();
    openModal('modal-ai-chat');
    setTimeout(() => { if ($('ai-chat-input')) $('ai-chat-input').focus(); }, 180);
  }

  function renderChatMessages() {
    const box = $('ai-chat-messages');
    if (!box) return;
    box.innerHTML = state.chatHistory.map((m, idx) => {
      if (m.role === 'user') {
        return `<div class="chat-bubble user">${escapeHtml(m.text)}</div>`;
      }
      const badge = m.source === 'ai'
        ? '<span class="source-badge ai">✨ YZ Asistanı</span>'
        : '<span class="source-badge fallback">⚙️ Yerel Yanıt</span>';
      const refItems = (m.referencedIds || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
      const sugIds = (m.suggestedOutfitIds || []).filter((id) => state.items.some((x) => x.ID === id));
      return `<div class="chat-bubble assistant">
        <div class="chat-bubble-meta">${badge}</div>
        <div>${escapeHtml(m.text).replace(/\n/g, '<br>')}</div>
        ${refItems.length ? `<div class="chat-refs">${refItems.map((it) => `<button type="button" class="chat-ref-chip" data-chat-detail="${escapeHtml(it.ID)}"><img src="${itemImage(it)}" alt="${escapeHtml(it['Adı'])}"><strong>${escapeHtml(itemCodeLabel(it))}</strong><span>${escapeHtml(shortItemName(it['Adı'], 16))}</span></button>`).join('')}</div>` : ''}
        ${sugIds.length >= 2 ? `<div class="chat-actions">
          <button type="button" class="btn btn-sm btn-primary" data-chat-plan="${idx}">Takvime Ekle</button>
          <button type="button" class="btn btn-sm btn-silver" data-chat-mq="${idx}">Mankende Gör</button>
          <button type="button" class="btn btn-sm btn-danger-ghost" data-chat-ban="${idx}">🚫</button>
        </div>` : ''}
      </div>`;
    }).join('');
    box.querySelectorAll('[data-chat-detail]').forEach((b) => { b.onclick = () => openDetailModal(b.dataset.chatDetail); });
    box.querySelectorAll('[data-chat-plan]').forEach((b) => {
      b.onclick = () => {
        const msg = state.chatHistory[Number(b.dataset.chatPlan)];
        if (msg) { closeModal('modal-ai-chat'); openPlanModal({ date: todayIso(), slot: 'Ana Kombin', itemIds: msg.suggestedOutfitIds }); }
      };
    });
    box.querySelectorAll('[data-chat-mq]').forEach((b) => {
      b.onclick = () => {
        const msg = state.chatHistory[Number(b.dataset.chatMq)];
        if (msg) { closeModal('modal-ai-chat'); openMannequinModal(null, msg.suggestedOutfitIds, 'YZ Sohbet Kombini'); }
      };
    });
    box.querySelectorAll('[data-chat-ban]').forEach((b) => {
      b.onclick = () => {
        const msg = state.chatHistory[Number(b.dataset.chatBan)];
        if (msg) openBanModal(msg.suggestedOutfitIds, null);
      };
    });
    box.scrollTop = box.scrollHeight;
  }

  function buildLocalChatReply(userText) {
    const q = userText.toLowerCase();
    const clean = state.items.filter(isItemClean);
    // Stock code lookup (e.g. "gml-03")
    const codeMatch = userText.toUpperCase().match(/\b([A-Z]{2,4}-\d{1,3})\b/);
    if (codeMatch) {
      const target = state.items.find((i) => String(i.Kod || '').toUpperCase() === codeMatch[1]);
      if (target) {
        const partners = clean.filter((i) => i.ID !== target.ID && i.Kategori !== target.Kategori && !isOutfitBlacklisted([target.ID, i.ID], state.blacklist));
        const bottom = partners.find((i) => i.Kategori === 'Alt Giyim');
        const shoe = partners.find((i) => i.Kategori === 'Ayakkabı');
        const suggested = [target.ID, bottom?.ID, shoe?.ID].filter(Boolean);
        return {
          text: `${target.Kod} • ${target['Adı']} (${target.Renk}, ${target.Tarz}) için en uygun temiz eşleşmeler: ${partners.slice(0, 3).map((x) => `${x.Kod} ${x['Adı']}`).join(', ')}.`,
          referencedIds: [target.ID, ...partners.slice(0, 3).map((x) => x.ID)],
          suggestedOutfitIds: suggested.length >= 2 ? suggested : []
        };
      }
    }
    if (/en az|giyilme|unutulan/.test(q)) {
      const pool = q.includes('tişört') ? state.items.filter((i) => String(i.Alt_Kategori || '').toLowerCase().includes('tişört')) : state.items.filter(isItemActivePool);
      const least = [...pool].sort((a, b) => Number(a.Giyilme_Sayisi || 0) - Number(b.Giyilme_Sayisi || 0)).slice(0, 4);
      return {
        text: least.length
          ? `En az giyilen parçalar: ${least.map((x) => `${x.Kod} ${x['Adı']} (${x.Giyilme_Sayisi || 0}×)`).join(', ')}.`
          : 'Eşleşen parça bulunamadı.',
        referencedIds: least.map((x) => x.ID),
        suggestedOutfitIds: []
      };
    }
    if (/kirli|yıka|eski|arşiv/.test(q)) {
      const dirty = state.items.filter((i) => Number(i.Kirli_Adet || 0) > 0);
      const arch = state.items.filter((i) => Number(i.Eski_Adet || 0) > 0);
      return {
        text: `Şu an ${dirty.length} modelde kirli adet, ${arch.length} modelde eski/arşiv adet bulunuyor.` +
          (dirty.length ? `\nKirliler: ${dirty.slice(0, 5).map((x) => `${x.Kod} ${x['Adı']} (${x.Kirli_Adet}k)`).join(', ')}.` : ''),
        referencedIds: dirty.slice(0, 4).map((x) => x.ID),
        suggestedOutfitIds: []
      };
    }
    const pick = pickOutfitForDay({ dateIso: todayIso(), occasionText: userText, usedTopIds: [], usedBottomHistory: [], sameDayIds: [], excludedSignatures: [] });
    const pcs = pick.itemIds.map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    return {
      text: `${pick.reason}\nÖnerim: ${pcs.map((x) => `${x.Kod} ${x['Adı']}`).join(', ')}.`,
      referencedIds: pick.itemIds,
      suggestedOutfitIds: pick.itemIds
    };
  }

  async function sendAiChatMessage(text) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return;
    state.chatHistory.push({ role: 'user', text: cleanText });
    if ($('ai-chat-input')) $('ai-chat-input').value = '';
    const sendBtn = $('btn-ai-chat-send');
    if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = '...'; }
    renderChatMessages();

    let replyObj = null;
    if (isLikelyValidGeminiKey(getGeminiKey())) {
      try {
        const cur = state.weather?.current;
        const wMeta = cur ? (WMO_MAP[cur.code] || { text: 'Bulutlu' }) : null;
        const catalog = state.items.map((i) => ({
          id: i.ID, kod: itemCodeLabel(i), ad: i['Adı'], kat: i.Kategori, alt: i.Alt_Kategori,
          renk: i.Renk, mevsim: i.Mevsim, tarz: i.Tarz, temiz: i.Temiz_Adet, kirli: i.Kirli_Adet,
          eski: i.Eski_Adet, giyilme: Number(i.Giyilme_Sayisi || 0)
        }));
        const recent = state.chatHistory.slice(-6).map((m) => `${m.role === 'user' ? 'Kullanıcı' : 'Asistan'}: ${m.text}`).join('\n');
        const prompt = `Sen "Kılık" adlı erkek gardırop asistanısın. Kısa, net, pratik ve Türkçe konuş.
Kullanıcı boyu: ${state.settings.Boy || 183} cm, şehir: ${state.settings.Sehir || 'İstanbul/Sultanbeyli'}.
Güncel hava: ${cur ? `${cur.temp}°C (${wMeta.text})` : 'Bilinmiyor'}.
YASAKLI / KARA LİSTE KURALLARI (asla önerme):
${formatBlacklistForPrompt()}
KURALLAR:
- Bahsettiğin her kıyafeti mutlaka Stok Kodu + Adı ile an (ör. GML-03 Kırmızı Ekose Gömlek).
- SADECE JSON döndür: {"reply":"Türkçe yanıt","referencedIds":["ID1"],"suggestedOutfitIds":["ID1","ID2"]}
- suggestedOutfitIds içine sadece bir kombin öneriyorsan ve hepsi TEMİZ (temiz > 0) ise ID'leri koy, aksi halde [] bırak.
Sohbet geçmişi:
${recent}
Tüm dolap envanteri:
${JSON.stringify(catalog)}`;
        const ai = await callGemini([{ text: prompt }], true);
        if (ai && ai.reply) {
          replyObj = {
            role: 'assistant',
            source: 'ai',
            text: String(ai.reply),
            referencedIds: [...new Set((ai.referencedIds || []).map(String))].filter((id) => state.items.some((x) => x.ID === id)).slice(0, 8),
            suggestedOutfitIds: [...new Set((ai.suggestedOutfitIds || []).map(String))].filter((id) => state.items.some((x) => x.ID === id && isItemClean(x)))
          };
          if (replyObj.suggestedOutfitIds.length >= 2 && isOutfitBlacklisted(replyObj.suggestedOutfitIds, state.blacklist)) {
            replyObj.suggestedOutfitIds = [];
          }
        }
      } catch (err) {
        toast('Sohbet YZ hatası — yerel yanıt kullanıldı: ' + String(err.message || '').slice(0, 60), 'err');
      }
    }
    if (!replyObj) {
      const local = buildLocalChatReply(cleanText);
      replyObj = { role: 'assistant', source: 'fallback', ...local };
    }
    state.chatHistory.push(replyObj);
    if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = 'Gönder'; }
    renderChatMessages();
  }
  /* ---------- AI Auto-Tag, Combo & Shopping ---------- */
  async function runAiAutoTag(silentNoKey) {
    if (!state.pendingItemImage) { if (!silentNoKey) toast('Önce bir kıyafet fotoğrafı yükleyin.', 'err'); return; }
    const key = getGeminiKey();
    if (!key) { setAiBanner('Renk otomatik algılandı. İsim/kategori için Ayarlar’dan Gemini API anahtarı ekleyin.', 'warn'); return; }
    const btn = $('btn-item-ai-tag');
    btn.disabled = true;
    setAiBanner('AI fotoğrafı inceliyor — kategori, renk ve isim dolduruluyor...', '');
    try {
      const json = await callGemini([
        { inline_data: { mime_type: state.pendingItemImage.mime, data: state.pendingItemImage.base64 } },
        { text: `Bu erkek kıyafet fotoğrafını incele ve SADECE JSON döndür: {"name":"kısa Türkçe ad","category":"Üst Giyim|Alt Giyim|Dış Giyim|Ayakkabı|Aksesuar","subCategory":"uygun alt kategori","color":"Türkçe renk","season":"Yaz|Kış|Mevsimlik","style":"Günlük|Spor|Şık|İş","tags":"3-4 etiket"}` }
      ], true);
      if (json.name) $('item-name').value = json.name;
      if (json.category && CATEGORIES[json.category]) {
        $('item-category').value = json.category;
        populateSubcategories(json.category, json.subCategory);
        if (!state.itemCodeManuallyEdited && !$('item-id').value && $('item-code')) {
          $('item-code').value = generateNextStockCode(json.category, json.subCategory || $('item-subcategory').value);
        }
      }
      if (json.color) $('item-color').value = json.color;
      if (json.season) $('item-season').value = json.season;
      if (json.style) $('item-style').value = json.style;
      if (json.tags) $('item-ai-tags').value = Array.isArray(json.tags) ? json.tags.join(', ') : json.tags;
      syncConditionChipsFromFields(); saveItemDraft();
      setAiBanner(`✓ AI algıladı: ${json.name || ''} (${json.category || ''}, ${json.color || ''})`, 'ok');
      toast('Kıyafet bilgileri AI ile dolduruldu!', 'ok');
    } catch (err) {
      setAiBanner(`AI tanıma hatası: ${err.message}`, 'warn');
    } finally { btn.disabled = false; }
  }

  async function runAiCombo() {
    const prompt = $('ai-combo-prompt').value.trim() || 'Bugünkü havaya uygun janti ve rahat bir kombin oluştur.';
    const dateIso = $('ai-combo-date').value || todayIso();
    const slot = $('ai-combo-slot').value || 'Ana Kombin';
    const cleanItems = state.items.filter(isItemClean);
    const w = state.weather && state.weather.daily && state.weather.daily[dateIso];
    const btn = $('btn-ai-generate-combo');
    btn.disabled = true; btn.textContent = 'Düşünülüyor...';
    let result;
    let fallbackNote = '';
    try {
      if (isLikelyValidGeminiKey(getGeminiKey()) && cleanItems.length > 0) {
        const catalog = cleanItems.map((i) => ({ id: i.ID, kod: itemCodeLabel(i), ad: i['Adı'], kat: i.Kategori, alt: i.Alt_Kategori, renk: i.Renk, mevsim: i.Mevsim, tarz: i.Tarz, temiz: i.Temiz_Adet }));
        const ai = await callGemini([{
          text: `Kullanıcı ${state.settings.Boy || 183} cm erkek. İstek: "${prompt}". Hava: ${w ? w.max + '°C/' + w.min + '°C' : 'Bilinmiyor'}.
YASAKLI / KARA LİSTE KURALLARI (ASLA kullanma):
${formatBlacklistForPrompt()}
SADECE şu temiz parçalardan seç ve JSON döndür: {"title":"","eventName":"","itemIds":["ID1"],"reason":"1 cümlelik Türkçe sebep"}. Dolap: ${JSON.stringify(catalog)}`
        }], true);
        const validIds = [...new Set((ai.itemIds || []).map(String))].filter((id) => cleanItems.some((c) => c.ID === id));
        if (validIds.length >= 2 && !isOutfitBlacklisted(validIds, state.blacklist)) {
          result = { title: ai.title || 'AI Stil Önerisi', eventName: ai.eventName || 'AI Kombini', itemIds: validIds, source: 'ai', reason: ai.reason || 'Gemini YZ hava ve stil uyumuna göre seçti.' };
        } else {
          fallbackNote = 'YZ önerisi temiz stok/kara liste filtresine takıldı.';
        }
      } else {
        fallbackNote = 'Gemini API anahtarı tanımlı değil.';
      }
      if (!result) {
        result = pickOutfitForDay({ dateIso, occasionText: prompt, usedTopIds: [], usedBottomHistory: [], sameDayIds: [], excludedSignatures: [] });
        toast(`⚙️ Hızlı eşleşme kullanıldı (${fallbackNote})`, '');
      }
    } catch (err) {
      result = pickOutfitForDay({ dateIso, occasionText: prompt, usedTopIds: [], usedBottomHistory: [], sameDayIds: [], excludedSignatures: [] });
      toast(`⚙️ Gemini erişilemedi — hızlı eşleşme gösteriliyor.`, 'err');
    } finally { btn.disabled = false; btn.textContent = 'Kombin Oluştur'; }

    const pcs = result.itemIds.map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    const badgeHtml = result.source === 'ai'
      ? '<span class="source-badge ai">✨ YZ Önerisi</span>'
      : '<span class="source-badge fallback">⚙️ Hızlı Eşleşme</span>';
    $('ai-combo-result').innerHTML = `
      <article class="glass-card">
        <div class="card-head"><div><div class="eyebrow gold">Önerilen Kombin</div><h3 class="card-title">${escapeHtml(result.title)}</h3></div><span class="badge badge-ok">${pcs.length} parça</span></div>
        <div class="plan-meta-line mb-12">${badgeHtml}</div>
        <p class="muted-small mb-12">${escapeHtml(result.reason)}</p>
        <div class="match-grid mb-12">${pcs.map((p) => `<div class="match-chip" data-detail-id="${escapeHtml(p.ID)}" style="cursor:pointer"><img src="${itemImage(p)}" alt="${escapeHtml(p['Adı'])}"><span><strong>${escapeHtml(itemCodeLabel(p))}</strong> ${escapeHtml(shortItemName(p['Adı'], 14))}</span></div>`).join('')}</div>
        <div class="btn-group">
          <button class="btn btn-primary" id="btn-save-ai-combo" type="button">Takvime Ekle (${escapeHtml(dateIso)})</button>
          <button class="btn btn-silver" id="btn-mq-ai-combo" type="button">Mankende Gör</button>
          <button class="btn btn-danger-ghost" id="btn-ban-ai-combo" type="button">🚫 Bir Daha Yapma</button>
        </div>
      </article>`;
    $('ai-combo-result').querySelectorAll('[data-detail-id]').forEach((el) => { el.onclick = () => openDetailModal(el.dataset.detailId); });
    $('btn-save-ai-combo').onclick = () => {
      openPlanModal({ date: dateIso, slot, itemIds: result.itemIds });
      $('plan-event-name').value = result.eventName || result.title;
      state._pendingPlanMeta = { Kaynak: result.source, Sebep: result.reason };
    };
    $('btn-mq-ai-combo').onclick = () => openMannequinModal(null, result.itemIds, result.title);
    $('btn-ban-ai-combo').onclick = () => openBanModal(result.itemIds, null);
  }

  async function runShoppingScorer() {
    const candidate = { 'Adı': $('shop-name').value.trim() || 'Aday Parça', Kategori: $('shop-cat').value, Renk: $('shop-color').value.trim(), Tarz: $('shop-style').value, Kaynak_Link: $('shop-url').value.trim() };
    const btn = $('btn-shop-score');
    btn.disabled = true; btn.textContent = 'Analiz ediliyor...';
    let result;
    const active = state.items.filter(isItemActivePool);
    try {
      if (isLikelyValidGeminiKey(getGeminiKey()) && active.length > 0) {
        const catalog = active.map((i) => ({ id: i.ID, ad: i['Adı'], kat: i.Kategori, renk: i.Renk, tarz: i.Tarz }));
        const parts = [];
        if (state.pendingShopImage) parts.push({ inline_data: { mime_type: state.pendingShopImage.mime, data: state.pendingShopImage.base64 } });
        parts.push({ text: `Erkek stil danışmanısın. Aday: ${JSON.stringify(candidate)}. Dolap: ${JSON.stringify(catalog)}. JSON döndür: {"score":85,"verdict":"","combos":4,"matchedIds":[],"summary":"","advice":""}` });
        const ai = await callGemini(parts, true);
        if (ai && typeof ai.score === 'number') result = { score: Math.max(0, Math.min(100, Math.round(ai.score))), verdict: ai.verdict || '', combos: ai.combos || 3, matchedIds: (ai.matchedIds || []).filter((id) => active.some((a) => a.ID === id)), summary: ai.summary || '', advice: ai.advice || '' };
      }
      if (!result) result = scoreShoppingLocal(candidate);
    } catch (err) { result = scoreShoppingLocal(candidate); }
    finally { btn.disabled = false; btn.textContent = 'Uyum Puanı Hesapla'; }

    const color = result.score >= 80 ? 'var(--ok)' : (result.score >= 60 ? 'var(--gold)' : 'var(--danger)');
    const matchedItems = (result.matchedIds || []).map((id) => state.items.find((x) => x.ID === id)).filter(Boolean);
    $('shop-score-result').innerHTML = `
      <article class="glass-card score-card">
        <div class="score-top"><div class="score-ring" style="background:conic-gradient(${color} ${result.score * 3.6}deg, rgba(255,255,255,0.08) 0)"><span style="color:${color}">${result.score}</span></div><div style="flex:1;min-width:180px;"><div class="eyebrow gold">Uyum Puanı / 100</div><h3 class="card-title">${escapeHtml(result.verdict)}</h3><p class="muted-small mt-8">${escapeHtml(result.summary)}</p></div></div>
        <div class="weather-tip">${escapeHtml(result.advice)}</div>
        ${matchedItems.length ? `<div class="match-grid">${matchedItems.map((m) => `<div class="match-chip"><img src="${itemImage(m)}" alt="${escapeHtml(m['Adı'])}"><span>${escapeHtml(m['Adı'])}</span></div>`).join('')}</div>` : ''}
        <button class="btn btn-primary" id="btn-shop-buy-add" type="button">Aldım, Dolaba Ekle</button>
      </article>`;
    $('btn-shop-buy-add').onclick = () => openItemModal(null, { ...candidate, Gorsel_URL: state.pendingShopImage ? state.pendingShopImage.dataUrl : '' });
  }

  async function fetchProductMeta(url) {
    if (!url || !/^https?:\/\//i.test(url)) { toast('Geçerli bir http/https linki girin.', 'err'); return null; }
    if (!state.settings.gasUrl) { toast('Link okuma için Ayarlar > Apps Script URL bağlayın.', 'err'); return null; }
    try { const res = await gasGet({ action: 'fetchUrlMeta', url }); if (res && res.ok) return res; toast(res.error || 'Bilgi alınamadı.', 'err'); }
    catch (err) { toast('Link hatası: ' + err.message, 'err'); }
    return null;
  }

  async function openMannequinModal(planId, itemIds, title) {
    state.activeModalMqPlanId = planId || null;
    state.activeModalMqItemIds = itemIds || [];
    state.activeModalMqTitle = title || 'Kılık — Kombin Önizleme';
    state.aiGeneratedUrls.modal = '';
    $('modal-mq-title').textContent = state.activeModalMqTitle;
    openModal('modal-mannequin');
    const existingPlan = planId ? state.plans.find((p) => p.Plan_ID === planId) : null;
    if (existingPlan && existingPlan.AI_Manken_Gorsel_URL) {
      $('modal-mannequin-img').src = existingPlan.AI_Manken_Gorsel_URL;
      $('modal-mannequin-img').classList.remove('hidden');
      $('modal-mannequin-canvas').classList.add('hidden');
      state.aiGeneratedUrls.modal = existingPlan.AI_Manken_Gorsel_URL;
      renderSelectedPiecesStrip($('modal-mq-selected-strip'), state.activeModalMqItemIds.map((id) => state.items.find((x) => x.ID === id)).filter(Boolean));
    } else {
      await renderMannequinStage('modal', state.activeModalMqItemIds, true);
    }
  }

  /* ---------- Event Wiring ---------- */
  function bindEvents() {
    document.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));
    if ($('btn-dash-open-calendar')) $('btn-dash-open-calendar').onclick = () => switchView('calendar');
    if ($('topbar-sync-btn')) $('topbar-sync-btn').onclick = () => (state.settings.gasUrl ? pullFromDrive(false) : switchView('settings'));
    document.querySelectorAll('[data-close]').forEach((btn) => { btn.onclick = () => closeModal(btn.dataset.close); });
    document.querySelectorAll('.modal-backdrop').forEach((bd) => bd.addEventListener('click', (e) => { if (e.target === bd) bd.classList.add('hidden'); }));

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

    // Item Modal + Quantity Stepper + Auto Stock Code
    $('btn-add-item-top').onclick = () => openItemModal(null);
    $('fab-add-item').onclick = () => openItemModal(null);
    if ($('fab-ai-chat')) $('fab-ai-chat').onclick = openAiChat;
    if ($('btn-ai-chat-clear')) $('btn-ai-chat-clear').onclick = () => { state.chatHistory = []; openAiChat(); };
    if ($('form-ai-chat')) $('form-ai-chat').addEventListener('submit', (e) => {
      e.preventDefault();
      hideChatCodeSuggest();
      sendAiChatMessage($('ai-chat-input').value);
    });
    if ($('ai-chat-input')) {
      $('ai-chat-input').addEventListener('input', updateChatCodeSuggest);
      $('ai-chat-input').addEventListener('focus', updateChatCodeSuggest);
    }
    document.querySelectorAll('#ai-chat-chips [data-chatq]').forEach((chip) => { chip.onclick = () => sendAiChatMessage(chip.dataset.chatq); });

    // Blacklist UI bindings
    if ($('btn-cal-blacklist')) $('btn-cal-blacklist').onclick = () => { renderBlacklistManager(); openModal('modal-blacklist-mgr'); };
    if ($('btn-open-blacklist-mgr')) $('btn-open-blacklist-mgr').onclick = () => { renderBlacklistManager(); openModal('modal-blacklist-mgr'); };
    document.querySelectorAll('#ban-mode-tabs .seg-btn').forEach((btn) => {
      btn.onclick = () => {
        state.banContext.mode = btn.dataset.banmode;
        document.querySelectorAll('#ban-mode-tabs .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderBanPicker();
      };
    });
    if ($('btn-confirm-ban')) $('btn-confirm-ban').onclick = confirmBan;

    $('btn-qty-minus').onclick = () => { $('item-qty').value = Math.max(1, (parseInt($('item-qty').value, 10) || 1) - 1); };
    $('btn-qty-plus').onclick = () => { $('item-qty').value = Math.min(30, (parseInt($('item-qty').value, 10) || 1) + 1); };
    if ($('item-code')) $('item-code').addEventListener('input', () => { state.itemCodeManuallyEdited = true; });
    $('item-category').addEventListener('change', (e) => {
      populateSubcategories(e.target.value);
      if (!state.itemCodeManuallyEdited && !$('item-id').value && $('item-code')) {
        $('item-code').value = generateNextStockCode(e.target.value, $('item-subcategory').value);
      }
      saveItemDraft();
    });
    $('item-subcategory').addEventListener('change', (e) => {
      if (!state.itemCodeManuallyEdited && !$('item-id').value && $('item-code')) {
        $('item-code').value = generateNextStockCode($('item-category').value, e.target.value);
      }
      saveItemDraft();
    });
    $('item-season').addEventListener('change', syncConditionChipsFromFields);
    $('item-style').addEventListener('change', syncConditionChipsFromFields);
    $('form-item').addEventListener('submit', handleItemSubmit);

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

    $('item-upload-zone').onclick = () => $('item-img-input').click();
    $('btn-item-gallery').onclick = () => $('item-img-input').click();
    $('btn-item-camera').onclick = () => { saveItemDraft(); $('item-camera-input').click(); };
    const handleFile = async (inputEl, file, target) => {
      if (inputEl) inputEl.value = '';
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
      } catch (err) { toast('Fotoğraf işlenemedi: ' + err.message, 'err'); }
    };
    $('item-img-input').onchange = (e) => handleFile(e.target, e.target.files[0], 'item');
    $('item-camera-input').onchange = (e) => handleFile(e.target, e.target.files[0], 'item');
    $('shop-upload-zone').onclick = () => $('shop-img-input').click();
    $('shop-img-input').onchange = (e) => handleFile(e.target, e.target.files[0], 'shop');
    $('btn-item-fetch-meta').onclick = async () => {
      const meta = await fetchProductMeta($('item-src-url').value.trim());
      if (meta) {
        if (meta.title) $('item-name').value = meta.title;
        if (meta.image) { $('item-img-preview').src = meta.image; $('item-img-preview').classList.remove('hidden'); $('item-upload-placeholder').classList.add('hidden'); }
        toast('Ürün bilgileri getirildi!', 'ok');
      }
    };
    $('btn-item-ai-tag').onclick = () => runAiAutoTag(false);

    // Calendar
    $('btn-week-prev').onclick = () => { state.weekOffset--; renderCalendar(); };
    $('btn-week-next').onclick = () => { state.weekOffset++; renderCalendar(); };
    $('btn-week-today').onclick = () => { state.weekOffset = 0; renderCalendar(); };
    if ($('cal-no-repeat-toggle')) {
      $('cal-no-repeat-toggle').onchange = (e) => {
        state.settings.noRepeatWeek = Boolean(e.target.checked);
        saveLocal();
        toast(state.settings.noRepeatWeek ? 'Haftalık tekrarsız planlama açıldı.' : 'Tekrar kullanım serbest bırakıldı.', '');
      };
    }
    if ($('btn-cal-fill-empty')) $('btn-cal-fill-empty').onclick = () => fillEntireWeek(true);
    $('btn-cal-fill-week').onclick = () => fillEntireWeek(false);
    $('form-plan').addEventListener('submit', handlePlanSubmit);
    $('btn-plan-ai-fill').onclick = () => {
      const c = pickOutfitForDay({ dateIso: $('plan-date').value, occasionText: $('plan-event-name').value, usedTopIds: [], usedBottomHistory: [], sameDayIds: [], excludedSignatures: [[...state.selectedPlanItemIds].sort().join('|')] });
      state.selectedPlanItemIds = new Set(c.itemIds);
      renderPlanPicker();
      toast('Alternatif önerildi.', 'ok');
    };
    $('btn-confirm-worn').onclick = confirmWorn;

    // AI Subtabs & Mannequin Buttons (ONLY Anlık Önizleme / Gerçekçi AI / Takvime Kaydet)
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
        if (meta.image) { $('shop-img-preview').src = meta.image; $('shop-img-preview').classList.remove('hidden'); $('shop-upload-placeholder').classList.add('hidden'); }
        toast('Ürün bilgisi alındı.', 'ok');
      }
    };
    $('btn-shop-score').onclick = runShoppingScorer;

    // AI Tab Mannequin Actions
    $('btn-mq-render').onclick = () => { state.aiGeneratedUrls.ai = ''; renderMannequinStage('ai', [...state.selectedMqItemIds], true); };
    $('btn-mq-ai-tryon').onclick = () => runRealisticAiTryOn('ai', [...state.selectedMqItemIds], '');
    $('btn-mq-save-cal').onclick = () => openPlanModal({ date: todayIso(), slot: 'Ana Kombin', itemIds: [...state.selectedMqItemIds] });
    if ($('btn-mq-ban')) $('btn-mq-ban').onclick = () => openBanModal([...state.selectedMqItemIds], null);

    // Modal Mannequin Actions
    $('btn-modal-mq-instant').onclick = () => { state.aiGeneratedUrls.modal = ''; renderMannequinStage('modal', state.activeModalMqItemIds, true); };
    $('btn-modal-mq-ai').onclick = () => runRealisticAiTryOn('modal', state.activeModalMqItemIds, state.activeModalMqPlanId);
    if ($('btn-modal-mq-ban')) $('btn-modal-mq-ban').onclick = () => openBanModal(state.activeModalMqItemIds, state.activeModalMqPlanId);
    $('btn-modal-mq-save').onclick = () => {
      if (state.activeModalMqPlanId) {
        closeModal('modal-mannequin');
        toast('Kombin takvimde güncel!', 'ok');
      } else {
        closeModal('modal-mannequin');
        openPlanModal({ date: todayIso(), slot: 'Ana Kombin', itemIds: state.activeModalMqItemIds });
      }
    };

    // Settings
    $('btn-toggle-key-vis').onclick = () => {
      const inp = $('set-gemini-key');
      inp.type = inp.type === 'password' ? 'text' : 'password';
      $('btn-toggle-key-vis').textContent = inp.type === 'password' ? 'Göster' : 'Gizle';
    };
    $('set-theme').addEventListener('change', (e) => applyTheme(e.target.value));
    $('set-gemini-key').addEventListener('input', (e) => { state.settings.Gemini_API_Anahtari = e.target.value.trim(); updateGeminiKeyHint(); });
    $('btn-test-gemini-key').onclick = async () => {
      state.settings.Gemini_API_Anahtari = $('set-gemini-key').value.trim();
      state.settings.geminiModel = $('set-gemini-model').value;
      updateGeminiKeyHint();
      if (!state.settings.Gemini_API_Anahtari) { toast('Lütfen önce bir API anahtarı girin.', 'err'); return; }
      const btn = $('btn-test-gemini-key');
      btn.disabled = true; btn.textContent = 'Test ediliyor...';
      try {
        await callGemini([{ text: 'OK yaz.' }], false);
        toast('Gemini API anahtarı çalışıyor (200 OK)!', 'ok');
        if ($('gemini-key-badge')) { $('gemini-key-badge').textContent = 'Çalışıyor ✓'; $('gemini-key-badge').className = 'badge badge-ok'; }
        if ($('gemini-key-hint')) $('gemini-key-hint').innerHTML = '✓ Google API bağlantısı doğrulandı (200 OK).';
      } catch (err) {
        toast('Test hatası: ' + err.message, 'err');
        if ($('gemini-key-badge')) { $('gemini-key-badge').textContent = 'Hatalı'; $('gemini-key-badge').className = 'badge badge-danger'; }
        if ($('gemini-key-hint')) $('gemini-key-hint').textContent = '⚠ API yanıtı: ' + err.message;
      } finally { btn.disabled = false; btn.textContent = 'API Anahtarını Test Et'; }
    };
    $('btn-set-save').onclick = async () => {
      const prevCity = state.settings.Sehir;
      state.settings.gasUrl = $('set-gas-url').value.trim();
      state.settings.Gemini_API_Anahtari = $('set-gemini-key').value.trim();
      state.settings.geminiModel = $('set-gemini-model').value;
      state.settings.Sehir = $('set-city').value.trim() || 'İstanbul/Sultanbeyli';
      state.settings.Boy = String($('set-height').value || '183');
      state.settings.Tema = $('set-theme').value;
      applyTheme(state.settings.Tema); saveLocal(); updateGeminiKeyHint();
      if (state.settings.Sehir !== prevCity) {
        const geo = await geocodeCity(state.settings.Sehir);
        if (geo) { state.settings.lat = geo.lat; state.settings.lon = geo.lon; saveLocal(); }
        fetchWeather(true);
      }
      if (state.settings.gasUrl) {
        queueDriveTask(() => gasPost({ action: 'saveSettings', settings: { Gemini_API_Anahtari: state.settings.Gemini_API_Anahtari, Sehir: state.settings.Sehir, Boy: state.settings.Boy, Tema: state.settings.Tema } }).catch(() => {}));
      }
      toast('Ayarlar kaydedildi.', 'ok'); renderAiView();
    };
    $('btn-set-test-sync').onclick = async () => {
      state.settings.gasUrl = $('set-gas-url').value.trim(); saveLocal();
      if (!state.settings.gasUrl) { toast('Önce Web App URL girin.', 'err'); return; }
      try {
        const ping = await gasGet({ action: 'ping' });
        if (!ping.ok) throw new Error(ping.error || 'Ping hatası');
        toast('Bağlantı başarılı! Veriler çekiliyor...', 'ok');
        await pullFromDrive(false);
      } catch (err) {
        state.isGasConnected = false; updateSyncBadges(false, 'Hata', false);
        toast('Bağlantı hatası: ' + err.message, 'err');
      }
    };
    $('btn-set-pull-drive').onclick = () => pullFromDrive(false);
    $('btn-set-backup-drive').onclick = async () => {
      if (!state.settings.gasUrl) { toast('Önce Apps Script URL bağlayın.', 'err'); return; }
      try {
        const res = await gasPost({ action: 'createBackup' });
        if (res.ok) toast(`Drive yedeği oluşturuldu: ${res.fileName}`, 'ok'); else throw new Error(res.error);
      } catch (err) { toast('Yedek hatası: ' + err.message, 'err'); }
    };
    $('btn-export-json').onclick = () => {
      const blob = new Blob([JSON.stringify({ items: state.items, plans: state.plans, settings: { ...state.settings, Gemini_API_Anahtari: '' } }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `kilik-yedek-${todayIso()}.json`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    $('btn-import-json').onclick = () => $('import-json-input').click();
    $('import-json-input').onchange = (e) => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(r.result);
          if (Array.isArray(parsed.items)) state.items = parsed.items.map(normalizeItemQty);
          if (Array.isArray(parsed.plans)) state.plans = parsed.plans;
          saveLocal(); renderAll(); toast('JSON yedeği yüklendi.', 'ok');
        } catch (err) { toast('Geçersiz JSON.', 'err'); }
      };
      r.readAsText(file);
    };
    $('btn-reset-demo').onclick = () => {
      if (!confirm('Yerel veriler silinip demo gardırop yüklenecek. Onaylıyor musunuz?')) return;
      const demo = buildDemoData();
      state.items = demo.items.map(normalizeItemQty); state.plans = demo.plans;
      saveLocal(); renderAll(); toast('Demo sıfırlandı.', 'ok');
    };
  }

  function registerSw() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').then((reg) => reg.update().catch(() => {})).catch(() => {}); });
    }
  }

  function init() {
    loadLocal();
    bindEvents();
    renderAll();
    fetchWeather(false);
    if (state.settings.gasUrl) pullFromDrive(true);
    registerSw();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
