document.addEventListener('DOMContentLoaded', () => {
  const catalogSection = document.querySelector('.catalog-items-col');
  const filterForm = document.querySelector('.filters-col form');
  const grid = document.querySelector('.catalog-items-col .featured-grid');
  if (!catalogSection || !filterForm || !grid) return;

  const sortSelect = catalogSection.querySelector('select[name="sort"]');
  const currencySelect = document.getElementById('currency-select');
  const currencyStatus = document.getElementById('currency-status');
  const resultsCount = document.getElementById('results-count');

  const minPriceInput = filterForm.querySelector('input[name="min_price"]');
  const maxPriceInput = filterForm.querySelector('input[name="max_price"]');
  const stockCheckbox = filterForm.querySelector('input[name="stock"]');
  const applyBtn = filterForm.querySelector('button[type="button"], button[type="submit"]');

  let cards = Array.from(grid.querySelectorAll('article.card'));
  let exchangeRates = { RUB: 1 };

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function ensureCatalogStatus() {
    let statusEl = document.getElementById('catalog-status');
    if (!statusEl) {
      statusEl = document.createElement('p');
      statusEl.id = 'catalog-status';
      statusEl.className = 'form-status';
      grid.insertAdjacentElement('beforebegin', statusEl);
    }
    return statusEl;
  }

  const catalogStatus = ensureCatalogStatus();

  // Создаём контейнеры ошибок рядом с полями цены, если их ещё нет
  function ensurePriceError(input, id) {
    let err = document.getElementById(id);
    if (!err && input && input.parentElement) {
      err = document.createElement('span');
      err.id = id;
      err.className = 'field-error';
      input.parentElement.insertAdjacentElement('afterend', err);
    }
    return err;
  }

  const minPriceError = ensurePriceError(minPriceInput, 'min-price-error');
  const maxPriceError = ensurePriceError(maxPriceInput, 'max-price-error');

  function indexCardsOrder() {
    cards.forEach((card, index) => {
      if (!card.dataset.order) card.dataset.order = String(index);
    });
  }

  function getCheckedValues(name) {
    return Array.from(filterForm.querySelectorAll(`input[name="${name}"]:checked`))
      .map(el => el.value.toLowerCase());
  }

  function validatePrices() {
    let valid = true;
    [minPriceInput, maxPriceInput].forEach(inp => inp && inp.classList.remove('input-invalid'));
    [minPriceError, maxPriceError].forEach(el => { if (el) el.textContent = ''; });

    const minRaw = minPriceInput ? minPriceInput.value.trim() : '';
    const maxRaw = maxPriceInput ? maxPriceInput.value.trim() : '';

    if (minRaw !== '' && Number(minRaw) < 0) {
      if (minPriceError) minPriceError.textContent = 'Цена не может быть меньше 0';
      minPriceInput.classList.add('input-invalid');
      valid = false;
    }
    if (maxRaw !== '' && Number(maxRaw) < 0) {
      if (maxPriceError) maxPriceError.textContent = 'Цена не может быть меньше 0';
      maxPriceInput.classList.add('input-invalid');
      valid = false;
    }
    if (valid && minRaw !== '' && maxRaw !== '' && Number(minRaw) > Number(maxRaw)) {
      if (maxPriceError) maxPriceError.textContent = '«До» должно быть не меньше «От»';
      maxPriceInput.classList.add('input-invalid');
      valid = false;
    }
    return valid;
  }

  function getCardPrice(card) {
    if (card.dataset.price) return Number(card.dataset.price);
    const priceEl = card.querySelector('.price');
    if (!priceEl) return 0;
    return Number(String(priceEl.textContent).replace(/[^\d]/g, '')) || 0;
  }

  function renderProducts(products) {
    grid.innerHTML = products.map((item, idx) => {
      const id = Number(item.id);
      const title = escapeHtml(item.title);
      const category = escapeHtml(String(item.category || '').toLowerCase());
      const brand = escapeHtml(String(item.brand || '').toLowerCase());
      const brandLabel = escapeHtml(item.brand || '');
      const categoryLabel = escapeHtml(item.category || '');
      const priceRub = Number(item.price_rub) || 0;
      const inStock = Boolean(item.in_stock);
      const image = escapeHtml(item.image || 'images/b9.png');
      const description = escapeHtml(item.description || '');

      return `
        <article class="card product-item"
                 data-id="${id}"
                 data-category="${category}"
                 data-brand="${brand}"
                 data-price="${priceRub}"
                 data-stock="${inStock}"
                 data-order="${idx}">
          <img src="${image}" alt="${title}" class="product-thumb" width="400" height="300">
          <span class="card-tag">${categoryLabel} · ${brandLabel}</span>
          <h3><a href="product.html?id=${id}">${title}</a></h3>
          <p>${description}</p>
          <div class="card-footer">
            <span class="price" data-base-price="${priceRub}">${Math.round(priceRub).toLocaleString('ru-RU')} ₽</span>
            <a href="product.html?id=${id}" class="btn btn-surface">Подробнее</a>
          </div>
        </article>
      `;
    }).join('');

    cards = Array.from(grid.querySelectorAll('article.card'));
    indexCardsOrder();
  }

  function applyFiltersAndSort() {
    if (!validatePrices()) return;

    const categories = getCheckedValues('cat');
    const brands = getCheckedValues('brand');
    const minPrice = minPriceInput && minPriceInput.value.trim() !== '' ? Number(minPriceInput.value) : 0;
    const maxPrice = maxPriceInput && maxPriceInput.value.trim() !== '' ? Number(maxPriceInput.value) : Infinity;
    const onlyInStock = stockCheckbox ? stockCheckbox.checked : false;

    let visibleCount = 0;

    cards.forEach(card => {
      const cat = (card.dataset.category || '').toLowerCase();
      const brand = (card.dataset.brand || '').toLowerCase();
      const price = getCardPrice(card);
      const inStock = card.dataset.stock ? card.dataset.stock === 'true' : true;

      const matchCat = categories.length === 0 || (cat && categories.includes(cat));
      const matchBrand = brands.length === 0 || (brand && brands.includes(brand));
      const matchPrice = price >= minPrice && price <= maxPrice;
      const matchStock = !onlyInStock || inStock;

      const visible = matchCat && matchBrand && matchPrice && matchStock;
      card.classList.toggle('hidden', !visible);
      if (visible) visibleCount++;
    });

    const sortMode = sortSelect ? sortSelect.value : 'popular';
    const sorted = [...cards].sort((a, b) => {
      if (sortMode === 'price_asc' || sortMode === 'price-asc') {
        return getCardPrice(a) - getCardPrice(b);
      }
      if (sortMode === 'price_desc' || sortMode === 'price-desc') {
        return getCardPrice(b) - getCardPrice(a);
      }
      return Number(a.dataset.order) - Number(b.dataset.order);
    });

    sorted.forEach(card => grid.appendChild(card));

    if (resultsCount) {
      resultsCount.textContent = visibleCount > 0
        ? `Найдено товаров: ${visibleCount}`
        : 'По выбранным параметрам товары не найдены.';
    }
  }

  function updatePricesDisplay() {
    if (!currencySelect) return;
    const currency = currencySelect.value;
    const rate = exchangeRates[currency] || 1;
    const symbols = { RUB: '₽', USD: '$', EUR: '€' };
    const symbol = symbols[currency] || currency;

    cards.forEach(card => {
      const priceEl = card.querySelector('.price');
      if (!priceEl) return;
      if (!priceEl.dataset.basePrice) {
        priceEl.dataset.basePrice = String(getCardPrice(card));
      }
      const baseRub = Number(priceEl.dataset.basePrice);
      const formatted = currency === 'RUB'
        ? Math.round(baseRub).toLocaleString('ru-RU')
        : (baseRub / rate).toFixed(2);
      priceEl.textContent = `${formatted} ${symbol}`;
    });
  }

  function renderRatesChips(usd, eur) {
    if (!currencyStatus) return;
    currencyStatus.innerHTML = `
      <span class="currency-source">ЦБ РФ:</span>
      <span class="rate-chip">1 USD <span class="rate-eq">=</span> <span class="rate-value">${usd.toFixed(2)} ₽</span></span>
      <span class="rate-chip">1 EUR <span class="rate-eq">=</span> <span class="rate-value">${eur.toFixed(2)} ₽</span></span>
    `;
  }

  function renderRatesError(message) {
    if (!currencyStatus) return;
    currencyStatus.innerHTML = `<span class="currency-error">${escapeHtml(message)}</span>`;
  }

  async function loadProducts() {
    catalogStatus.className = 'form-status';
    catalogStatus.textContent = 'Загрузка товаров из базы данных…';

    try {
      const response = await fetch('/api/products');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const products = await response.json();

      renderProducts(products);
      catalogStatus.classList.add('hidden');
      applyFiltersAndSort();
      updatePricesDisplay();
    } catch {
      catalogStatus.className = 'form-status error';
      catalogStatus.classList.remove('hidden');
      catalogStatus.textContent = 'Не удалось загрузить каталог с сервера. Запустите FastAPI на порту 8000.';
      if (cards.length > 0) {
        indexCardsOrder();
        applyFiltersAndSort();
      }
    }
  }

  async function loadExchangeRates() {
    if (!currencyStatus || !currencySelect) return;
    currencyStatus.innerHTML = '<span class="currency-source">Загрузка курсов ЦБ РФ…</span>';
    currencySelect.disabled = true;

    try {
      const response = await fetch('https://www.cbr-xml-daily.ru/daily_json.js');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      exchangeRates.USD = data.Valute.USD.Value;
      exchangeRates.EUR = data.Valute.EUR.Value;

      renderRatesChips(exchangeRates.USD, exchangeRates.EUR);
      currencySelect.disabled = false;
    } catch {
      renderRatesError('Не удалось загрузить курсы валют (нет сети). Показаны цены в рублях.');
      currencySelect.value = 'RUB';
      currencySelect.disabled = true;
      updatePricesDisplay();
    }
  }

  if (applyBtn) {
    applyBtn.addEventListener('click', applyFiltersAndSort);
  }
  filterForm.addEventListener('submit', e => {
    e.preventDefault();
    applyFiltersAndSort();
  });
  filterForm.addEventListener('reset', () => {
    setTimeout(() => {
      [minPriceError, maxPriceError].forEach(el => { if (el) el.textContent = ''; });
      [minPriceInput, maxPriceInput].forEach(inp => inp && inp.classList.remove('input-invalid'));
      applyFiltersAndSort();
    }, 0);
  });

  if (sortSelect) {
    sortSelect.addEventListener('change', applyFiltersAndSort);
  }
  if (currencySelect) {
    currencySelect.addEventListener('change', updatePricesDisplay);
  }

  loadProducts();
  loadExchangeRates();
});