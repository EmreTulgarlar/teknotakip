# ⚡ TeknoTakip — Premium Teknoloji & Envanter Yönetimi

**TeknoTakip**, satın aldığınız teknoloji ekipmanlarını, fiyatlarını, farklı para birimlerini, garanti durumlarını ve harcama istatistiklerinizi canlı döviz kuru ile takip edebileceğiniz modern, tam yığın (full-stack) ve Docker uyumlu bir web uygulamasıdır.

![TeknoTakip Banner](https://img.shields.io/badge/TeknoTakip-v1.0.0-00f2fe?style=for-the-badge&labelColor=0a0e17)
![NodeJS](https://img.shields.io/badge/Node.js-20.x-green?style=for-the-badge&logo=node.js)
![SQLite](https://img.shields.io/badge/SQLite-5.x-blue?style=for-the-badge&logo=sqlite)
![Docker](https://img.shields.io/badge/Docker-Ready-2496ed?style=for-the-badge&logo=docker)

## ✨ Özellikler

* **💎 Sleek Dark Mode & Glassmorphism:** Koyu siber arka plan, parlayan neon vurgular ve yarı saydam cam efektli tasarım.
* **💱 Canlı Döviz Kuru Çevirisi:** Ürünleri **TRY ₺, USD $, EUR €, GBP £** cinsinden ekleyin; sağ üstten ana gösterim para birimini değiştirdiğinizde tüm envanter anlık olarak hesaplanıp çevrilsin.
* **🛡️ Otomatik Garanti Takibi:** Satın alma tarihi ve garanti süresine (ay) göre garantisi devam eden ve süresi dolan ekipmanların takibi.
* **📊 Kategori Bazlı Harcama Grafiği:** Chart.js entegrasyonu ile interaktif harcama dağılımı görselleştirmesi.
* **🔍 Gelişmiş Arama ve Filtreleme:** Kategori, para birimi ve ürün adına/seri numarasına göre anlık arama ve sıralama.
* **📦 Kalıcı Veritabanı:** SQLite ile sıfır kurulum, tek dosya halinde kalıcı veri saklama.

---

## 🚀 Kurulum ve Çalıştırma

### Seçenek 1: Docker ile (Önerilen)
Herhangi bir Linux sunucusunda veya Docker kurulu bilgisayarda tek komutla başlatabilirsiniz:

```bash
docker compose up -d --build
```
Uygulama **`http://localhost:3000`** adresinde çalışmaya başlayacaktır. Veritabanı `./data/teknotakip.db` dosyasına kalıcı olarak kaydedilir.

---

### Seçenek 2: Yerel Node.js ile
1. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
2. Sunucuyu başlatın:
   ```bash
   npm start
   ```

---

## 🛠️ Teknolojiler
* **Backend:** Node.js, Express.js
* **Veritabanı:** SQLite3 (`better-sqlite3` / `sqlite3`)
* **Frontend:** HTML5, Vanilla CSS3 (Glassmorphism & HSL Color Tokens), Vanilla JavaScript, Chart.js
* **Dağıtım:** Docker & Docker Compose

## 📝 Lisans
Bu proje MIT lisansı ile lisanslanmıştır.
