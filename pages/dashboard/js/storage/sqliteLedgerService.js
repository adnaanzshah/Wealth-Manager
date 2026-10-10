/**
 * Relational Structured Ledger (Lean & Minimized)
 */
export class SQLiteLedgerService {
  constructor(bankStorage, stockStorage) {
    this.bankStorage = bankStorage;
    this.stockStorage = stockStorage;
    this.dbName = 'WealthManagerRelationalDB';
    this.dbVersion = 2;
    this.db = null;
  }

  async openDB() {
    if (this.db) return this.db;
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, this.dbVersion);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('daily_snapshots')) {
          db.createObjectStore('daily_snapshots', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('ticker_mappings')) {
          db.createObjectStore('ticker_mappings', { keyPath: 'inputAlias' });
        }
      };
      req.onsuccess = (e) => { this.db = e.target.result; resolve(this.db); };
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async recordDailySnapshot(type = 'end') {
    const db = await this.openDB();
    const now = new Date();
    const dateKey = now.toISOString().split('T')[0];

    const banks = this.bankStorage.getBanks();
    const stocks = this.stockStorage.getStocks();

    let totalBank = banks.reduce((acc, b) => acc + (Number(b.balance) || 0), 0);
    let totalStock = stocks.reduce((acc, s) => acc + ((s.ltp || s.buyingPrice || 0) * (s.quantity || 0)), 0);

    const snapshot = {
      id: `snap_${dateKey}_${type}`,
      date: dateKey,
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      type: type,
      timestamp: now.getTime(),
      totalWealth: totalBank + totalStock,
      bankTotal: totalBank,
      stockTotal: totalStock
    };

    await new Promise((resolve, reject) => {
      const tx = db.transaction('daily_snapshots', 'readwrite');
      const req = tx.objectStore('daily_snapshots').put(snapshot);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async getAllSnapshots() {
    const db = await this.openDB();
    return new Promise((resolve) => {
      const tx = db.transaction('daily_snapshots', 'readonly');
      const req = tx.objectStore('daily_snapshots').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  }

  async resetSnapshotsForPeriod(period) {
    const db = await this.openDB();
    const allRecords = await this.getAllSnapshots();
    const now = new Date();
    const currYear = now.getFullYear();
    const currMonth = now.getMonth() + 1;
    const prevMonth = currMonth === 1 ? 12 : currMonth - 1;
    const prevMonthYear = currMonth === 1 ? currYear - 1 : currYear;

    const idsToDelete = [];
    allRecords.forEach(rec => {
      if (period === 'all') idsToDelete.push(rec.id);
      else if (period === 'current_month' && rec.year === currYear && rec.month === currMonth) idsToDelete.push(rec.id);
      else if (period === 'previous_month' && rec.year === prevMonthYear && rec.month === prevMonth) idsToDelete.push(rec.id);
      else if (period === 'current_year' && rec.year === currYear) idsToDelete.push(rec.id);
    });

    if (idsToDelete.length > 0) {
      await new Promise((resolve) => {
        const tx = db.transaction('daily_snapshots', 'readwrite');
        const store = tx.objectStore('daily_snapshots');
        idsToDelete.forEach(id => store.delete(id));
        tx.oncomplete = () => resolve();
      });
    }
    return idsToDelete.length;
  }

  async getStoredTicker(inputAlias) {
    const db = await this.openDB();
    const key = (inputAlias || '').trim().toUpperCase();
    return new Promise((resolve) => {
      const tx = db.transaction('ticker_mappings', 'readonly');
      const req = tx.objectStore('ticker_mappings').get(key);
      req.onsuccess = () => resolve(req.result ? req.result.exchangeSymbol : null);
      req.onerror = () => resolve(null);
    });
  }

  async saveTickerMapping(inputAlias, exchangeSymbol) {
    const db = await this.openDB();
    const cleanAlias = (inputAlias || '').trim().toUpperCase();
    const cleanSymbol = (exchangeSymbol || '').trim().toUpperCase().replace(/\s+/g, '');

    return new Promise((resolve, reject) => {
      const tx = db.transaction('ticker_mappings', 'readwrite');
      const req = tx.objectStore('ticker_mappings').put({ inputAlias: cleanAlias, exchangeSymbol: cleanSymbol, updatedAt: Date.now() });
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }

  async getAllTickerMappings() {
    const db = await this.openDB();
    return new Promise((resolve) => {
      const tx = db.transaction('ticker_mappings', 'readonly');
      const req = tx.objectStore('ticker_mappings').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  }

  async ensureSeedDictionary() {
    const db = await this.openDB();
    const existing = await this.getAllTickerMappings();
    if (existing.length > 0) return;

    const defaults = {
      "SJVN": "SJVN.NS", "IOCL": "IOC.NS", "IOC": "IOC.NS", "ASHOKA BUILDCON": "ASHOKA.NS", "ASHOKA": "ASHOKA.NS",
      "RELIANCE": "RELIANCE.NS", "TCS": "TCS.NS", "INFY": "INFY.NS", "HDFCBANK": "HDFCBANK.NS", "ICICIBANK": "ICICIBANK.NS",
      "SBIN": "SBIN.NS", "BHARTIARTL": "BHARTIARTL.NS", "ITC": "ITC.NS", "KOTAKBANK": "KOTAKBANK.NS", "LT": "LT.NS",
      "AXISBANK": "AXISBANK.NS", "TATAMOTORS": "TATAMOTORS.NS", "TATASTEEL": "TATASTEEL.NS", "WIPRO": "WIPRO.NS", "MARUTI": "MARUTI.NS"
    };

    const tx = db.transaction('ticker_mappings', 'readwrite');
    const store = tx.objectStore('ticker_mappings');
    Object.keys(defaults).forEach(k => store.put({ inputAlias: k, exchangeSymbol: defaults[k], updatedAt: Date.now() }));
  }
}