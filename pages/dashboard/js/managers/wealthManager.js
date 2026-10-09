/**
 * Total Wealth Net Worth Calculation Engine
 * Aggregates verified bank ledger balances and live stock LTP holdings
 */
export class WealthManager {
  constructor(bankStorage, stockStorage) {
    this.bankStorage = bankStorage;
    this.stockStorage = stockStorage;
    this.storageKeyVisibility = 'total_wealth_visibility_state';
    const saved = localStorage.getItem(this.storageKeyVisibility);
    this.isRevealed = saved !== null ? JSON.parse(saved) : false;
  }

  getIsRevealed() {
    return this.isRevealed;
  }

  toggleVisibility() {
    this.isRevealed = !this.isRevealed;
    localStorage.setItem(this.storageKeyVisibility, JSON.stringify(this.isRevealed));
    return this.isRevealed;
  }

  calculateTotalWealth() {
    const banks = this.bankStorage.getBanks();
    const stocks = this.stockStorage.getStocks();

    let total = 0;
    let hasEntries = false;

    banks.forEach(bank => {
      if (bank.balance !== null && !isNaN(bank.balance)) {
        total += Number(bank.balance);
        hasEntries = true;
      }
    });

    stocks.forEach(stock => {
      const activePrice = stock.ltp || stock.buyingPrice;
      if (activePrice && stock.quantity) {
        total += Number(activePrice) * Number(stock.quantity);
        hasEntries = true;
      }
    });

    return hasEntries ? total : null;
  }

  getFormattedDisplay() {
    if (!this.isRevealed) {
      return {
        valueText: '••••••••',
        isMasked: true,
        statusSubtext: 'Tap eye icon to view portfolio total'
      };
    }

    const calculatedValue = this.calculateTotalWealth();
    if (calculatedValue === null) {
      return {
        valueText: 'Calculating Portfolio…',
        isMasked: false,
        statusSubtext: 'Aggregating verified ledger balances & live LTP'
      };
    }

    return {
      valueText: `₹${Number(calculatedValue).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
      isMasked: false,
      statusSubtext: 'Total net worth updated (Banks + Equities)'
    };
  }
}