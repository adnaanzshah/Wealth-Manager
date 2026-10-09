/**
 * Wealth Manager - Main Application Script
 * Architecture: Object-Oriented Programming (OOP)
 * Design: Native iOS Minimal Monochrome (Light & Dark Support)
 */

// ============================================================================
// 1. GLOBAL CONFIGURATION & FEATURE FLAGS
// ============================================================================
const DEV_MODE_ENABLED = true;
const DEFAULT_DEBUG_STATUS = 'debugging'; // 'debugging' or 'normal'
const DEFAULT_APPEARANCE = 'dark';        // 'light' or 'dark'

class FeatureFlags {
  constructor(isDevModeEnabled) {
    this.isDevModeEnabled = Boolean(isDevModeEnabled);
  }

  isDevSettingsVisible() {
    return this.isDevModeEnabled;
  }
}

// ============================================================================
// 2. DATA MODELS & PERSISTENCE MANAGERS
// ============================================================================
class UserStorageManager {
  constructor() {
    this.storageKey = 'wealth_user_profile';
    this.fallbackUser = {
      name: 'Adnaan Shah',
      email: 'adnaanzshah@gmail.com'
    };
  }

  getUser() {
    try {
      const data = localStorage.getItem(this.storageKey);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.warn('[UserStorageManager] Error reading user profile, using fallback.', e);
    }
    return this.fallbackUser;
  }

  setUser(userData) {
    localStorage.setItem(this.storageKey, JSON.stringify(userData));
  }
}

class SettingsManager {
  constructor() {
    this.storageKeyUseOfficialLogos = 'wealth_pref_use_official_logos';
    const saved = localStorage.getItem(this.storageKeyUseOfficialLogos);
    this.useOfficialLogos = saved !== null ? JSON.parse(saved) : true;
    this.listeners = [];
  }

  getUseOfficialLogos() {
    return this.useOfficialLogos;
  }

  setUseOfficialLogos(enabled) {
    this.useOfficialLogos = Boolean(enabled);
    localStorage.setItem(this.storageKeyUseOfficialLogos, JSON.stringify(this.useOfficialLogos));
    this.notify();
  }

  subscribe(listener) {
    if (typeof listener === 'function') {
      this.listeners.push(listener);
    }
  }

  notify() {
    this.listeners.forEach(fn => fn(this.useOfficialLogos));
  }
}

/**
 * Bank Accounts Storage Model
 */
class BankStorageManager {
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

  addBank(name, balance = null) {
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
      isRevealed: false,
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

    target.balance = (newBalance !== null && !isNaN(newBalance)) ? parseFloat(newBalance) : null;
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

/**
 * Stock Portfolio Storage Model
 * Stores stock name/ticker, original/current buying price, quantity (shares),
 * and individual card eye visibility. Persists across sessions.
 */
class StockStorageManager {
  constructor() {
    this.storageKey = 'wealth_stock_holdings';
  }

  getStocks() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error('[StockStorageManager] Error reading stocks:', e);
      return [];
    }
  }

  saveStocks(stocks) {
    localStorage.setItem(this.storageKey, JSON.stringify(stocks));
  }

  addStock(name, buyingPrice, quantity) {
    const stocks = this.getStocks();
    const cleanName = name.trim().toUpperCase();

    if (!cleanName) return { success: false, error: 'Stock name/ticker is required.' };
    if (stocks.some(s => s.name.toUpperCase() === cleanName)) {
      return { success: false, error: 'This stock holding already exists in your portfolio.' };
    }

    const price = parseFloat(buyingPrice);
    const qty = parseFloat(quantity);

    if (isNaN(price) || price < 0) return { success: false, error: 'Please enter a valid buying price.' };
    if (isNaN(qty) || qty <= 0) return { success: false, error: 'Please enter a valid number of shares.' };

    const newStock = {
      id: 'stock_' + Date.now(),
      name: cleanName,
      buyingPrice: price,
      quantity: qty,
      isRevealed: false,
      updatedAt: Date.now()
    };

    stocks.push(newStock);
    this.saveStocks(stocks);
    return { success: true, stock: newStock };
  }

  updateStock(id, newBuyingPrice, newQuantity) {
    const stocks = this.getStocks();
    const target = stocks.find(s => s.id === id);
    if (!target) return false;

    const price = parseFloat(newBuyingPrice);
    const qty = parseFloat(newQuantity);

    if (!isNaN(price) && price >= 0) target.buyingPrice = price;
    if (!isNaN(qty) && qty > 0) target.quantity = qty;

    target.updatedAt = Date.now();
    this.saveStocks(stocks);
    return true;
  }

