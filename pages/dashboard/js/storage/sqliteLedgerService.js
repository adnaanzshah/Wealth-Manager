/**
 * Relational Structured Ledger & Snapshot Storage - v1.5
 * Architecture: IndexedDB with Strict Timeline Pruning & Ticker Mappings.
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
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        if (!db.objectStoreNames.contains('daily_snapshots')) {
          const snapStore = db.createObjectStore('daily_snapshots', { keyPath: 'id' });
          snapStore.createIndex('date', 'date', { unique: false });
          snapStore.createIndex('timestamp', 'timestamp', { unique: false });
          snapStore.createIndex('year_month', ['year', 'month'], { unique: false });
        }

        if (!db.objectStoreNames.contains('ticker_mappings')) {
          const tickerStore = db.createObjectStore('ticker_mappings', { keyPath: 'inputAlias' });
          tickerStore.createIndex('exchangeSymbol', 'exchangeSymbol', { unique: false });
        }
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        resolve(this.db);
      };

      request.onerror = (event) => {
        console.error('[SQLiteLedgerService] Failed opening IndexedDB:', event.target.error);
        reject(event.target.error);
      };
    });
  }

  async recordDailySnapshot(type = 'end') {
    const db = await this.openDB();
    const now = new Date();
    const dateKey = now.toISOString().split('T')[0];

    const banks = this.bankStorage.getBanks();
    const stocks = this.stockStorage.getStocks();

    let totalBank = 0;
    banks.forEach(b => {
      if (b.balance !== null && !isNaN(b.balance)) totalBank += Number(b.balance);
    });

    let totalStock = 0;
    const stockEntries = stocks.map(s => {
      const activePrice = s.ltp || s.buyingPrice || 0;
      const holdingVal = Number(activePrice) * Number(s.quantity || 0);
      totalStock += holdingVal;
      return {
        id: s.id,
        name: s.name,
        exchangeSymbol: s.exchangeSymbol || `${s.name.replace(/\s+/g, '')}.NS`,
        buyingPrice: s.buyingPrice,
        ltp: activePrice,
        quantity: s.quantity,
        totalValue: holdingVal
      };
    });

    const netWorth = totalBank + totalStock;

    const snapshot = {
      id: `snap_${dateKey}_${type}`,
      date: dateKey,
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      type: type,
      timestamp: now.getTime(),
      totalWealth: netWorth,
      bankTotal: totalBank,
      stockTotal: totalStock,
      banks: banks.map(b => ({ id: b.id, name: b.name, balance: b.balance })),
      stocks: stockEntries
    };

    await new Promise((resolve, reject) => {
      const tx = db.transaction('daily_snapshots', 'readwrite');
      const store = tx.objectStore('daily_snapshots');
      const req = store.put(snapshot);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });

    await this.enforcePruningPolicy();
  }

  async enforcePruningPolicy() {
    const db = await this.openDB();
    const allRecords = await this.getAllSnapshots();
    if (allRecords.length === 0) return;

    const now = new Date();
    const currentTimestamp = now.getTime();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const thirtyDaysAgoMs = currentTimestamp - (30 * 24 * 60 * 60 * 1000);

    const keysToKeep = new Set();
    const keysToDelete = [];

    const grouped = {};
    allRecords.forEach(rec => {
      if (!grouped[rec.year]) grouped[rec.year] = {};
      if (!grouped[rec.year][rec.month]) grouped[rec.year][rec.month] = [];
      grouped[rec.year][rec.month].push(rec);
    });

    allRecords.forEach(rec => {
      if (rec.timestamp >= thirtyDaysAgoMs) {
        keysToKeep.add(rec.id);
      }
    });

    Object.keys(grouped).forEach(yearStr => {
      const year = Number(yearStr);
      if (year < currentYear) {
        const yearRecords = [];
        Object.keys(grouped[year]).forEach(mStr => {
          yearRecords.push(...grouped[year][mStr]);
        });
        yearRecords.sort((a, b) => a.timestamp - b.timestamp);

        if (yearRecords.length > 0) {
          keysToKeep.add(yearRecords[0].id);
          keysToKeep.add(yearRecords[yearRecords.length - 1].id);
        }
      } else {
        Object.keys(grouped[year]).forEach(monthStr => {
          const month = Number(monthStr);
          const monthRecords = grouped[year][month];
          monthRecords.sort((a, b) => a.timestamp - b.timestamp);

          if (month < currentMonth) {
            if (monthRecords.length > 0) {
              keysToKeep.add(monthRecords[0].id);
              keysToKeep.add(monthRecords[monthRecords.length - 1].id);
            }
          }
        });
      }
    });

    allRecords.forEach(rec => {
      if (!keysToKeep.has(rec.id)) {
        keysToDelete.push(rec.id);
      }
    });

    if (keysToDelete.length > 0) {
      await new Promise((resolve) => {
        const tx = db.transaction('daily_snapshots', 'readwrite');
        const store = tx.objectStore('daily_snapshots');
        keysToDelete.forEach(id => store.delete(id));
        tx.oncomplete = () => resolve();
      });
    }
  }

  async getAllSnapshots() {
    const db = await this.openDB();
    return new Promise((resolve) => {
      const tx = db.transaction('daily_snapshots', 'readonly');
      const store = tx.objectStore('daily_snapshots');
      const req = store.getAll();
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
      if (period === 'all') {
        idsToDelete.push(rec.id);
      } else if (period === 'current_month') {
        if (rec.year === currYear && rec.month === currMonth) {
          idsToDelete.push(rec.id);
        }
      } else if (period === 'previous_month') {
        if (rec.year === prevMonthYear && rec.month === prevMonth) {
          idsToDelete.push(rec.id);
        }
      } else if (period === 'current_year') {
        if (rec.year === currYear) {
          idsToDelete.push(rec.id);
        }
      }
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
      const store = tx.objectStore('ticker_mappings');
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ? req.result.exchangeSymbol : null);
      req.onerror = () => resolve(null);
    });
  }

  async saveTickerMapping(inputAlias, exchangeSymbol) {
    const db = await this.openDB();
    const cleanAlias = (inputAlias || '').trim().toUpperCase();
    const cleanSymbol = (exchangeSymbol || '').trim().toUpperCase().replace(/\s+/g, '');

    const all = await this.getAllTickerMappings();
    const toDelete = all.filter(m => m.inputAlias === cleanAlias && m.exchangeSymbol !== cleanSymbol);

    return new Promise((resolve, reject) => {
      const tx = db.transaction('ticker_mappings', 'readwrite');
      const store = tx.objectStore('ticker_mappings');
      
      toDelete.forEach(d => store.delete(d.inputAlias));
      
      const req = store.put({
        inputAlias: cleanAlias,
        exchangeSymbol: cleanSymbol,
        updatedAt: Date.now()
      });

      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }

  async getAllTickerMappings() {
    const db = await this.openDB();
    return new Promise((resolve) => {
      const tx = db.transaction('ticker_mappings', 'readonly');
      const store = tx.objectStore('ticker_mappings');
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  }

  async ensureSeedDictionary() {
    const db = await this.openDB();
    const existing = await this.getAllTickerMappings();
    if (existing.length > 0) return;

    const defaults = {
      "SJVN": "SJVN.NS",
      "IOCL": "IOC.NS",
      "IOC": "IOC.NS",
      "INDIAN OIL": "IOC.NS",
      "ASHOKA BUILDCON": "ASHOKA.NS",
      "ASHOKA": "ASHOKA.NS",
      "RELIANCE": "RELIANCE.NS",
      "TCS": "TCS.NS",
      "INFY": "INFY.NS",
      "HDFCBANK": "HDFCBANK.NS",
      "ICICIBANK": "ICICIBANK.NS",
      "SBIN": "SBIN.NS",
      "BHARTIARTL": "BHARTIARTL.NS",
      "ITC": "ITC.NS",
      "KOTAKBANK": "KOTAKBANK.NS",
      "LT": "LT.NS",
      "AXISBANK": "AXISBANK.NS",
      "TATAMOTORS": "TATAMOTORS.NS",
      "TATASTEEL": "TATASTEEL.NS",
      "WIPRO": "WIPRO.NS",
      "MARUTI": "MARUTI.NS"
    };

    const tx = db.transaction('ticker_mappings', 'readwrite');
    const store = tx.objectStore('ticker_mappings');
    Object.keys(defaults).forEach(k => {
      store.put({ inputAlias: k, exchangeSymbol: defaults[k], updatedAt: Date.now() });
    });
  }
}