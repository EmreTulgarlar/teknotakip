const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Veri dizininin var olduğundan emin olalım (Docker ve yerel depolama için kalıcı alan)
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'teknotakip.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Veritabanı bağlantı hatası:', err.message);
  } else {
    console.log('📦 SQLite veritabanına bağlanıldı:', dbPath);
    initDb();
  }
});

function initDb() {
  db.serialize(() => {
    // Ürünler tablosu oluşturuluyor
    db.run(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        price REAL NOT NULL,
        currency TEXT NOT NULL DEFAULT 'TRY',
        purchase_date TEXT,
        warranty_months INTEGER DEFAULT 24,
        store TEXT,
        serial_number TEXT,
        notes TEXT,
        icon_url TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `, (err) => {
      if (err) {
        console.error('Tablo oluşturma hatası:', err.message);
        return;
      }
      
      // Tablo boş mu kontrol edelim, boşsa örnek ürünler (seed data) ekleyelim
      db.get('SELECT COUNT(*) as count FROM products', [], (err, row) => {
        if (row && row.count === 0) {
          console.log('🌱 Örnek teknoloji ürünleri veritabanına ekleniyor...');
          const stmt = db.prepare(`
            INSERT INTO products (name, category, price, currency, purchase_date, warranty_months, store, serial_number, notes, icon_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);
          
          const seedProducts = [
            ['MacBook Pro M3 Max 16"', 'Bilgisayar', 3499, 'USD', '2026-01-15', 24, 'Apple Store', 'C02G1234ABCD', 'İş ve yazılım geliştirme bilgisayarı', '💻'],
            ['iPhone 16 Pro 256GB', 'Telefon & Tablet', 74999, 'TRY', '2026-03-10', 24, 'Troy Apple Store', 'F2LX9876ZYXW', 'Uzay siyahı renk, AppleCare+ var', '📱'],
            ['Sony WH-1000XM5 Kulaklık', 'Ses & Müzik', 349, 'EUR', '2026-02-20', 24, 'Amazon Almanya', 'SN-SONY-5542', 'Aktif gürültü engelleyici (ANC)', '🎧'],
            ['Samsung 990 PRO 2TB NVMe SSD', 'Donanım & Parça', 6800, 'TRY', '2026-05-12', 36, 'İncehesap', 'S734NJ0X1234', '7450MB/s okuma hızı, sunucu ve PC için', '💾'],
            ['LG C3 55" OLED 4K TV', 'Akıllı Ev & TV', 1299, 'USD', '2025-11-25', 24, 'MediaMarkt', 'LG-OLED-9988', '120Hz oyun ve sinema ekranı', '📺']
          ];
          
          seedProducts.forEach((p) => stmt.run(p));
          stmt.finalize();
          console.log('✅ 5 adet örnek ürün başarıyla eklendi!');
        }
      });
    });
  });
}

module.exports = db;
