(function () {
  const currencies = {
    ko: { code: 'KRW', symbol: '₩', flag: 'ko', approx: '약', loading: '환율을 확인하는 중입니다.', unavailable: '환율을 불러오지 못했습니다.', asOf: '환율 기준 시각' },
    zh: { code: 'CNY', symbol: '¥', flag: 'zh', approx: '约' },
    en: { code: 'USD', symbol: '$', flag: 'us', approx: 'approx.', loading: 'Checking exchange rates.', unavailable: 'Exchange rates are unavailable.', asOf: 'Rate as of' },
  };
  const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  const chineseReference = { rate: 1.6004, date: '2026-12-13' };
  const rateUrl = location.origin === 'http://127.0.0.1:4318'
    ? '/api/course-rates'
    : 'https://admin-hub-production-5a8096d7.up.railway.app/public/course-rates';
  let quotes = {};
  let checked = false;
  let fetching;

  function render(scope = document) {
    const currency = currencies[window.INFINITY_LANG] || currencies.en;
    const fixed = currency.code === 'CNY';
    const quote = fixed ? chineseReference : quotes[currency.code];
    for (const price of scope.querySelectorAll('[data-course-myr]')) {
      const myr = Number(price.dataset.courseMyr);
      if (!Number.isFinite(myr) || myr <= 0) continue;
      price.querySelector('.price-myr').textContent = 'RM' + number.format(myr);
      const converted = price.querySelector('.price-converted');
      if (!quote) {
        converted.replaceChildren();
        converted.hidden = true;
        continue;
      }
      const flag = document.createElement('span');
      flag.className = 'price-flag';
      flag.setAttribute('aria-hidden', 'true');
      flag.innerHTML = window.INFINITY_I18N.flag(currency.flag);
      converted.replaceChildren('(', flag, currency.approx + ' ' + currency.symbol + number.format(myr * quote.rate) + ')');
      converted.hidden = false;
    }
    for (const status of scope.querySelectorAll('[data-fx-status]')) {
      if (fixed) {
        status.textContent = '参考汇率（' + chineseReference.date + '）：1 MYR ≈ ' + chineseReference.rate.toFixed(4) + ' CNY（Google Finance）';
        continue;
      }
      const link = document.createElement('a');
      link.href = 'https://www.google.com/finance/quote/MYR-' + currency.code;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Google Finance';
      const detail = quote
        ? currency.asOf + ' ' + new Date(quote.asOf).toLocaleString(document.documentElement.lang)
        : checked ? currency.unavailable : currency.loading;
      status.replaceChildren(link, ' · ' + detail);
    }
  }

  async function refresh() {
    if (window.INFINITY_LANG === 'zh') return;
    if (fetching) return fetching;
    fetching = (async () => {
      try {
        const response = await fetch(rateUrl, { cache: 'no-store', credentials: 'omit' });
        if (!response.ok) throw new Error('Exchange rate request failed');
        const result = await response.json();
        for (const code of ['KRW', 'USD']) {
          const quote = result.base === 'MYR' && result.quotes?.[code];
          if (quote && Number.isFinite(quote.rate) && quote.rate > 0 && Number.isFinite(Date.parse(quote.asOf))) {
            quotes[code] = quote;
          }
        }
      } catch {
        // Keep previously received quotes with their original timestamps.
      } finally {
        checked = true;
        render();
      }
    })();
    try { await fetching; } finally { fetching = undefined; }
  }

  window.renderCoursePrices = render;
  document.addEventListener('i18n:change', () => {
    render();
    if (!checked) refresh();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden) refresh(); }, 60_000);
  render();
  refresh();
})();
