// State Yönetimi
let products = [];
let exchangeRates = {
  base: 'TRY',
  rates: { TRY: 1, USD: 0.0305, EUR: 0.0282, GBP: 0.0238 },
  lastUpdated: null
};
let displayCurrency = 'TRY';
let categoryChartInstance = null;

// DOM Elementleri
const productsGrid = document.getElementById('productsGrid');
const searchInput = document.getElementById('searchInput');
const filterCategory = document.getElementById('filterCategory');
const filterCurrency = document.getElementById('filterCurrency');
const sortBy = document.getElementById('sortBy');
const displayCurrencySelect = document.getElementById('displayCurrency');
const filteredCountBadge = document.getElementById('filteredCountBadge');

// Modal Elementleri
const modal = document.getElementById('productModal');
const openModalBtn = document.getElementById('openAddModalBtn');
const closeModalBtn = document.getElementById('closeModalBtn');
const cancelBtn = document.getElementById('cancelBtn');
const productForm = document.getElementById('productForm');
const modalTitle = document.getElementById('modalTitle');

// Sayfa Yüklendiğinde
document.addEventListener('DOMContentLoaded', async () => {
  await fetchRates();
  await loadData();
  setupEventListeners();
});

// Olay Dinleyicileri (Event Listeners)
function setupEventListeners() {
  searchInput.addEventListener('input', debounce(loadProducts, 300));
  filterCategory.addEventListener('change', loadProducts);
  filterCurrency.addEventListener('change', loadProducts);
  sortBy.addEventListener('change', loadProducts);
  
  displayCurrencySelect.addEventListener('change', (e) => {
    displayCurrency = e.target.value;
    renderProducts(products);
    loadStats();
  });

  openModalBtn.addEventListener('click', () => openModal());
  closeModalBtn.addEventListener('click', closeModal);
  cancelBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  productForm.addEventListener('submit', handleFormSubmit);
}

// 1. Döviz Kurlarını Çek
async function fetchRates() {
  try {
    const res = await fetch('/api/rates');
    if (res.ok) {
      exchangeRates = await res.json();
      updateRatesBadge();
    }
  } catch (err) {
    console.warn('Kurlar alınamadı, yerel önbellek kullanılıyor:', err);
  }
}

function updateRatesBadge() {
  const rateUsd = exchangeRates.rates['USD'] ? (1 / exchangeRates.rates['USD']).toFixed(2) : '32.80';
  const rateEur = exchangeRates.rates['EUR'] ? (1 / exchangeRates.rates['EUR']).toFixed(2) : '35.50';
  
  document.getElementById('rateUsd').textContent = `${rateUsd} ₺`;
  document.getElementById('rateEur').textContent = `${rateEur} ₺`;
}

// 2. Verileri Yükle
async function loadData() {
  await Promise.all([loadProducts(), loadStats()]);
}

async function loadProducts() {
  productsGrid.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Ekipmanlar yükleniyor...</p></div>';
  
  const category = filterCategory.value;
  const currency = filterCurrency.value;
  const search = searchInput.value.trim();
  const sort = sortBy.value;

  const params = new URLSearchParams();
  if (category !== 'All') params.append('category', category);
  if (currency !== 'All') params.append('currency', currency);
  if (search) params.append('search', search);
  if (sort) params.append('sort', sort);

  try {
    const res = await fetch(`/api/products?${params.toString()}`);
    products = await res.json();
    renderProducts(products);
  } catch (err) {
    productsGrid.innerHTML = `<div class="loading-state"><p style="color:var(--accent-pink)">❌ Veriler yüklenirken hata oluştu: ${err.message}</p></div>`;
  }
}

// 3. İstatistikleri ve Grafikleri Yükle
async function loadStats() {
  try {
    const res = await fetch('/api/stats');
    const stats = await res.json();
    renderStats(stats);
    renderChart(stats.category_breakdown);
  } catch (err) {
    console.error('İstatistik hatası:', err);
  }
}

