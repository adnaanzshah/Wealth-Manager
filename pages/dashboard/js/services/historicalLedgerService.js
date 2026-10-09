/**
 * Historical Ledger & Snapshot Management Service
 * Enforces structured multi-tier timeline compression:
 * - Current Month: All days (1st to 31st).
 * - Current Year's Previous Months: Exactly First & Last date of each month.
 * - Previous Years: Exactly 1st January & 31st December of each year.
 */

export class HistoricalLedgerService {
  constructor(bankStorage, stockStorage) {
    this.bankStorage = bankStorage;
    this.stockStorage = stockStorage;
    this.storageKey = 'wealth_historical_ledger_v2';
  }

  getLedger() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? JSON.parse(raw) : { snapshots: [] };
    } catch (e) {
      console.error('[HistoricalLedgerService] Failed reading ledger:', e);
      return { snapshots: [] };
    }
  }

  saveLedger(data) {
    localStorage.setItem(this.storageKey, JSON.stringify(data));
  }

  /**
   * Captures an immutable snapshot of Total Wealth, every Bank, and every Stock
   * @param {'start' | 'end'} type - Start of day (9:30 AM) or End of day (3:15 PM)
   */
  recordDailySnapshot(type = 'end') {
    const ledger = this.getLedger();
    const now = new Date();
    const dateKey = now.toISOString().split('T')[0]; // YYYY-MM-DD

    const banks = this.bankStorage.getBanks();
    const stocks = this.stockStorage.getStocks();

    let totalBank = 0;
    banks.forEach(b => {
      if (b.balance !== null && !isNaN(b.balance)) totalBank += Number(b.balance);
    });

    let totalStock = 0;
    const stockEntries = stocks.map(s => {
      const ltp = s.ltp || s.buyingPrice;
      const holdingVal = Number(ltp) * Number(s.quantity);
      totalStock += holdingVal;
      return {
        id: s.id,
        name: s.name,
        buyingPrice: s.buyingPrice,
        ltp: ltp,
        quantity: s.quantity,
        totalValue: holdingVal
      };
    });

    const netWorth = totalBank + totalStock;

    const snapshot = {
      id: `snap_${Date.now()}`,
      date: dateKey,
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      type: type,
      timestamp: Date.now(),
      totalWealth: netWorth,
      bankTotal: totalBank,
      stockTotal: totalStock,
      banks: banks.map(b => ({ id: b.id, name: b.name, balance: b.balance })),
      stocks: stockEntries
    };

    // Replace if same date and type exists, else append
    const existingIndex = ledger.snapshots.findIndex(s => s.date === dateKey && s.type === type);
    if (existingIndex >= 0) {
      ledger.snapshots[existingIndex] = snapshot;
    } else {
      ledger.snapshots.push(snapshot);
    }

    this.pruneLedger(ledger);
    this.saveLedger(ledger);
  }

  /**
   * Pruning Engine enforcing user specifications:
   * 1. Current Month -> Keeps all daily records.
   * 2. Completed Months of Current Year -> Keeps First & Last day only.
   * 3. Previous Years -> Keeps 1st Jan & 31st Dec only.
   */
  pruneLedger(ledger) {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    const keptSnapshots = [];
    const grouped = {};

    ledger.snapshots.forEach(s => {
      if (!grouped[s.year]) grouped[s.year] = {};
      if (!grouped[s.year][s.month]) grouped[s.year][s.month] = [];
      grouped[s.year][s.month].push(s);
    });

    Object.keys(grouped).forEach(yStr => {
      const year = Number(yStr);

      if (year < currentYear) {
        // PREVIOUS YEARS: Keep only First (around Jan 1) and Last (around Dec 31)
        const yearSnaps = [];
        Object.keys(grouped[year]).forEach(m => {
          yearSnaps.push(...grouped[year][m]);
        });
        yearSnaps.sort((a, b) => a.timestamp - b.timestamp);

        if (yearSnaps.length > 0) {
          keptSnapshots.push(yearSnaps[0]); // First entry of year
          if (yearSnaps.length > 1) {
            keptSnapshots.push(yearSnaps[yearSnaps.length - 1]); // Last entry of year
          }
        }
      } else {
        // CURRENT YEAR
        Object.keys(grouped[year]).forEach(mStr => {
          const month = Number(mStr);
          const monthSnaps = grouped[year][month];
          monthSnaps.sort((a, b) => a.timestamp - b.timestamp);

          if (month === currentMonth) {
            // CURRENT MONTH: Keep all records for working month
            keptSnapshots.push(...monthSnaps);
          } else {
            // PREVIOUS MONTHS OF THIS YEAR: Exactly First and Last day
            if (monthSnaps.length > 0) {
              keptSnapshots.push(monthSnaps[0]);
              if (monthSnaps.length > 1) {
                keptSnapshots.push(monthSnaps[monthSnaps.length - 1]);
              }
            }
          }
        });
      }
    });

    ledger.snapshots = keptSnapshots.sort((a, b) => a.timestamp - b.timestamp);
  }

  /**
   * Generates sample simulated historical timeline data if user is on day one
   */
  ensureSeedData() {
    const ledger = this.getLedger();
    if (ledger.snapshots.length > 0) return;

    const now = new Date();
    const snapshots = [];
    const baseWealth = 250000;

    // 1. Seed previous year (1st Jan vs 31st Dec)
    snapshots.push({
      id: 'seed_prev_start',
      date: `${now.getFullYear() - 1}-01-01`,
      year: now.getFullYear() - 1,
      month: 1,
      day: 1,
      type: 'end',
      timestamp: new Date(now.getFullYear() - 1, 0, 1).getTime(),
      totalWealth: baseWealth * 0.78,
      bankTotal: baseWealth * 0.4,
      stockTotal: baseWealth * 0.38
    });

    snapshots.push({
      id: 'seed_prev_end',
      date: `${now.getFullYear() - 1}-12-31`,
      year: now.getFullYear() - 1,
      month: 12,
      day: 31,
      type: 'end',
      timestamp: new Date(now.getFullYear() - 1, 11, 31).getTime(),
      totalWealth: baseWealth * 0.88,
      bankTotal: baseWealth * 0.42,
      stockTotal: baseWealth * 0.46
    });

    // 2. Seed past months of this year (First vs Last day)
    for (let m = 0; m < now.getMonth(); m++) {
      const monthStart = new Date(now.getFullYear(), m, 1);
      const monthEnd = new Date(now.getFullYear(), m + 1, 0);

      snapshots.push({
        id: `seed_${m}_start`,
        date: monthStart.toISOString().split('T')[0],
        year: now.getFullYear(),
        month: m + 1,
        day: 1,
        type: 'end',
        timestamp: monthStart.getTime(),
        totalWealth: baseWealth * (0.89 + (m * 0.02)),
        bankTotal: baseWealth * 0.44,
        stockTotal: baseWealth * (0.45 + (m * 0.02))
      });

      snapshots.push({
        id: `seed_${m}_end`,
        date: monthEnd.toISOString().split('T')[0],
        year: now.getFullYear(),
        month: m + 1,
        day: monthEnd.getDate(),
        type: 'end',
        timestamp: monthEnd.getTime(),
        totalWealth: baseWealth * (0.91 + (m * 0.022)),
        bankTotal: baseWealth * 0.43,
        stockTotal: baseWealth * (0.48 + (m * 0.022))
      });
    }

    // 3. Seed current month daily entries up to today
    for (let d = 1; d <= now.getDate(); d++) {
      const dayDate = new Date(now.getFullYear(), now.getMonth(), d);
      snapshots.push({
        id: `seed_curr_${d}`,
        date: dayDate.toISOString().split('T')[0],
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        day: d,
        type: 'end',
        timestamp: dayDate.getTime(),
        totalWealth: baseWealth * (0.98 + (d * 0.003)),
        bankTotal: baseWealth * 0.45,
        stockTotal: baseWealth * (0.53 + (d * 0.003))
      });
    }

    ledger.snapshots = snapshots;
    this.saveLedger(ledger);
  }
}