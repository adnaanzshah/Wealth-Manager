/**
 * Main Application Orchestrator (ES6 Module Entrypoint)
 */
import { DEV_MODE_ENABLED, DEFAULT_DEBUG_STATUS, DEFAULT_APPEARANCE, FeatureFlags } from './config.js';
import { UserStorageManager } from './storage/userStorage.js';
import { BankStorageManager } from './storage/bankStorage.js';
import { StockStorageManager } from './storage/stockStorage.js';
import { SettingsManager } from './storage/settingsStorage.js';
import { AppearanceManager } from './managers/appearanceManager.js';
import { ThemeManager } from './managers/themeManager.js';
import { WealthManager } from './managers/wealthManager.js';
import { HeaderController } from './controllers/headerController.js';
import { WealthCardController } from './controllers/wealthController.js';
import { BankController } from './controllers/bankController.js';
import { StockController } from './controllers/stockController.js';
import { SettingsSheetController } from './controllers/settingsController.js';

class App {
  constructor() {
    this.featureFlags = new FeatureFlags(DEV_MODE_ENABLED);
    this.themeManager = new ThemeManager(DEFAULT_DEBUG_STATUS);
    this.appearanceManager = new AppearanceManager(DEFAULT_APPEARANCE);
    this.settingsManager = new SettingsManager();
    this.userStorage = new UserStorageManager();

    // Storage models
    this.bankStorage = new BankStorageManager();
    this.stockStorage = new StockStorageManager();

    // Wealth Net Worth Engine
    this.wealthManager = new WealthManager(this.bankStorage, this.stockStorage);

    // Controllers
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

    // 1. ISOLATED SETTINGS INITIALIZATION (Guaranteed to mount first)
    try {
      const user = this.userStorage.getUser();
      this.settingsController = new SettingsSheetController(
        this.featureFlags,
        this.themeManager,
        this.settingsManager,
        user
      );
      this.settingsController.init();
    } catch (err) {
      console.error('[App] Failed to initialize SettingsSheetController:', err);
    }

    // 2. Appearance & Diagnostics Themes
    try {
      this.appearanceManager.apply();
      this.themeManager.setAppElement(rootContainer);
      this.themeManager.applyTheme();
      const partitions = Array.from(document.querySelectorAll('.layout-section'));
      this.themeManager.assignSlotColors(partitions);
    } catch (err) {
      console.error('[App] Failed to apply themes:', err);
    }

    // 3. Header Controller
    try {
      const user = this.userStorage.getUser();
      this.headerController = new HeaderController(
        user,
        this.appearanceManager,
        () => {
          if (this.settingsController) this.settingsController.open();
        }
      );
      this.headerController.init();
    } catch (err) {
      console.error('[App] Failed to initialize HeaderController:', err);
    }

    // 4. Wealth Net Worth Controller
    try {
      this.wealthController = new WealthCardController(this.wealthManager);
      this.wealthController.init();
    } catch (err) {
      console.error('[App] Failed to initialize WealthCardController:', err);
    }

    const onPortfolioDataChanged = () => {
      if (this.wealthController) this.wealthController.render();
    };

    // 5. Bank Accounts Carousel Controller
    try {
      this.bankController = new BankController(
        this.bankStorage,
        this.settingsManager,
        onPortfolioDataChanged
      );
      this.bankController.init();
    } catch (err) {
      console.error('[App] Failed to initialize BankController:', err);
    }

    // 6. Stock Portfolio Carousel Controller
    try {
      this.stockController = new StockController(
        this.stockStorage,
        onPortfolioDataChanged
      );
      this.stockController.init();
    } catch (err) {
      console.error('[App] Failed to initialize StockController:', err);
    }
  }
}

// Directly initialize without waiting for DOMContentLoaded (since type="module" is already deferred)
const app = new App();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => app.init());
} else {
  app.init();
}