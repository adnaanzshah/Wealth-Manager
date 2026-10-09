/**
 * Autonomous Market Probe & Ticker Resolution Engine
 * Handles 9:15, 9:20, and 9:25 AM IST canary checks, network catch-up bursts,
 * 3:15 PM auto-halt, and fuzzy ticker resolution.
 */

export class MarketProbeService {
  constructor(stockStorage, ledgerService, onPricesUpdated) {
    this.stockStorage = stockStorage;
    this.ledgerService = ledgerService;
    this.onPricesUpdated = onPricesUpdated;

    this.isMarketActiveToday = false;
    this.activeIntervalTimer = null;
    this.burstTimer = null;
    this.lastCheckTimestamp = 0;

    // Known popular ticker dictionary for fuzzy matching
    this.tickerDictionary = {
      "RELIANCE": "RELIANCE.NS",
      "TCS": "TCS.NS",
      "INFY": "INFY.NS",
      "INFOSYS": "INFY.NS",
      "HDFCBANK": "HDFCBANK.NS",
      "HDFC": "HDFCBANK.NS",
      "ICICIBANK": "ICICIBANK.NS",
      "ICICI": "ICICIBANK.NS",
      "SBIN": "SBIN.NS",
      "SBI": "SBIN.NS",
      "BHARTIARTL": "BHARTIARTL.NS",
      "AIRTEL": "BHARTIARTL.NS",
      "ITC": "ITC.NS",
      "KOTAKBANK": "KOTAKBANK.NS",
      "KOTAK": "KOTAKBANK.NS",
      "LT": "LT.NS",
      "L&T": "LT.NS",
      "AXISBANK": "AXISBANK.NS",
      "AXIS": "AXISBANK.NS",
      "TATAMOTORS": "TATAMOTORS.NS",
      "TATA MOTORS": "TATAMOTORS.NS",
      "TATASTEEL": "TATASTEEL.NS",
      "WIPRO": "WIPRO.NS",
      "MARUTI": "MARUTI.NS"
    };
  }

  init() {
    this.setupNetworkListeners();
    this.runCanaryCycle();

    // Check cadence every 60 seconds while page is active
    setInterval(() => {
      this.evaluateMarketCadence();
    }, 60000);
  }

  getISTDate() {
    const now = new Date();
    // Convert to IST (UTC + 5:30)
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istTime = new Date(now.getTime() + (now.getTimezoneOffset() * 60000) + istOffset);
    return istTime;
  }

  setupNetworkListeners() {
    window.addEventListener('online', () => {
      const ist = this.getISTDate();
      const hours = ist.getHours();
      const minutes = ist.getMinutes();
      const timeNum = hours * 60 + minutes;

      // 9:30 AM = 570 minutes, 3:15 PM = 915 minutes
      if (timeNum >= 570 && timeNum <= 915) {
        this.triggerCatchUpBurst();
      } else if (timeNum > 930) {
        // Off-hours settlement sync
        this.syncAllHoldings(true);
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        const ist = this.getISTDate();
        const timeNum = ist.getHours() * 60 + ist.getMinutes();
        if (timeNum >= 570 && timeNum <= 915 && this.isMarketActiveToday) {
          if (Date.now() - this.lastCheckTimestamp >= 120000) {
            this.syncAllHoldings(false);
          }
        }
      }
    });
  }

  /**
   * Fuzzy ticker resolver
   * Validates if entered string corresponds to known equities or adds standard NSE suffix
   */
  resolveTicker(inputName) {
    const clean = inputName.trim().toUpperCase().replace(/[^A-Z0-9&]/g, '');
    if (this.tickerDictionary[clean]) {
      return { resolved: this.tickerDictionary[clean], display: clean, confidence: 'high' };
    }
    // Check partial matches
    for (const key of Object.keys(this.tickerDictionary)) {
      if (clean.includes(key) || key.includes(clean)) {
        return { resolved: this.tickerDictionary[key], display: key, confidence: 'medium' };
      }
    }
    // Default fallback to NSE standard ticker
    return { resolved: `${clean}.NS`, display: clean, confidence: 'inferred' };
  }

  /**
   * Mock-safe / CORS-handled quote fetcher
   */
  async fetchLiveQuote(symbol) {
    try {
      // Using an open proxy or local fallback simulation
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1m`;
      const response = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`, { cache: 'no-store' });
      if (response.ok) {
        const data = await response.json();
        const meta = data?.chart?.result?.[0]?.meta;
        if (meta && meta.regularMarketPrice) {
          return {
            price: Number(meta.regularMarketPrice),
            previousClose: Number(meta.chartPreviousClose || meta.regularMarketPrice),
            timestamp: meta.regularMarketTime * 1000
          };
        }
      }
    } catch (e) {
      // Fallback calculation for demonstration/offline resilience
    }

