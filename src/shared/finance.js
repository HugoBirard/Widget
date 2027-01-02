// Zero-API-key live stock / ETF / index / crypto fetcher
// Uses Yahoo Finance batched Spark API (1 HTTP request for all symbols -> fast & avoids 429)
// with Binance fallback for crypto pairs.

const CACHE_TTL_MS = 45 * 1000;
const MAX_CACHE_ENTRIES = 200;
const MAX_SYMBOLS = 30;
const cache = new Map();

function setCacheEntry(key, value) {
  if (cache.has(key)) cache.delete(key);
  cache.set(key, value);
  while (cache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
}

const FRIENDLY_NAMES = {
  '^GSPC': 'S&P 500',
  '^FCHI': 'CAC 40',
  '^IXIC': 'NASDAQ',
  '^DJI': 'Dow Jones',
  '^STOXX50E': 'Euro Stoxx 50',
  'NVDA': 'NVIDIA',
  'AAPL': 'Apple',
  'MSFT': 'Microsoft',
  'GOOGL': 'Alphabet',
  'AMZN': 'Amazon',
  'TSLA': 'Tesla',
  'META': 'Meta',
  'MC.PA': 'LVMH',
  'AIR.PA': 'Airbus',
  'TTE.PA': 'TotalEnergies',
  'CW8.PA': 'Amundi MSCI World',
  'BTC-USD': 'Bitcoin',
  'ETH-USD': 'Ethereum',
  'SOL-USD': 'Solana',
  'EURUSD=X': 'EUR / USD'
};

function guessCurrency(symbol) {
  if (symbol.endsWith('.PA') || symbol.endsWith('.DE') || symbol.endsWith('.AS') || symbol === '^FCHI' || symbol === '^STOXX50E' || symbol.endsWith('-EUR')) {
    return { currency: 'EUR', currencySymbol: '€' };
  }
  if (symbol.endsWith('.L')) return { currency: 'GBP', currencySymbol: '£' };
  if (symbol.endsWith('.SW')) return { currency: 'CHF', currencySymbol: 'CHF ' };
  return { currency: 'USD', currencySymbol: '$' };
}

function downsample(values, maxPoints = 28) {
  if (values.length <= maxPoints) return values;
  const step = (values.length - 1) / (maxPoints - 1);
  return Array.from({ length: maxPoints }, (_, i) => values[Math.round(i * step)]);
}

async function fetchYahooSparkBatch(symbols) {
  const joined = symbols.map((s) => encodeURIComponent(s)).join(',');
  const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];

  for (const host of hosts) {
    const url = `https://${host}/v8/finance/spark?symbols=${joined}&range=1d&interval=15m`;
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept': 'application/json'
        },
        signal: AbortSignal.timeout(9000)
      });
      if (!res.ok) continue;
      const payload = await res.json();
      if (!payload || typeof payload !== 'object') continue;

      const out = new Map();
      for (const sym of symbols) {
        const entry = payload[sym] || payload[sym.toUpperCase()];
        if (!entry || !Array.isArray(entry.close)) continue;

        const closes = entry.close.filter((v) => typeof v === 'number' && Number.isFinite(v));
        const price = closes.length ? closes[closes.length - 1] : null;
        const prevClose =
          typeof entry.chartPreviousClose === 'number' && entry.chartPreviousClose > 0
            ? entry.chartPreviousClose
            : (closes[0] ?? price);

        if (price === null) continue;
        const change = prevClose ? price - prevClose : 0;
        const changePercent = prevClose ? (change / prevClose) * 100 : 0;
        const { currency, currencySymbol } = guessCurrency(sym);

        out.set(sym, {
          symbol: sym,
          name: FRIENDLY_NAMES[sym] || sym,
          price,
          prevClose,
          change,
          changePercent,
          currency,
          currencySymbol,
          sparkline: downsample(closes, 28),
          updatedAt: Date.now(),
          error: null
        });
      }
      return out;
    } catch {
      // Try next host
    }
  }
  return new Map();
}

async function fetchBinanceFallback(symbol) {
  const m = symbol.match(/^([A-Z0-9]+)-(USD|EUR)$/);
  if (!m) return null;
  const pair = m[2] === 'USD' ? `${m[1]}USDT` : `${m[1]}EUR`;
  try {
    const [tickerRes, klineRes] = await Promise.all([
      fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${pair}`, { signal: AbortSignal.timeout(6000) }),
      fetch(`https://api.binance.com/api/v3/klines?symbol=${pair}&interval=1h&limit=24`, { signal: AbortSignal.timeout(6000) })
    ]);
    if (!tickerRes.ok) return null;
    const t = await tickerRes.json();
    const klines = klineRes.ok ? await klineRes.json() : [];
    const price = Number(t.lastPrice);
    const prevClose = Number(t.prevClosePrice);
    const change = Number(t.priceChange);
    const changePercent = Number(t.priceChangePercent);
    const sparkline = Array.isArray(klines) ? klines.map((k) => Number(k[4])).filter(Number.isFinite) : [];
    const { currency, currencySymbol } = guessCurrency(symbol);

    return {
      symbol,
      name: FRIENDLY_NAMES[symbol] || symbol,
      price,
      prevClose,
      change,
      changePercent,
      currency,
      currencySymbol,
      sparkline,
      updatedAt: Date.now(),
      error: null
    };
  } catch {
    return null;
  }
}

async function getQuotes(symbols = [], forceRefresh = false) {
  const unique = [...new Set(symbols.map((s) => String(s).trim().toUpperCase()).filter(Boolean))].slice(0, MAX_SYMBOLS);
  if (!unique.length) return [];

  const now = Date.now();
  const toFetch = unique.filter((sym) => {
    const cached = cache.get(sym);
    return forceRefresh || !cached || now - cached.updatedAt >= CACHE_TTL_MS || cached.error;
  });

  if (toFetch.length) {
    // Batch up to 15 symbols per Yahoo Spark call
    for (let i = 0; i < toFetch.length; i += 15) {
      const chunk = toFetch.slice(i, i + 15);
      const results = await fetchYahooSparkBatch(chunk);
      for (const [sym, data] of results.entries()) {
        setCacheEntry(sym, data);
      }
      // Fallback for any missing crypto symbols
      for (const sym of chunk) {
        if (!results.has(sym)) {
          const cryptoData = await fetchBinanceFallback(sym);
          if (cryptoData) setCacheEntry(sym, cryptoData);
        }
      }
    }
  }

  return unique.map((sym) => {
    const item = cache.get(sym);
    if (item) return item;
    const { currency, currencySymbol } = guessCurrency(sym);
    return {
      symbol: sym,
      name: FRIENDLY_NAMES[sym] || sym,
      price: null,
      change: 0,
      changePercent: 0,
      currency,
      currencySymbol,
      sparkline: [],
      updatedAt: now,
      error: 'Introuvable'
    };
  });
}

module.exports = { getQuotes };