// 4. İstatistik Kartlarını Render Et
function renderStats(stats) {
  const symbol = getCurrencySymbol(displayCurrency);
  const rate = getConversionRate('TRY', displayCurrency);

  const convertedTotal = Math.round(stats.total_try * rate);
  const convertedUsd = Math.round(stats.total_try * getConversionRate('TRY', 'USD'));

  document.getElementById('statTotalValue').textContent = `${symbol} ${convertedTotal.toLocaleString('tr-TR')}`;
  document.getElementById('statTotalSub').textContent = displayCurrency === 'USD' ? `~ ₺ ${stats.total_try.toLocaleString('tr-TR')} TRY` : `~ $${convertedUsd.toLocaleString('en-US')} USD`;

  document.getElementById('statTotalItems').textContent = stats.total_items;
  document.getElementById('statActiveWarranty').textContent = stats.active_warranty;
  document.getElementById('statExpiredWarranty').textContent = `${stats.expired_warranty} ürünün garantisi bitti`;

  if (stats.most_expensive) {
    const mePrice = Math.round(stats.most_expensive.price_try * rate);
    document.getElementById('statMostExpensiveName').textContent = stats.most_expensive.name;
    document.getElementById('statMostExpensivePrice').textContent = `${symbol} ${mePrice.toLocaleString('tr-TR')} (${stats.most_expensive.store || 'Belirtilmedi'})`;
  } else {
    document.getElementById('statMostExpensiveName').textContent = 'Henüz Yok';
    document.getElementById('statMostExpensivePrice').textContent = '-';
  }
}

