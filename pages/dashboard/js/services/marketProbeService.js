/**
 * Market Probe & Live Stock Fetcher Service (Lean & Streamlined)
 */
export class MarketProbeService {
  constructor(stockStorage, sqliteLedger, onPricesUpdated) {
    this.stockStorage = stockStorage;
    this.sqliteLedger = sqliteLedger;
    this.onPricesUpdated = onPricesUpdated;
    this.lastCheckTimestamp = 0;
    this.cache = new Map();
  }

  async init() {
    if (this.sqliteLedger?.ensureSeedDictionary) {
      await this.sqliteLedger.ensureSeedDictionary();
    }
    await this.syncAllHoldings(false);
    setInterval(() => this.syncAllHoldings(false), 60000);
  }

  async resolveTicker(rawName, explicitSymbol = '') {
    const cleanExplicit = (explicitSymbol || '').trim().toUpperCase().replace(/\s+/g, '');
    const cleanName = (rawName || '').trim().toUpperCase().replace(/\s+/g, '');

    if (cleanExplicit) {
      const formatted = cleanExplicit.includes('.') ? cleanExplicit : `${cleanExplicit}.NS`;
      if (this.sqliteLedger) await this.sqliteLedger.saveTickerMapping(cleanName, formatted);
      return { exchangeSymbol: formatted };
    }

    if (cleanName.includes('.')) {
      if (this.sqliteLedger) await this.sqliteLedger.saveTickerMapping(cleanName.split('.')[0], cleanName);
      return { exchangeSymbol: cleanName };
    }

    if (this.sqliteLedger) {
      const mapped = await this.sqliteLedger.getStoredTicker(cleanName);
      if (mapped) return { exchangeSymbol: mapped.replace(/\s+/g, '') };
    }

    return { exchangeSymbol: `${cleanName.replace(/\s+/g, '')}.NS` };
  }

  async fetchLiveQuote(symbol) {
    if (!symbol) return null;
    const cleanSym = symbol.trim().toUpperCase().replace(/\s+/g, '');
    const cached = this.cache.get(cleanSym);
    if (cached && (Date.now() - cached.timestamp < 30000)) return cached;

    const targetUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(cleanSym)}?interval=1d&range=5d`;
    const proxies = [
      `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`,
      `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
      `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(targetUrl)}`
    ];

    for (const url of proxies) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);
        const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          const meta = data?.chart?.result?.[0]?.meta;
          if (meta && typeof meta.regularMarketPrice === 'number' && meta.regularMarketPrice > 0) {
            const currentPrice = Number(meta.regularMarketPrice);
            const prevClose = Number(meta.chartPreviousClose || meta.previousClose || currentPrice);
            const dayChange = currentPrice - prevClose;
            const dayChangePercent = prevClose > 0 ? (dayChange / prevClose) * 100 : 0;

            const payload = {
              symbol: cleanSym,
              price: currentPrice,
              previousClose: prevClose,
              dayChange: Number(dayChange.toFixed(2)),
              dayChangePercent: Number(dayChangePercent.toFixed(2)),
              timestamp: Date.now(),
              valid: true
            };
            this.cache.set(cleanSym, payload);
            return payload;
          }
        }
      } catch (err) {
        // try next proxy
      }
    }
    return cached || null;
  }

  async syncAllHoldings() {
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
        this.stockStorage.updateStockLTP(stock.id, quote.price, quote.dayChange, quote.dayChangePercent, true);
      }
    }

    if (typeof this.onPricesUpdated === 'function') {
      this.onPricesUpdated();
    }
  }
}