  toggleStockVisibility(id) {
    const stocks = this.getStocks();
    const target = stocks.find(s => s.id === id);
    if (!target) return false;

    target.isRevealed = !target.isRevealed;
    this.saveStocks(stocks);
    return target.isRevealed;
  }

  deleteStock(id) {
    const stocks = this.getStocks().filter(s => s.id !== id);
    this.saveStocks(stocks);
  }
}

/**
 * Total Wealth Aggregator
 * Computes live portfolio net worth: Sum(Bank Balances) + Sum(Stock Values: BuyingPrice * Shares)
 */
class WealthManager {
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
      if (stock.buyingPrice && stock.quantity) {
        total += Number(stock.buyingPrice) * Number(stock.quantity);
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
        statusSubtext: 'Aggregating verified ledger balances & stocks'
      };
    }

    return {
      valueText: `₹${Number(calculatedValue).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
      isMasked: false,
      statusSubtext: 'Total net worth updated (Banks + Stocks)'
    };
  }
}

// ============================================================================
// 3. UTILITY HELPERS
// ============================================================================
class GreetingHelper {
  static getGreeting() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) {
      return 'Good morning';
    } else if (hour >= 12 && hour < 17) {
      return 'Good afternoon';
    } else {
      return 'Good evening';
    }
  }
}

class BankBrandHelper {
  static getBankAsset(name, useOfficialLogos = true) {
    const initials = name.trim().substring(0, 2).toUpperCase() || 'BK';

    if (!useOfficialLogos) {
      return {
        html: `<span class="brand-logo-fallback">${initials}</span>`
      };
    }

    const n = name.trim().toLowerCase();

    const officialLogos = {
      sbi: `
        <svg viewBox="0 0 100 100" class="brand-logo-img">
          <circle cx="50" cy="50" r="48" fill="#0080c6"/>
          <circle cx="50" cy="38" r="15" fill="#ffffff"/>
          <rect x="44" y="38" width="12" height="46" fill="#ffffff"/>
        </svg>
      `,
      hdfc: `
        <svg viewBox="0 0 100 100" class="brand-logo-img">
          <rect width="100" height="100" rx="14" fill="#004c8f"/>
          <rect x="36" y="16" width="28" height="68" fill="#ed232a"/>
          <rect x="16" y="36" width="68" height="28" fill="#ed232a"/>
          <rect x="36" y="36" width="28" height="28" fill="#ffffff"/>
        </svg>
      `,
      kotak: `
        <svg viewBox="0 0 100 100" class="brand-logo-img">
          <rect width="100" height="100" rx="14" fill="#e31837"/>
          <path d="M28 22 h14 v56 h-14 Z" fill="#ffffff"/>
          <path d="M42 50 L68 22 h18 L58 50 L88 78 h-18 Z" fill="#ffffff"/>
        </svg>
      `,
      axis: `
        <svg viewBox="0 0 100 100" class="brand-logo-img">
          <rect width="100" height="100" rx="14" fill="#97144d"/>
          <polygon points="50,16 18,82 40,82 50,58 60,82 82,82" fill="#ffffff"/>
          <polygon points="50,16 35,46 65,46" fill="#97144d"/>
        </svg>
      `,
      icici: `
        <svg viewBox="0 0 100 100" class="brand-logo-img">
          <rect width="100" height="100" rx="14" fill="#f58220"/>
          <circle cx="50" cy="38" r="16" fill="#ffffff"/>
          <path d="M30 68 C35 52 65 52 70 68 Z" fill="#ffffff"/>
        </svg>
      `
    };

    for (const key of Object.keys(officialLogos)) {
      if (n.includes(key)) {
        return {
          html: `<img src="assets/logos/${key}.svg" class="brand-logo-img" onerror="this.outerHTML=\`${officialLogos[key].replace(/`/g, '\\`')}\`">`
        };
      }
    }

    return {
      html: `<span class="brand-logo-fallback">${initials}</span>`
    };
  }
}

/**
 * Stock Brand / Icon Resolver
 */
class StockBrandHelper {
  static getStockBadge(name) {
    const initials = name.trim().substring(0, 3).toUpperCase() || 'STK';
    return `<span class="brand-logo-fallback" style="font-size: 13px;">${initials}</span>`;
  }
}

// ============================================================================
// 4. APPEARANCE (LIGHT / DARK) MANAGER
// ============================================================================
class AppearanceManager {
  constructor(defaultAppearance) {
    this.storageKey = 'wealth_manager_appearance';
    this.currentMode = localStorage.getItem(this.storageKey) || defaultAppearance;
    this.listeners = [];
  }

  getMode() {
    return this.currentMode;
  }

  toggle() {
    this.currentMode = this.currentMode === 'dark' ? 'light' : 'dark';
    localStorage.setItem(this.storageKey, this.currentMode);
    this.apply();
    this.notify();
  }

  apply() {
    document.body.classList.remove('theme-light', 'theme-dark');
    document.body.classList.add(`theme-${this.currentMode}`);
  }

  subscribe(listener) {
    if (typeof listener === 'function') {
      this.listeners.push(listener);
    }
  }

  notify() {
    this.listeners.forEach(fn => fn(this.currentMode));
  }
}

// ============================================================================
// 5. DEBUG THEME CONTROLLER
// ============================================================================
class ThemeManager {
  constructor(defaultStatus) {
    this.storageKey = 'wealth_manager_debug_status';
    this.status = localStorage.getItem(this.storageKey) || defaultStatus;
    this.appElement = null;

    this.debugPaletteSlots = [
      'debug-slot-1',
      'debug-slot-2',
      'debug-slot-3',
      'debug-slot-4',
      'debug-slot-5'
    ];
  }

  setAppElement(element) {
    this.appElement = element;
  }

  isDebugging() {
    return this.status === 'debugging';
  }

  setStatus(newStatus) {
    this.status = newStatus === 'debugging' ? 'debugging' : 'normal';
    localStorage.setItem(this.storageKey, this.status);
    this.applyTheme();
  }

  applyTheme() {
    if (!this.appElement) return;

    if (this.isDebugging()) {
      this.appElement.classList.remove('theme-normal');
      this.appElement.classList.add('theme-debugging');
    } else {
      this.appElement.classList.remove('theme-debugging');
      this.appElement.classList.add('theme-normal');
    }
  }

  assignSlotColors(partitions) {
    partitions.forEach((partition, index) => {
      const slotClass = this.debugPaletteSlots[index % this.debugPaletteSlots.length];
      if (slotClass) {
        partition.classList.add(slotClass);
      }
    });
  }
}

// ============================================================================
// 6. VIEW CONTROLLERS
// ============================================================================

/**
 * Top Header Bar Controller
 */
class HeaderController {
  constructor(user, appearanceManager, onSettingsClick) {
    this.user = user;
    this.appearanceManager = appearanceManager;
    this.onSettingsClick = onSettingsClick;
  }

  getThemeIconSvg(mode) {
    if (mode === 'dark') {
      return `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="4"></circle>
          <path d="M12 2v2"></path>
          <path d="M12 20v2"></path>
          <path d="m4.93 4.93 1.41 1.41"></path>
          <path d="m17.66 17.66 1.41 1.41"></path>
          <path d="M2 12h2"></path>
          <path d="M20 12h2"></path>
          <path d="m6.34 17.66-1.41 1.41"></path>
          <path d="m19.07 4.93-1.41 1.41"></path>
        </svg>
      `;
    } else {
      return `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>
        </svg>
      `;
    }
  }

  init() {
    const greetingEl = document.getElementById('greetingText');
    const nameEl = document.getElementById('userNameDisplay');
    const themeBtn = document.getElementById('themeToggleBtn');
    const settingsBtn = document.getElementById('iosSettingsTrigger');

    if (greetingEl) greetingEl.innerText = GreetingHelper.getGreeting();
    if (nameEl) nameEl.innerText = this.user.name;

    if (themeBtn) {
      themeBtn.innerHTML = this.getThemeIconSvg(this.appearanceManager.getMode());
      themeBtn.addEventListener('click', () => this.appearanceManager.toggle());
      this.appearanceManager.subscribe((mode) => {
        themeBtn.innerHTML = this.getThemeIconSvg(mode);
      });
    }

    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        if (typeof this.onSettingsClick === 'function') {
          this.onSettingsClick();
        }
      });
    }
  }
}

/**
 * Wealth Card Controller
 */
class WealthCardController {
  constructor(wealthManager) {
    this.wealthManager = wealthManager;
  }

  getEyeIconSvg(isRevealed) {
    if (isRevealed) {
      return `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
          <line x1="2" y1="2" x2="22" y2="22"></line>
        </svg>
      `;
    } else {
      return `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
          <circle cx="12" cy="12" r="3"></circle>
        </svg>
      `;
    }
  }

  init() {
    const eyeBtn = document.getElementById('wealthEyeToggle');
    if (eyeBtn) {
      eyeBtn.addEventListener('click', () => {
        this.wealthManager.toggleVisibility();
        this.render();
      });
    }
    this.render();
  }

  render() {
    const eyeBtn = document.getElementById('wealthEyeToggle');
    const valueEl = document.getElementById('wealthValueDisplay');
    const statusEl = document.getElementById('wealthStatusSubtext');

    const isRevealed = this.wealthManager.getIsRevealed();
    const displayData = this.wealthManager.getFormattedDisplay();

    if (eyeBtn) eyeBtn.innerHTML = this.getEyeIconSvg(isRevealed);
    if (valueEl) {
      valueEl.innerText = displayData.valueText;
      if (displayData.isMasked) {
        valueEl.classList.add('wealth-value-masked');
      } else {
        valueEl.classList.remove('wealth-value-masked');
      }
    }
    if (statusEl) {
      statusEl.innerText = displayData.statusSubtext;
    }
  }
}

/**
 * Bank Accounts Controller
 */
class BankController {
  constructor(bankStorage, settingsManager, onDataChanged) {
    this.bankStorage = bankStorage;
    this.settingsManager = settingsManager;
    this.onDataChanged = onDataChanged;
    this.activeEditId = null;

    this.container = document.getElementById('bankListContainer');
    this.dotsContainer = document.getElementById('bankCarouselDots');
    this.badgeEl = document.getElementById('bankCountBadge');
    this.modalBackdrop = document.getElementById('addBankBackdrop');
  }

  getEyeIconSvg(isRevealed) {
    if (isRevealed) {
      return `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
          <line x1="2" y1="2" x2="22" y2="22"></line>
        </svg>
      `;
    } else {
      return `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
          <circle cx="12" cy="12" r="3"></circle>
        </svg>
      `;
    }
  }

  init() {
    const openBtn = document.getElementById('openAddBankModalBtn');
    const cancelBtn = document.getElementById('cancelAddBankBtn');
    const confirmBtn = document.getElementById('confirmAddBankBtn');

    if (openBtn) openBtn.addEventListener('click', () => this.openAddModal());
    if (cancelBtn) cancelBtn.addEventListener('click', () => this.closeAddModal());
    if (confirmBtn) confirmBtn.addEventListener('click', () => this.handleAddSubmit());

    if (this.modalBackdrop) {
      this.modalBackdrop.addEventListener('click', (e) => {
        if (e.target === this.modalBackdrop) this.closeAddModal();
      });
    }

    if (this.container) {
      this.container.addEventListener('scroll', () => this.updateActiveDot());
    }

    this.settingsManager.subscribe(() => {
      this.render();
    });

    this.render();
  }

  openAddModal() {
    const nameInput = document.getElementById('newBankNameInput');
    const balanceInput = document.getElementById('newBankBalanceInput');

    if (nameInput) nameInput.value = '';
    if (balanceInput) balanceInput.value = '';

    if (this.modalBackdrop) this.modalBackdrop.classList.add('open');
    if (nameInput) nameInput.focus();
  }

  closeAddModal() {
    if (this.modalBackdrop) this.modalBackdrop.classList.remove('open');
  }

  handleAddSubmit() {
    const nameInput = document.getElementById('newBankNameInput');
    const balanceInput = document.getElementById('newBankBalanceInput');

    const name = nameInput ? nameInput.value.trim() : '';
    const rawBalance = balanceInput ? balanceInput.value.trim() : '';
    const balanceVal = rawBalance !== '' ? parseFloat(rawBalance) : null;

    if (!name) {
      alert('Please enter a bank name.');
      return;
    }

    const res = this.bankStorage.addBank(name, balanceVal);
    if (!res.success) {
      alert(res.error);
      return;
    }

    this.closeAddModal();
    this.render();
    if (typeof this.onDataChanged === 'function') this.onDataChanged();
  }

  toggleBankEye(id) {
    this.bankStorage.toggleBankVisibility(id);
    this.render();
  }

  startEdit(id) {
    this.activeEditId = id;
    this.render();
  }

  cancelEdit() {
    this.activeEditId = null;
    this.render();
  }

  saveEdit(id) {
    const input = document.getElementById(`inlineInput_${id}`);
    if (!input) return;

    const rawVal = input.value.trim();
    const numVal = rawVal !== '' ? parseFloat(rawVal) : null;

    if (rawVal !== '' && isNaN(numVal)) {
      alert('Please enter a valid amount.');
      return;
    }

    this.bankStorage.updateBalance(id, numVal);
    this.activeEditId = null;
    this.render();
    if (typeof this.onDataChanged === 'function') this.onDataChanged();
  }

  updateActiveDot() {
    if (!this.container || !this.dotsContainer) return;
    const cards = this.container.querySelectorAll('.carousel-snap-card');
    if (cards.length <= 1) return;

    const scrollLeft = this.container.scrollLeft;
    const cardWidth = cards[0].offsetWidth + 12;
    const activeIndex = Math.round(scrollLeft / cardWidth);

    const dots = this.dotsContainer.querySelectorAll('.carousel-dot');
    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === activeIndex);
    });
  }

  renderDots(count) {
    if (!this.dotsContainer) return;
    this.dotsContainer.innerHTML = '';
    if (count <= 1) return;

    for (let i = 0; i < count; i++) {
      const dot = document.createElement('div');
      dot.className = `carousel-dot ${i === 0 ? 'active' : ''}`;
      this.dotsContainer.appendChild(dot);
    }
  }

  render() {
    const banks = this.bankStorage.getBanks();
    if (this.badgeEl) this.badgeEl.innerText = banks.length;

    if (!this.container) return;
    this.container.innerHTML = '';
    this.renderDots(banks.length);

    if (banks.length === 0) {
      const placeholder = document.createElement('div');
      placeholder.className = 'empty-state-card';
      placeholder.innerHTML = `
        <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2" y="5" width="20" height="14" rx="2"></rect>
          <line x1="2" y1="10" x2="22" y2="10"></line>
        </svg>
        <span class="empty-headline">No Bank Accounts Added</span>
        <span class="empty-subtext">Add checking or savings accounts to monitor liquid cash.</span>
      `;
      this.container.appendChild(placeholder);
      return;
    }

    const useOfficialLogos = this.settingsManager.getUseOfficialLogos();

    banks.forEach(bank => {
      const card = document.createElement('div');
      card.className = 'carousel-snap-card';

      const brandAsset = BankBrandHelper.getBankAsset(bank.name, useOfficialLogos);
      const isBankRevealed = Boolean(bank.isRevealed);

      let balanceDisplay = '';
      if (!isBankRevealed) {
        balanceDisplay = '<span class="card-primary-val masked">••••••••</span>';
      } else if (bank.balance === null) {
        balanceDisplay = '<span class="card-primary-val" style="opacity: 0.45; font-size: 18px;">No balance set</span>';
      } else {
        balanceDisplay = `<span class="card-primary-val">₹${Number(bank.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>`;
      }

      const isEditing = this.activeEditId === bank.id;

      let balanceSectionHtml = '';
      if (isEditing) {
        const initialVal = bank.balance !== null ? bank.balance : '';
        balanceSectionHtml = `
          <div class="card-body-metrics-row">
            <span class="meta-label-dim">Enter New Balance</span>
            <div class="card-inline-inputs-row" style="margin-top: 4px;">
              <input type="number" id="inlineInput_${bank.id}" class="card-inline-input" placeholder="Amount" step="any" min="0" value="${initialVal}">
              <button class="card-icon-action-btn btn-confirm-tick" id="btnSave_${bank.id}" aria-label="Confirm">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              </button>
              <button class="card-icon-action-btn" id="btnCancel_${bank.id}" aria-label="Cancel">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </div>
        `;
      } else {
        balanceSectionHtml = `
          <div class="card-body-metrics-row">
            <span class="meta-label-dim">Available Balance</span>
            ${balanceDisplay}
          </div>
        `;
      }

      card.innerHTML = `
        <div class="card-top-header">
          <div class="card-brand-group">
            <div class="brand-badge-box">
              ${brandAsset.html}
            </div>
            <span class="card-brand-title">${bank.name}</span>
          </div>

          <div class="card-header-actions">
            <button class="card-icon-action-btn" id="btnEye_${bank.id}" aria-label="Toggle Bank Visibility">
              ${this.getEyeIconSvg(isBankRevealed)}
            </button>
            <button class="card-icon-action-btn" id="btnEdit_${bank.id}" aria-label="Edit Balance">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 20h9"></path>
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
              </svg>
            </button>
          </div>
        </div>

        ${balanceSectionHtml}
      `;

      this.container.appendChild(card);

      const eyeBtn = card.querySelector(`#btnEye_${bank.id}`);
      if (eyeBtn) {
        eyeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleBankEye(bank.id);
        });
      }

      if (isEditing) {
        const saveBtn = card.querySelector(`#btnSave_${bank.id}`);
        const cancelBtn = card.querySelector(`#btnCancel_${bank.id}`);
        const inputField = card.querySelector(`#inlineInput_${bank.id}`);

        if (saveBtn) saveBtn.addEventListener('click', () => this.saveEdit(bank.id));
        if (cancelBtn) cancelBtn.addEventListener('click', () => this.cancelEdit());
        if (inputField) {
          inputField.focus();
          inputField.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.saveEdit(bank.id);
            if (e.key === 'Escape') this.cancelEdit();
          });
        }
      } else {
        const editBtn = card.querySelector(`#btnEdit_${bank.id}`);
        if (editBtn) {
          editBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.startEdit(bank.id);
          });
        }
      }
    });
  }
}

