/**
 * Wealth Net Worth, Cost Basis & Cash Flow Calculation Engine - v1.6
 * Architecture: Object-Oriented Programming (OOP)
 * Features:
 * 1. Single interactive corner button toggling between 4 horizons (Today -> Month -> Year -> All-Time -> repeat).
 * 2. Cost basis calculation: Bank balances + Cash wallet balance + Stock acquisition price.
 * 3. Growth/loss evaluation across selected horizon with fallback to investment cost basis.
 */

export class WealthManager {
  constructor(bankStorage, stockStorage, sqliteLedger, walletStorage = null) {
    this.bankStorage = bankStorage;
    this.stockStorage = stockStorage;
    this.sqliteLedger = sqliteLedger;
    this.walletStorage = walletStorage;

    this.storageKeyVisibility = 'total_wealth_visibility_state';
    this.storageKeyTimeframe = 'wealth_horizon_timeframe';

    const savedVis = localStorage.getItem(this.storageKeyVisibility);
    this.isRevealed = savedVis !== null ? JSON.parse(savedVis) : false;

    // Time horizon toggle cycle: 'today' -> 'month' -> 'year' -> 'all'
    this.horizons = ['today', 'month', 'year', 'all'];
    this.activeTimeframe = localStorage.getItem(this.storageKeyTimeframe) || 'all';
  }

  getIsRevealed() {
    return this.isRevealed;
  }

  toggleVisibility() {
    this.isRevealed = !this.isRevealed;
    localStorage.setItem(this.storageKeyVisibility, JSON.stringify(this.isRevealed));
    return this.isRevealed;
  }

  getTimeframe() {
    return this.activeTimeframe;
  }

  /**
   * Cycles to the next horizon in sequence
   */
  cycleNextTimeframe() {
    const currentIndex = this.horizons.indexOf(this.activeTimeframe);
    const nextIndex = (currentIndex + 1) % this.horizons.length;
    this.activeTimeframe = this.horizons[nextIndex];
    localStorage.setItem(this.storageKeyTimeframe, this.activeTimeframe);
    return this.activeTimeframe;
  }

  getHorizonDisplayName() {
    switch (this.activeTimeframe) {
      case 'today': return 'Today';
      case 'month': return 'This Month';
      case 'year':  return 'This Year';
      case 'all':
      default:      return 'All-Time';
    }
  }

  /**
   * Current Net Worth: Bank Deposits + Physical Wallet Cash + Stock Market Valuation (LTP)
   */
  calculateCurrentNetWorth() {
    const banks = this.bankStorage.getBanks();
    const stocks = this.stockStorage.getStocks();
    const walletBalance = this.walletStorage ? this.walletStorage.getBalance() : 0;

    let total = walletBalance;
    let hasEntries = walletBalance > 0;

    banks.forEach(b => {
      if (b.balance !== null && !isNaN(b.balance)) {
        total += Number(b.balance);
        hasEntries = true;
      }
    });

    stocks.forEach(s => {
      const activePrice = s.ltp !== null && typeof s.ltp === 'number' ? s.ltp : s.buyingPrice;
      if (activePrice && s.quantity) {
        total += Number(activePrice) * Number(s.quantity);
        hasEntries = true;
      }
    });

    return hasEntries ? total : null;
  }

  /**
   * Invested Capital (Cost Basis):
   * Bank Deposits + Wallet Cash + Actual purchase capital spent on stocks
   */
  calculateInvestedCapital() {
    const banks = this.bankStorage.getBanks();
    const stocks = this.stockStorage.getStocks();
    const walletBalance = this.walletStorage ? this.walletStorage.getBalance() : 0;

    let total = walletBalance;
    let hasEntries = walletBalance > 0;

    banks.forEach(b => {
      if (b.balance !== null && !isNaN(b.balance)) {
        total += Number(b.balance);
        hasEntries = true;
      }
    });

    stocks.forEach(s => {
      if (s.buyingPrice && s.quantity) {
        total += Number(s.buyingPrice) * Number(s.quantity);
        hasEntries = true;
      }
    });

    return hasEntries ? total : null;
  }

  async getBaselineNetWorth(horizon) {
    if (!this.sqliteLedger || typeof this.sqliteLedger.getAllSnapshots !== 'function') {
      return null;
    }

    try {
      const snapshots = await this.sqliteLedger.getAllSnapshots();
      if (!snapshots || snapshots.length === 0) return null;

      const now = new Date();
      const currYear = now.getFullYear();
      const currMonth = now.getMonth() + 1;
      const todayStr = now.toISOString().split('T')[0];

      if (horizon === 'today') {
        const todayStart = snapshots.find(s => s.date === todayStr && s.type === 'start');
        if (todayStart) return todayStart.totalWealth;

        const priorSnaps = snapshots.filter(s => s.date < todayStr).sort((a, b) => b.timestamp - a.timestamp);
        return priorSnaps.length > 0 ? priorSnaps[0].totalWealth : null;
      }

      if (horizon === 'month') {
        const monthSnaps = snapshots.filter(s => s.year === currYear && s.month === currMonth).sort((a, b) => a.timestamp - b.timestamp);
        return monthSnaps.length > 0 ? monthSnaps[0].totalWealth : null;
      }

      if (horizon === 'year') {
        const yearSnaps = snapshots.filter(s => s.year === currYear).sort((a, b) => a.timestamp - b.timestamp);
        return yearSnaps.length > 0 ? yearSnaps[0].totalWealth : null;
      }
    } catch (e) {
      console.error('[WealthManager] Error getting baseline:', e);
    }

    return null;
  }

  async getFormattedDisplay() {
    const isMasked = !this.isRevealed;
    const currentNetWorth = this.calculateCurrentNetWorth();
    const investedCapital = this.calculateInvestedCapital();

    if (currentNetWorth === null) {
      return {
        netWorthText: '••••••••',
        investedCapitalText: '••••••••',
        growthText: 'No Active Holdings',
        growthStatus: 'neutral',
        horizonName: this.getHorizonDisplayName(),
        isMasked: true
      };
    }

    if (isMasked) {
      return {
        netWorthText: '••••••••',
        investedCapitalText: '••••••••',
        growthText: '••••••••',
        growthStatus: 'neutral',
        horizonName: this.getHorizonDisplayName(),
        isMasked: true
      };
    }

    let baseline = null;
    let horizonLabel = this.getHorizonDisplayName();

    if (this.activeTimeframe === 'all') {
      baseline = investedCapital;
    } else {
      baseline = await this.getBaselineNetWorth(this.activeTimeframe);
      if (baseline === null || baseline === 0) {
        baseline = investedCapital;
        horizonLabel += ' (Est)';
      }
    }

    const diff = currentNetWorth - (baseline || currentNetWorth);
    const diffPercent = (baseline && baseline > 0) ? (diff / baseline) * 100 : 0;
    const isPositive = diff >= 0;
    const sign = isPositive ? '+' : '-';

    const growthFormatted = `${sign}₹${Math.abs(diff).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${sign}${Math.abs(diffPercent).toFixed(2)}%)`;

    return {
      netWorthText: `₹${Number(currentNetWorth).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      investedCapitalText: investedCapital !== null ? `₹${Number(investedCapital).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '₹0.00',
      growthText: `${growthFormatted} • ${horizonLabel}`,
      growthStatus: diff === 0 ? 'neutral' : (isPositive ? 'positive' : 'negative'),
      horizonName: this.getHorizonDisplayName(),
      isMasked: false
    };
  }
}