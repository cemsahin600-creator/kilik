# Kılık — Akıllı Gardırop & Stil Asistanı

> **Kılık** (Eski Türkçe: *giyim kuşam, görünüş, biçim*) — Mobil öncelikli, koyu mod odaklı, Google Drive/Sheets ve Gemini AI destekli kişisel gardırop PWA uygulaması.

## Özellikler

- **Gardırop Envanteri & Ekleme:** Kamera/galeriden otomatik sıkıştırmalı fotoğraf yükleme, ürün linki ile akıllı ekleme ("Bunu Aldım"), temiz / kirlide / **Eskiler (Arşiv)** durum yönetimi.
- **Haftalık Gerçek Takvim:** İleri/geri kaydırılabilen hafta görünümü, güne özel **Ana Kombin** ve sınırsız **+ Ek Kombin Ekle** (toplantı, akşam yemeği vb.), canlı **Open-Meteo** hava durumu (İstanbul/Sultanbeyli varsayılan).
- **Gemini AI Stil Asistanı:**
  - *Kombin Öner:* Doğal dille hava ve etkinliğe uygun kombin oluşturma (yalnızca aktif & temiz parçalar).
  - *Alışveriş Puanla:* Link veya fotoğraf üzerinden 0–100 uyum puanı ve mevcut dolap eşleşmeleri.
  - *Sanal Manken (183 cm):* AI görsel üretim desteği ve HTML5 Canvas katmanlı editorial lookbook oluşturup Drive'a kaydetme.
- **İstatistik Paneli:** Aktif parça özeti, kategori dağılımı, en çok giyilenler ve 90+ gündür giyilmeyenler uyarısı.
- **Offline & Demo Modu:** Google Apps Script bağlı değilken bile `localStorage` ile anında çalışır ve test edilebilir.

## Kurulum & Yayınlama

1. **GitHub Pages Yayını:** `deploy_github_pages.bat` dosyasını çalıştırın veya bu klasörü `main` dalına push edip depo ayarlarından **Settings → Pages → Source: GitHub Actions** seçin.
2. **Backend (İsteğe Bağlı Bulut Senkronizasyonu):** `../02_Veritabani_ve_Loglar/Code.gs` dosyasını [script.google.com](https://script.google.com) üzerinde dağıtıp URL'yi uygulamanın **Ayarlar** sekmesine girin.
3. **Telefona Kurulum:** Yayınlanan `https://<kullaniciadi>.github.io/kilik/` adresini mobil tarayıcıda açıp **Ana ekrana ekle** seçeneğini kullanın.