/**
 * Stock Portfolio Controller
 * Manages Stock Holdings Carousel (Name, Buying Price, Quantity),
 * inline editing of both price and shares, independent eye toggle, and total calculation linking.
 */
class StockController {
  constructor(stockStorage, onDataChanged) {
    this.stockStorage = stockStorage;
    this.onDataChanged = onDataChanged;
    this.activeEditId = null;

    this.container = document.getElementById('stockListContainer');
    this.dotsContainer = document.getElementById('stockCarouselDots');
    this.badgeEl = document.getElementById('stockCountBadge');
    this.modalBackdrop = document.getElementById('addStockBackdrop');
  }

  getEyeIconSvg(isRevealed) {
    if (isRevealed) {
      return `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
          <line x1="2" y1="2" x2="22" y2="22"></line>
        </svg>
      `;
    } else {
      return `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
          <circle cx="12" cy="12" r="3"></circle>
        </svg>
      `;
    }
  }

  init() {
    const openBtn = document.getElementById('openAddStockModalBtn');
    const cancelBtn = document.getElementById('cancelAddStockBtn');
    const confirmBtn = document.getElementById('confirmAddStockBtn');

    if (openBtn) openBtn.addEventListener('click', () => this.openAddModal());
    if (cancelBtn) cancelBtn.addEventListener('click', () => this.closeAddModal());
    if (confirmBtn) confirmBtn.addEventListener('click', () => this.handleAddSubmit());

    if (this.modalBackdrop) {
      this.modalBackdrop.addEventListener('click', (e) => {
        if (e.target === this.modalBackdrop) this.closeAddModal();
      });
    }

    if (this.container) {
      this.container.addEventListener('scroll', () => this.updateActiveDot());
    }

    this.render();
  }