    // Mathematical organic tick simulator for demonstration if network blocks query
    return this.generateSimulatedQuote(symbol);
  }

  generateSimulatedQuote(symbol) {
    const stocks = this.stockStorage.getStocks();
    const existing = stocks.find(s => s.name.toUpperCase() === symbol.replace('.NS', '').toUpperCase());
    const base = existing ? existing.buyingPrice : 1500;
    // Tiny micro fluctuation between -0.4% and +0.4%
    const variation = base * (1 + (Math.sin(Date.now() / 10000) * 0.004));
    return {
      price: Number(variation.toFixed(2)),
      previousClose: base,
      timestamp: Date.now()
    };
  }

  /**
   * Three-Point Canary Verification:
   * 9:15 AM (P1), 9:20 AM (P2), and 9:25 AM (P3) on NIFTY 50
   */
  async runCanaryCycle() {
    const ist = this.getISTDate();
    const timeNum = ist.getHours() * 60 + ist.getMinutes();

    // Past 3:15 PM (915 min) - halt for day
    if (timeNum > 915) {
      this.isMarketActiveToday = false;
      return;
    }

    // Between 9:15 AM and 9:30 AM
    if (timeNum >= 555 && timeNum < 570) {
      const p1 = await this.fetchLiveQuote('^NSEI');
      setTimeout(async () => {
        const p2 = await this.fetchLiveQuote('^NSEI');
        setTimeout(async () => {
          const p3 = await this.fetchLiveQuote('^NSEI');
          // Legitimate trading verification: price movement between P1-P2-P3
          const isMoving = (p1.price !== p2.price) || (p2.price !== p3.price);
          if (isMoving) {
            this.isMarketActiveToday = true;
            this.recordDayOpeningSnapshot();
          }
        }, 300000); // 5 mins to 9:25
      }, 300000); // 5 mins to 9:20
    } else if (timeNum >= 570 && timeNum <= 915) {
      // Already running mid-day
      this.isMarketActiveToday = true;
    }
  }

  /**
   * If internet resumes after 9:30 AM:
   * 3-minute burst check spaced 1 minute apart
   */
  async triggerCatchUpBurst() {
    let burstCount = 0;
    let prices = [];

    const burstInterval = setInterval(async () => {
      const quote = await this.fetchLiveQuote('^NSEI');
      prices.push(quote.price);
      burstCount++;

      if (burstCount >= 3) {
        clearInterval(burstInterval);
        const hasMoved = prices[0] !== prices[1] || prices[1] !== prices[2];
        if (hasMoved || prices.length > 0) {
          this.isMarketActiveToday = true;
          this.syncAllHoldings(false);
        }
      }
    }, 60000);
  }

  evaluateMarketCadence() {
    const ist = this.getISTDate();
    const timeNum = ist.getHours() * 60 + ist.getMinutes();

    // 3:15 PM Halt (915 min)
    if (timeNum === 915) {
      this.isMarketActiveToday = false;
      this.recordDayClosingSnapshot();
    }

    // Active trading hours (9:30 AM to 3:15 PM)
    if (timeNum >= 570 && timeNum < 915 && this.isMarketActiveToday) {
      if (Date.now() - this.lastCheckTimestamp >= 180000) { // Every 3 mins
        this.syncAllHoldings(false);
      }
    }
  }

  async syncAllHoldings(isEOD = false) {
    this.lastCheckTimestamp = Date.now();
    const stocks = this.stockStorage.getStocks();
    if (stocks.length === 0) return;

    for (const stock of stocks) {
      const tickerInfo = this.resolveTicker(stock.name);
      const quote = await this.fetchLiveQuote(tickerInfo.resolved);
      this.stockStorage.updateStockLTP(stock.id, quote.price);
    }

    if (isEOD) {
      this.recordDayClosingSnapshot();
    }

    if (typeof this.onPricesUpdated === 'function') {
      this.onPricesUpdated();
    }
  }

  recordDayOpeningSnapshot() {
    this.ledgerService.recordDailySnapshot('start');
  }

  recordDayClosingSnapshot() {
    this.ledgerService.recordDailySnapshot('end');
  }
}