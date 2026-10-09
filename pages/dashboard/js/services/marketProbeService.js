/**
 * Market Probe & Live Stock Fetcher Engine - v1.5
 * Architecture: Object-Oriented Programming (OOP)
 * Multi-proxy fallback, zero synthetic overrides, 15-min in-memory quote cache.
 */

export class MarketProbeService {
  constructor(stockStorage, sqliteLedger, onPricesUpdated) {
    this.stockStorage = stockStorage;
    this.sqliteLedger = sqliteLedger;
    this.onPricesUpdated = onPricesUpdated;

    this.isMarketActiveToday = false;
    this.lastCheckTimestamp = 0;
    this.quoteMemoryCache = new Map(); // symbol -> { price, dayChange, dayChangePercent, timestamp }
  }

  async init() {
    if (this.sqliteLedger && typeof this.sqliteLedger.ensureSeedDictionary === 'function') {
      await this.sqliteLedger.ensureSeedDictionary();
    }
    this.setupNetworkListeners();

    // Initial quote fetch on app startup
    await this.syncAllHoldings(false);

    // Steady 60-second polling cadence
    setInterval(() => {
      this.syncAllHoldings(false);
    }, 60000);
  }

  setupNetworkListeners() {
    window.addEventListener('online', () => {
      this.syncAllHoldings(false);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (Date.now() - this.lastCheckTimestamp >= 20000) {
          this.syncAllHoldings(false);
        }
      }
    });
  }

  /**
   * Resolves raw name or symbol into a standardized ticker
   */
  async resolveTicker(rawName, explicitSymbol = '') {
    const cleanExplicit = (explicitSymbol || '').trim().toUpperCase().replace(/\s+/g, '');
    const cleanName = (rawName || '').trim().toUpperCase().replace(/\s+/g, '');

    if (cleanExplicit) {
      const formatted = cleanExplicit.includes('.') ? cleanExplicit : `${cleanExplicit}.NS`;
      if (this.sqliteLedger) await this.sqliteLedger.saveTickerMapping(cleanName, formatted);
      return { exchangeSymbol: formatted, confidence: 'user_explicit' };
    }

    if (cleanName.includes('.')) {
      if (this.sqliteLedger) await this.sqliteLedger.saveTickerMapping(cleanName.split('.')[0], cleanName);
      return { exchangeSymbol: cleanName, confidence: 'exact_suffix' };
    }

    if (this.sqliteLedger) {
      const mapped = await this.sqliteLedger.getStoredTicker(cleanName);
      if (mapped) return { exchangeSymbol: mapped.replace(/\s+/g, ''), confidence: 'verified_db' };
    }

    return { exchangeSymbol: `${cleanName}.NS`, confidence: 'inferred' };
  }

  /**
   * Resilient Multi-Proxy Fetcher with 15-Minute Cache Validation
   */
  async fetchLiveQuote(symbol) {
    if (!symbol) return null;
    const cleanSym = symbol.trim().toUpperCase().replace(/\s+/g, '');

    // Return memory cache if updated within last 30 seconds
    const cached = this.quoteMemoryCache.get(cleanSym);
    if (cached && (Date.now() - cached.timestamp < 30000)) {
      return cached;
    }

    const targetUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(cleanSym)}?interval=1d&range=5d`;

    const proxies = [
      `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`,
      `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
      `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(targetUrl)}`
    ];

    for (const url of proxies) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6500); // 6.5s strict timeout

        const response = await fetch(url, { 
          cache: 'no-store',
          signal: controller.signal 
        });
        clearTimeout(timeoutId);

        if (response.ok) {
          const text = await response.text();
          const data = JSON.parse(text);
          const meta = data?.chart?.result?.[0]?.meta;

          if (meta && typeof meta.regularMarketPrice === 'number' && meta.regularMarketPrice > 0) {
            const currentPrice = Number(meta.regularMarketPrice);
            const prevClose = Number(meta.chartPreviousClose || meta.previousClose || currentPrice);
            const dayChange = currentPrice - prevClose;
            const dayChangePercent = prevClose > 0 ? (dayChange / prevClose) * 100 : 0;

            const quotePayload = {
              symbol: cleanSym,
              price: currentPrice,
              previousClose: prevClose,
              dayChange: Number(dayChange.toFixed(2)),
              dayChangePercent: Number(dayChangePercent.toFixed(2)),
              currency: meta.currency || 'INR',
              timestamp: Date.now(),
              valid: true
            };

            this.quoteMemoryCache.set(cleanSym, quotePayload);
            return quotePayload;
          }
        }
      } catch (err) {
        // Attempt next proxy gateway
      }
    }

    // If all fail, return stale cache if available, else null (Never synthetic math)
    return cached || null;
  }

  async syncAllHoldings(isEOD = false) {
    this.lastCheckTimestamp = Date.now();
    const stocks = this.stockStorage.getStocks();
    if (!stocks || stocks.length === 0) return;

    for (const stock of stocks) {
      let activeSymbol = stock.exchangeSymbol;

      if (!activeSymbol && this.sqliteLedger) {
        const mapped = await this.sqliteLedger.getStoredTicker(stock.name);
        if (mapped) activeSymbol = mapped;
      }

      if (!activeSymbol) {
        activeSymbol = stock.name.includes('.') ? stock.name : `${stock.name.replace(/\s+/g, '')}.NS`;
      }

      activeSymbol = activeSymbol.trim().toUpperCase().replace(/\s+/g, '');

      const quote = await this.fetchLiveQuote(activeSymbol);
      if (quote && quote.valid) {
        this.stockStorage.updateStockLTP(
          stock.id, 
          quote.price, 
          quote.dayChange, 
          quote.dayChangePercent, 
          true
        );
      }
    }

    if (isEOD && this.sqliteLedger) {
      await this.sqliteLedger.recordDailySnapshot('end');
    }

    if (typeof this.onPricesUpdated === 'function') {
      this.onPricesUpdated();
    }
  }
}