  openAddModal() {
    const nameInput = document.getElementById('newStockNameInput');
    const priceInput = document.getElementById('newStockBuyingPriceInput');
    const qtyInput = document.getElementById('newStockQuantityInput');

    if (nameInput) nameInput.value = '';
    if (priceInput) priceInput.value = '';
    if (qtyInput) qtyInput.value = '';

    if (this.modalBackdrop) this.modalBackdrop.classList.add('open');
    if (nameInput) nameInput.focus();
  }

  closeAddModal() {
    if (this.modalBackdrop) this.modalBackdrop.classList.remove('open');
  }

  handleAddSubmit() {
    const nameInput = document.getElementById('newStockNameInput');
    const priceInput = document.getElementById('newStockBuyingPriceInput');
    const qtyInput = document.getElementById('newStockQuantityInput');

    const name = nameInput ? nameInput.value.trim() : '';
    const price = priceInput ? priceInput.value.trim() : '';
    const qty = qtyInput ? qtyInput.value.trim() : '';

    const res = this.stockStorage.addStock(name, price, qty);
    if (!res.success) {
      alert(res.error);
      return;
    }

    this.closeAddModal();
    this.render();
    if (typeof this.onDataChanged === 'function') this.onDataChanged();
  }

  toggleStockEye(id) {
    this.stockStorage.toggleStockVisibility(id);
    this.render();
  }

