/**
 * Bank Accounts Storage - v1.6
 * Supports Account Type and Balance Status history tracking.
 */

export class BankStorageManager {
  constructor() {
    this.storageKey = 'wealth_bank_accounts';
  }

  getBanks() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error('[BankStorageManager] Error reading banks:', e);
      return [];
    }
  }

  saveBanks(banks) {
    localStorage.setItem(this.storageKey, JSON.stringify(banks));
  }

  addBank(name, balance = null, accountType = 'Savings') {
    const banks = this.getBanks();
    const cleanName = name.trim();

    if (!cleanName) return { success: false, error: 'Bank name is required.' };
    if (banks.some(b => b.name.toLowerCase() === cleanName.toLowerCase())) {
      return { success: false, error: 'A bank account with this name already exists.' };
    }

    const newBank = {
      id: 'bank_' + Date.now(),
      name: cleanName,
      balance: balance !== null && !isNaN(balance) ? parseFloat(balance) : null,
      initialBalance: balance !== null && !isNaN(balance) ? parseFloat(balance) : 0,
      accountType: accountType || 'Savings',
      isRevealed: false,
      lastUpdatedDate: new Date().toISOString().split('T')[0],
      updatedAt: Date.now()
    };

    banks.push(newBank);
    this.saveBanks(banks);
    return { success: true, bank: newBank };
  }

  updateBalance(id, newBalance) {
    const banks = this.getBanks();
    const target = banks.find(b => b.id === id);
    if (!target) return false;

    const val = (newBalance !== null && !isNaN(newBalance)) ? parseFloat(newBalance) : null;
    target.balance = val;
    target.lastUpdatedDate = new Date().toISOString().split('T')[0];
    target.updatedAt = Date.now();
    this.saveBanks(banks);
    return true;
  }

  toggleBankVisibility(id) {
    const banks = this.getBanks();
    const target = banks.find(b => b.id === id);
    if (!target) return false;

    target.isRevealed = !target.isRevealed;
    this.saveBanks(banks);
    return target.isRevealed;
  }

  deleteBank(id) {
    const banks = this.getBanks().filter(b => b.id !== id);
    this.saveBanks(banks);
  }
}