/**
 * Direct Live Stock Fetcher Service
 * Calls real Yahoo/NSE endpoints across multiple public CORS gateways.
 * Always attempts to fetch the latest closing/live price regardless of market status.
 * Never generates synthetic or simulated math quotes.
 */

export class MarketProbeService {
  constructor(stockStorage, sqliteLedger, onPricesUpdated) {
    this.stockStorage = stockStorage;
    this.sqliteLedger = sqliteLedger;
    this.onPricesUpdated = onPricesUpdated;
    this.lastCheckTimestamp = 0;
  }

  async init() {
    if (this.sqliteLedger && typeof this.sqliteLedger.ensureSeedDictionary === 'function') {
      await this.sqliteLedger.ensureSeedDictionary();
    }
    this.setupNetworkListeners();

    // Force fetch latest price on initialization, even outside trading hours
    await this.syncAllHoldings(false);

    // Continuous 60-second polling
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

  async resolveTicker(rawName, explicitSymbol = '') {
    const cleanName = rawName.trim().toUpperCase();
    const cleanExplicit = explicitSymbol.trim().toUpperCase();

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
      if (mapped) return { exchangeSymbol: mapped, confidence: 'verified_db' };
    }

    return { exchangeSymbol: `${cleanName}.NS`, confidence: 'inferred' };
  }

  /**
   * Fetches real market price through CORS-proxy mirrors.
   * Resolves actual closing price even if exchange is closed.
   */
  async fetchLiveQuote(symbol) {
    const cleanSym = symbol.trim().toUpperCase();
    const targetUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(cleanSym)}?interval=1d&range=5d`;

    const proxies = [
      `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`,
      `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
      `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(targetUrl)}`
    ];

    for (const url of proxies) {
      try {
        const response = await fetch(url, { cache: 'no-store' });
        if (response.ok) {
          const text = await response.text();
          const data = JSON.parse(text);
          const meta = data?.chart?.result?.[0]?.meta;

          if (meta && typeof meta.regularMarketPrice === 'number' && meta.regularMarketPrice > 0) {
            const currentPrice = Number(meta.regularMarketPrice);
            const prevClose = Number(meta.chartPreviousClose || meta.previousClose || currentPrice);
            const dayChange = currentPrice - prevClose;
            const dayChangePercent = prevClose > 0 ? (dayChange / prevClose) * 100 : 0;

            return {
              symbol: cleanSym,
              price: currentPrice,
              previousClose: prevClose,
              dayChange: Number(dayChange.toFixed(2)),
              dayChangePercent: Number(dayChangePercent.toFixed(2)),
              currency: meta.currency || 'INR',
              instrumentType: meta.instrumentType || 'EQUITY',
              timestamp: (meta.regularMarketTime || Date.now() / 1000) * 1000,
              valid: true
            };
          }
        }
      } catch (err) {
        // Try next proxy candidate
      }
    }

    return null;
  }

  async syncAllHoldings(isEOD = false) {
    this.lastCheckTimestamp = Date.now();
    const stocks = this.stockStorage.getStocks();
    if (!stocks || stocks.length === 0) return;

    for (const stock of stocks) {
      const targetSymbol = stock.exchangeSymbol || `${stock.name}.NS`;
      const quote = await this.fetchLiveQuote(targetSymbol);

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