  startEdit(id) {
    this.activeEditId = id;
    this.render();
  }

  cancelEdit() {
    this.activeEditId = null;
    this.render();
  }

  saveEdit(id) {
    const priceInput = document.getElementById(`inlineStockPrice_${id}`);
    const qtyInput = document.getElementById(`inlineStockQty_${id}`);

    if (!priceInput || !qtyInput) return;

    const pVal = priceInput.value.trim();
    const qVal = qtyInput.value.trim();

    const price = parseFloat(pVal);
    const qty = parseFloat(qVal);

    if (isNaN(price) || price < 0) {
      alert('Please enter a valid buying price.');
      return;
    }
    if (isNaN(qty) || qty <= 0) {
      alert('Please enter a valid number of shares.');
      return;
    }

    this.stockStorage.updateStock(id, price, qty);
    this.activeEditId = null;
    this.render();
    if (typeof this.onDataChanged === 'function') this.onDataChanged();
  }

  updateActiveDot() {
    if (!this.container || !this.dotsContainer) return;
    const cards = this.container.querySelectorAll('.carousel-snap-card');
    if (cards.length <= 1) return;

    const scrollLeft = this.container.scrollLeft;
    const cardWidth = cards[0].offsetWidth + 12;
    const activeIndex = Math.round(scrollLeft / cardWidth);

    const dots = this.dotsContainer.querySelectorAll('.carousel-dot');
    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === activeIndex);
    });
  }

  renderDots(count) {
    if (!this.dotsContainer) return;
    this.dotsContainer.innerHTML = '';
    if (count <= 1) return;

    for (let i = 0; i < count; i++) {
      const dot = document.createElement('div');
      dot.className = `carousel-dot ${i === 0 ? 'active' : ''}`;
      this.dotsContainer.appendChild(dot);
    }
  }

  render() {
    const stocks = this.stockStorage.getStocks();
    if (this.badgeEl) this.badgeEl.innerText = stocks.length;

    if (!this.container) return;
    this.container.innerHTML = '';
    this.renderDots(stocks.length);

    if (stocks.length === 0) {
      const placeholder = document.createElement('div');
      placeholder.className = 'empty-state-card';
      placeholder.innerHTML = `
        <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
        </svg>
        <span class="empty-headline">No Stocks Added</span>
        <span class="empty-subtext">Add company shares with buying price and quantity to calculate investment value.</span>
      `;
      this.container.appendChild(placeholder);
      return;
    }

    stocks.forEach(stock => {
      const card = document.createElement('div');
      card.className = 'carousel-snap-card';

      const badgeHtml = StockBrandHelper.getStockBadge(stock.name);
      const isStockRevealed = Boolean(stock.isRevealed);
      const totalHoldingVal = (stock.buyingPrice || 0) * (stock.quantity || 0);

      let valueDisplay = '';
      if (!isStockRevealed) {
        valueDisplay = '<span class="card-primary-val masked">••••••••</span>';
      } else {
        valueDisplay = `<span class="card-primary-val">₹${totalHoldingVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>`;
      }

      const isEditing = this.activeEditId === stock.id;

      let bodySectionHtml = '';
      if (isEditing) {
        bodySectionHtml = `
          <div class="card-inline-edit-box">
            <span class="meta-label-dim">Edit Price & Quantity</span>
            <div class="card-inline-inputs-row">
              <input type="number" id="inlineStockPrice_${stock.id}" class="card-inline-input" placeholder="Buy Price (₹)" step="any" min="0" value="${stock.buyingPrice}">
              <input type="number" id="inlineStockQty_${stock.id}" class="card-inline-input" placeholder="Shares" step="any" min="1" value="${stock.quantity}">
            </div>
            <div class="card-inline-actions">
              <button class="card-icon-action-btn btn-confirm-tick" id="btnStockSave_${stock.id}" aria-label="Confirm">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              </button>
              <button class="card-icon-action-btn" id="btnStockCancel_${stock.id}" aria-label="Cancel">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </div>
        `;
      } else {
        bodySectionHtml = `
          <div class="card-body-metrics-row">
            <span class="meta-label-dim">Total Holding Value</span>
            ${valueDisplay}
            <div class="stock-sub-metrics">
              <span class="stock-metric-pill">Buy: <strong>₹${stock.buyingPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></span>
              <span class="stock-metric-pill">Shares: <strong>${stock.quantity}</strong></span>
            </div>
          </div>
        `;
      }

      card.innerHTML = `
        <div class="card-top-header">
          <div class="card-brand-group">
            <div class="brand-badge-box">
              ${badgeHtml}
            </div>
            <span class="card-brand-title">${stock.name}</span>
          </div>

          <div class="card-header-actions">
            <button class="card-icon-action-btn" id="btnStockEye_${stock.id}" aria-label="Toggle Stock Visibility">
              ${this.getEyeIconSvg(isStockRevealed)}
            </button>
            <button class="card-icon-action-btn" id="btnStockEdit_${stock.id}" aria-label="Edit Stock">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 20h9"></path>
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
              </svg>
            </button>
          </div>
        </div>

        ${bodySectionHtml}
      `;

      this.container.appendChild(card);

      const eyeBtn = card.querySelector(`#btnStockEye_${stock.id}`);
      if (eyeBtn) {
        eyeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleStockEye(stock.id);
        });
      }

      if (isEditing) {
        const saveBtn = card.querySelector(`#btnStockSave_${stock.id}`);
        const cancelBtn = card.querySelector(`#btnStockCancel_${stock.id}`);
        if (saveBtn) saveBtn.addEventListener('click', () => this.saveEdit(stock.id));
        if (cancelBtn) cancelBtn.addEventListener('click', () => this.cancelEdit());
      } else {
        const editBtn = card.querySelector(`#btnStockEdit_${stock.id}`);
        if (editBtn) {
          editBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.startEdit(stock.id);
          });
        }
      }
    });
  }
}

