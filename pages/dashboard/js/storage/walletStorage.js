/**
 * Cash Wallet & Physical Cash Flow Storage Manager - v1.6
 * Architecture: Object-Oriented Programming (OOP)
 * Tracks cash balance and ledger of cash entries (Inflow / Outflow)
 */

export class WalletStorageManager {
  constructor() {
    this.storageKey = 'wealth_physical_wallet_data';
  }

  getData() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? JSON.parse(raw) : { balance: 0, transactions: [] };
    } catch (e) {
      console.error('[WalletStorageManager] Failed reading wallet data:', e);
      return { balance: 0, transactions: [] };
    }
  }

  saveData(data) {
    localStorage.setItem(this.storageKey, JSON.stringify(data));
  }

  getBalance() {
    const data = this.getData();
    return Number(data.balance) || 0;
  }

  updateBalance(newBalance) {
    const data = this.getData();
    const val = parseFloat(newBalance);
    data.balance = isNaN(val) || val < 0 ? 0 : val;
    this.saveData(data);
    return data.balance;
  }

  addCashTransaction(amount, type = 'inflow', note = '') {
    const data = this.getData();
    const num = Math.abs(parseFloat(amount)) || 0;

    if (num <= 0) return false;

    if (type === 'inflow') {
      data.balance += num;
    } else {
      data.balance = Math.max(0, data.balance - num);
    }

    const tx = {
      id: 'cash_' + Date.now(),
      amount: num,
      type: type, // 'inflow' (added cash) or 'outflow' (spent cash)
      note: note.trim() || (type === 'inflow' ? 'Cash Received' : 'Cash Spent'),
      date: new Date().toISOString().split('T')[0],
      timestamp: Date.now()
    };

    data.transactions.unshift(tx);
    // Keep last 40 transactions
    if (data.transactions.length > 40) data.transactions.pop();

    this.saveData(data);
    return true;
  }

  getRecentTransactions() {
    const data = this.getData();
    return data.transactions || [];
  }
}