// 5. Ürünleri Ekrana Çiz
function renderProducts(items) {
  filteredCountBadge.textContent = `${items.length} Ekipman Gösteriliyor`;

  if (items.length === 0) {
    productsGrid.innerHTML = `
      <div class="loading-state" style="grid-column: 1 / -1;">
        <p style="font-size: 16px; color: var(--text-secondary);">🔍 Aradığınız kriterlere uygun ürün bulunamadı.</p>
      </div>`;
    return;
  }

  const today = new Date();
  const symbol = getCurrencySymbol(displayCurrency);

  productsGrid.innerHTML = items.map(p => {
    // Garanti Hesabı
    let warrantyBadgeHtml = '<span class="warranty-badge">Belirsiz</span>';
    if (p.purchase_date && p.warranty_months) {
      const pDate = new Date(p.purchase_date);
      const expDate = new Date(pDate.setMonth(pDate.getMonth() + p.warranty_months));
      if (expDate >= today) {
        warrantyBadgeHtml = `<span class="warranty-badge warranty-active">🛡️ Garanti Devam Ediyor</span>`;
      } else {
        warrantyBadgeHtml = `<span class="warranty-badge warranty-expired">⚠️ Garanti Bitti</span>`;
      }
    }

    // Fiyat Çevirisi (Ürünün orijinal para biriminden -> Seçilen gösterim birimine)
    const originalSymbol = getCurrencySymbol(p.currency);
    const convertedPrice = convertAmount(p.price, p.currency, displayCurrency);
    const isSameCurrency = p.currency === displayCurrency;

    return `
      <div class="product-card glass-card">
        <div>
          <div class="card-top">
            <div class="product-icon-wrap">${p.icon_url || '💻'}</div>
            ${warrantyBadgeHtml}
          </div>
          
          <div class="card-body">
            <h4>${p.name}</h4>
            <span class="category-tag">● ${p.category}</span>
            
            <div class="product-meta">
              <div class="meta-row">
                <span>📅 Satın Alma:</span>
                <strong>${p.purchase_date || 'Belirtilmedi'}</strong>
              </div>
              <div class="meta-row">
                <span>🏪 Mağaza:</span>
                <strong>${p.store || '-'}</strong>
              </div>
              <div class="meta-row">
                <span>🔖 S/N:</span>
                <strong style="font-family: monospace;">${p.serial_number || '-'}</strong>
              </div>
              ${p.notes ? `<div style="margin-top:4px; font-style:italic; color:var(--text-muted);">"${p.notes}"</div>` : ''}
            </div>
          </div>
        </div>

        <div class="card-footer">
          <div class="price-container">
            <span class="price-main">${symbol} ${convertedPrice.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            ${!isSameCurrency ? `<span class="price-converted">Orijinal: ${originalSymbol} ${p.price.toLocaleString()} ${p.currency}</span>` : ''}
          </div>
          
          <div class="card-actions">
            <button class="btn-icon" onclick="editProduct(${p.id})" title="Düzenle">✏️</button>
            <button class="btn-icon delete" onclick="deleteProduct(${p.id}, '${p.name.replace(/'/g, "\\'")}')" title="Sil">🗑️</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// 6. Chart.js Harcama Grafiği
function renderChart(breakdown) {
  const ctx = document.getElementById('categoryChart').getContext('2d');
  
  const labels = Object.keys(breakdown || {});
  const data = labels.map(cat => Math.round(convertAmount(breakdown[cat].total_try, 'TRY', displayCurrency)));
  const symbol = getCurrencySymbol(displayCurrency);

  const colors = ['#00f2fe', '#9b51e0', '#ff0844', '#10b981', '#f59e0b', '#3b82f6', '#ec4899'];

  if (categoryChartInstance) {
    categoryChartInstance.destroy();
  }

  categoryChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: data,
        backgroundColor: colors,
        borderColor: '#121928',
        borderWidth: 2,
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: { color: '#f0f4f8', font: { family: 'Inter', size: 13, weight: '500' }, padding: 16 }
        },
        tooltip: {
          backgroundColor: 'rgba(10, 14, 23, 0.9)',
          titleFont: { family: 'Outfit', size: 14 },
          bodyFont: { family: 'Inter', size: 13 },
          borderColor: 'rgba(0, 242, 254, 0.3)',
          borderWidth: 1,
          padding: 12,
          callbacks: {
            label: function(context) {
              return ` ${context.label}: ${symbol} ${context.raw.toLocaleString('tr-TR')}`;
            }
          }
        }
      },
      cutout: '65%'
    }
  });
}

// 7. Modal ve Form İşlemleri
function openModal(product = null) {
  productForm.reset();
  if (product) {
    modalTitle.textContent = '✏️ Ekipmanı Düzenle';
    document.getElementById('productId').value = product.id;
    document.getElementById('name').value = product.name;
    document.getElementById('category').value = product.category;
    document.getElementById('price').value = product.price;
    document.getElementById('currency').value = product.currency;
    document.getElementById('purchase_date').value = product.purchase_date;
    document.getElementById('warranty_months').value = product.warranty_months;
    document.getElementById('store').value = product.store || '';
    document.getElementById('serial_number').value = product.serial_number || '';
    document.getElementById('notes').value = product.notes || '';
    document.getElementById('icon_url').value = product.icon_url || '💻';
  } else {
    modalTitle.textContent = '🆕 Yeni Ekipman Ekle';
    document.getElementById('productId').value = '';
    document.getElementById('purchase_date').value = new Date().toISOString().split('T')[0];
  }
  modal.classList.add('active');
}

function closeModal() {
  modal.classList.remove('active');
}

async function handleFormSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('productId').value;
  
  const payload = {
    name: document.getElementById('name').value.trim(),
    category: document.getElementById('category').value,
    price: parseFloat(document.getElementById('price').value),
    currency: document.getElementById('currency').value,
    purchase_date: document.getElementById('purchase_date').value,
    warranty_months: parseInt(document.getElementById('warranty_months').value) || 24,
    store: document.getElementById('store').value.trim(),
    serial_number: document.getElementById('serial_number').value.trim(),
    notes: document.getElementById('notes').value.trim(),
    icon_url: document.getElementById('icon_url').value
  };

  try {
    const url = id ? `/api/products/${id}` : '/api/products';
    const method = id ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      closeModal();
      await loadData();
    } else {
      const err = await res.json();
      alert('Hata: ' + err.error);
    }
  } catch (err) {
    alert('Sunucu iletişim hatası: ' + err.message);
  }
}

async function editProduct(id) {
  const p = products.find(item => item.id === id);
  if (p) openModal(p);
}

async function deleteProduct(id, name) {
  if (confirm(`"${name}" adlı ekipmanı envanterden silmek istediğinize emin misiniz?`)) {
    try {
      const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
      if (res.ok) {
        await loadData();
      }
    } catch (err) {
      alert('Silinirken hata oluştu: ' + err.message);
    }
  }
}

// Yardımcı Fonksiyonlar (Kur Hesaplama & Semboller)
function getConversionRate(fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) return 1;
  
  // Önce TRY'ye çevir, sonra hedefe çevir
  const rateToTry = fromCurrency === 'TRY' ? 1 : (exchangeRates.rates[fromCurrency] ? (1 / exchangeRates.rates[fromCurrency]) : 1);
  const rateFromTry = toCurrency === 'TRY' ? 1 : (exchangeRates.rates[toCurrency] || 1);
  
  return rateToTry * rateFromTry;
}

function convertAmount(amount, fromCurrency, toCurrency) {
  return amount * getConversionRate(fromCurrency, toCurrency);
}

function getCurrencySymbol(cur) {
  switch (cur) {
    case 'TRY': return '₺';
    case 'USD': return '$';
    case 'EUR': return '€';
    case 'GBP': return '£';
    default: return cur;
  }
}

function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}