/**
 * Settings Sheet Controller
 */
class SettingsSheetController {
  constructor(featureFlags, themeManager, settingsManager, user) {
    this.featureFlags = featureFlags;
    this.themeManager = themeManager;
    this.settingsManager = settingsManager;
    this.user = user;
    this.backdrop = document.getElementById('settingsBackdrop');
  }

  init() {
    const closeBtn = document.getElementById('closeIosSheetBtn');
    const debugToggle = document.getElementById('iosDebugToggle');
    const logosToggle = document.getElementById('iosBankLogosToggle');
    const devGroup = document.getElementById('devSettingsGroup');
    const nameEl = document.getElementById('sheetUserName');
    const emailEl = document.getElementById('sheetUserEmail');

    if (nameEl) nameEl.innerText = this.user.name;
    if (emailEl) emailEl.innerText = this.user.email;

    if (logosToggle) {
      logosToggle.checked = this.settingsManager.getUseOfficialLogos();
      logosToggle.addEventListener('change', (e) => {
        this.settingsManager.setUseOfficialLogos(e.target.checked);
      });
    }

    if (closeBtn) closeBtn.addEventListener('click', () => this.close());
    if (this.backdrop) {
      this.backdrop.addEventListener('click', (e) => {
        if (e.target === this.backdrop) this.close();
      });
    }

    if (devGroup) {
      if (this.featureFlags.isDevSettingsVisible()) {
        devGroup.style.display = 'block';
        if (debugToggle) {
          debugToggle.checked = this.themeManager.isDebugging();
          debugToggle.addEventListener('change', (e) => {
            this.themeManager.setStatus(e.target.checked ? 'debugging' : 'normal');
          });
        }
      } else {
        devGroup.style.display = 'none';
      }
    }
  }

