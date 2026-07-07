const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Canlı Döviz Kuru ÖnBelleği (Cache) - Baz Para Birimi: TRY
let exchangeRatesCache = {
  base: 'TRY',
  rates: {
    TRY: 1,
    USD: 0.0305, // 1 USD ~ 32.80 TRY (Varsayılan yedek)
    EUR: 0.0282, // 1 EUR ~ 35.50 TRY
    GBP: 0.0238  // 1 GBP ~ 42.00 TRY
  },
  lastUpdated: null
};

// Canlı kurları çek (Ücretsiz API: open.er-api.com)
async function fetchExchangeRates() {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/TRY');
    if (res.ok) {
      const data = await res.json();
      if (data && data.rates) {
        exchangeRatesCache.rates = data.rates;
        exchangeRatesCache.lastUpdated = new Date().toISOString();
        console.log('💱 Canlı döviz kurları güncellendi (Baz: TRY)');
      }
    }
  } catch (err) {
    console.warn('⚠️ Canlı kur API erişilemedi, çevrimdışı yedek kurlar kullanılıyor.');
  }
}

// Sunucu başlarken ve her saat başı kurları güncelle
fetchExchangeRates();
setInterval(fetchExchangeRates, 3600 * 1000);

// --- API ENDPOINTS ---

// 1. Döviz Kurlarını Getir
app.get('/api/rates', (req, res) => {
  res.json(exchangeRatesCache);
});

// 2. Tüm Ürünleri Listele (Filtreleme, Arama ve Sıralama desteği ile)
app.get('/api/products', (req, res) => {
  const { category, currency, search, sort } = req.query;
  let query = 'SELECT * FROM products WHERE 1=1';
  const params = [];

  if (category && category !== 'All') {
    query += ' AND category = ?';
    params.push(category);
  }
  if (currency && currency !== 'All') {
    query += ' AND currency = ?';
    params.push(currency);
  }
  if (search) {
    query += ' AND (name LIKE ? OR store LIKE ? OR serial_number LIKE ? OR notes LIKE ?)';
    const searchParam = `%${search}%`;
    params.push(searchParam, searchParam, searchParam, searchParam);
  }

  // Sıralama
  if (sort === 'price_desc') {
    query += ' ORDER BY price DESC';
  } else if (sort === 'price_asc') {
    query += ' ORDER BY price ASC';
  } else if (sort === 'date_asc') {
    query += ' ORDER BY purchase_date ASC';
  } else {
    query += ' ORDER BY purchase_date DESC, id DESC';
  }

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// 3. Tek Ürün Getir
app.get('/api/products/:id', (req, res) => {
  db.get('SELECT * FROM products WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Ürün bulunamadı' });
    res.json(row);
  });
});

// 4. Yeni Ürün Ekle
app.post('/api/products', (req, res) => {
  const { name, category, price, currency, purchase_date, warranty_months, store, serial_number, notes, icon_url } = req.body;
  if (!name || !category || price === undefined) {
    return res.status(400).json({ error: 'Ürün adı, kategori ve fiyat zorunludur.' });
  }

  const stmt = db.prepare(`
    INSERT INTO products (name, category, price, currency, purchase_date, warranty_months, store, serial_number, notes, icon_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run([name, category, price, currency || 'TRY', purchase_date || new Date().toISOString().split('T')[0], warranty_months || 24, store || '', serial_number || '', notes || '', icon_url || '💻'], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    db.get('SELECT * FROM products WHERE id = ?', [this.lastID], (err, row) => {
      res.status(201).json(row);
    });
  });
});

// 5. Ürün Güncelle
app.put('/api/products/:id', (req, res) => {
  const { name, category, price, currency, purchase_date, warranty_months, store, serial_number, notes, icon_url } = req.body;
  
  db.run(`
    UPDATE products 
    SET name = ?, category = ?, price = ?, currency = ?, purchase_date = ?, warranty_months = ?, store = ?, serial_number = ?, notes = ?, icon_url = ?
    WHERE id = ?
  `, [name, category, price, currency, purchase_date, warranty_months, store, serial_number, notes, icon_url, req.params.id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Güncellenecek ürün bulunamadı' });
    
    db.get('SELECT * FROM products WHERE id = ?', [req.params.id], (err, row) => {
      res.json(row);
    });
  });
});

// 6. Ürün Sil
app.delete('/api/products/:id', (req, res) => {
  db.run('DELETE FROM products WHERE id = ?', [req.params.id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Silinecek ürün bulunamadı' });
    res.json({ message: 'Ürün başarıyla silindi', id: req.params.id });
  });
});

// 7. Gelişmiş İstatistikler ve Toplam Portföy Değeri
app.get('/api/stats', (req, res) => {
  db.all('SELECT * FROM products', [], (err, products) => {
    if (err) return res.status(500).json({ error: err.message });

    let totalTry = 0;
    let totalUsd = 0;
    let totalEur = 0;
    let activeWarrantyCount = 0;
    let expiredWarrantyCount = 0;
    let mostExpensiveItem = null;
    let maxPriceInTry = -1;

    const categoryBreakdown = {};
    const today = new Date();

    products.forEach(p => {
      const rateToTry = exchangeRatesCache.rates[p.currency] ? (1 / exchangeRatesCache.rates[p.currency]) : 1;
      const priceInTry = p.price * rateToTry;
      const priceInUsd = priceInTry * (exchangeRatesCache.rates['USD'] || 0.0305);
      const priceInEur = priceInTry * (exchangeRatesCache.rates['EUR'] || 0.0282);

      totalTry += priceInTry;
      totalUsd += priceInUsd;
      totalEur += priceInEur;

      // En pahalı ürün kontrolü
      if (priceInTry > maxPriceInTry) {
        maxPriceInTry = priceInTry;
        mostExpensiveItem = { ...p, price_try: Math.round(priceInTry), price_usd: Math.round(priceInUsd) };
      }

      // Garanti durumu kontrolü
      if (p.purchase_date && p.warranty_months) {
        const purchaseDate = new Date(p.purchase_date);
        const expiryDate = new Date(purchaseDate.setMonth(purchaseDate.getMonth() + p.warranty_months));
        if (expiryDate >= today) {
          activeWarrantyCount++;
        } else {
          expiredWarrantyCount++;
        }
      } else {
        activeWarrantyCount++;
      }

      // Kategori dağılımı
      if (!categoryBreakdown[p.category]) {
        categoryBreakdown[p.category] = { count: 0, total_try: 0, total_usd: 0 };
      }
      categoryBreakdown[p.category].count += 1;
      categoryBreakdown[p.category].total_try += priceInTry;
      categoryBreakdown[p.category].total_usd += priceInUsd;
    });

    res.json({
      total_items: products.length,
      total_try: Math.round(totalTry),
      total_usd: Math.round(totalUsd),
      total_eur: Math.round(totalEur),
      active_warranty: activeWarrantyCount,
      expired_warranty: expiredWarrantyCount,
      most_expensive: mostExpensiveItem,
      category_breakdown: categoryBreakdown,
      rates_last_updated: exchangeRatesCache.lastUpdated
    });
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 TeknoTakip Sunucusu Başlatıldı! http://localhost:${PORT}`);
});