  open() {
    if (this.backdrop) this.backdrop.classList.add('open');
  }

  close() {
    if (this.backdrop) this.backdrop.classList.remove('open');
  }
}

// ============================================================================
// 7. CORE APPLICATION ORCHESTRATOR
// ============================================================================
class App {
  constructor() {
    this.featureFlags = new FeatureFlags(DEV_MODE_ENABLED);
    this.themeManager = new ThemeManager(DEFAULT_DEBUG_STATUS);
    this.appearanceManager = new AppearanceManager(DEFAULT_APPEARANCE);
    this.settingsManager = new SettingsManager();
    this.userStorage = new UserStorageManager();

    // Data Models
    this.bankStorage = new BankStorageManager();
    this.stockStorage = new StockStorageManager();

    // Wealth Aggregator linking both Banks and Stocks
    this.wealthManager = new WealthManager(this.bankStorage, this.stockStorage);

    this.settingsController = null;
    this.headerController = null;
    this.wealthController = null;
    this.bankController = null;
    this.stockController = null;
  }

  init() {
    const rootContainer = document.getElementById('app');
    if (!rootContainer) {
      console.error('[App] #app element missing.');
      return;
    }

    // 1. Initialize Appearance (Light/Dark)
    this.appearanceManager.apply();

    // 2. Initialize Debugging Theme & Bind Root
    this.themeManager.setAppElement(rootContainer);
    this.themeManager.applyTheme();

    // 3. Register Partitions & Assign Slot Colors
    const partitions = Array.from(document.querySelectorAll('.layout-section'));
    this.themeManager.assignSlotColors(partitions);

    // 4. Fetch User Profile
    const user = this.userStorage.getUser();

    // 5. Initialize Controllers
    this.settingsController = new SettingsSheetController(
      this.featureFlags,
      this.themeManager,
      this.settingsManager,
      user
    );
    this.settingsController.init();

    this.headerController = new HeaderController(
      user,
      this.appearanceManager,
      () => this.settingsController.open()
    );
    this.headerController.init();

    this.wealthController = new WealthCardController(this.wealthManager);
    this.wealthController.init();

    const onPortfolioDataChanged = () => {
      this.wealthController.render();
    };

    // Bank Accounts Controller
    this.bankController = new BankController(
      this.bankStorage,
      this.settingsManager,
      onPortfolioDataChanged
    );
    this.bankController.init();

    // Stock Portfolio Controller
    this.stockController = new StockController(
      this.stockStorage,
      onPortfolioDataChanged
    );
    this.stockController.init();
  }
}

// ============================================================================
// BOOTSTRAP APPLICATION
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  app.init();
});