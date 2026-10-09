/**
 * Main Application Orchestrator - v1.6
 * Connects Bank Storage, Stock Storage, Physical Cash Wallet Storage,
 * Single-Corner Horizon Wealth Calculations, and Live Market Probe Engine.
 */
import { DEV_MODE_ENABLED, DEFAULT_DEBUG_STATUS, DEFAULT_APPEARANCE, FeatureFlags } from './config.js';
import { UserStorageManager } from './storage/userStorage.js';
import { BankStorageManager } from './storage/bankStorage.js';
import { StockStorageManager } from './storage/stockStorage.js';
import { WalletStorageManager } from './storage/walletStorage.js';
import { SettingsManager } from './storage/settingsStorage.js';
import { SQLiteLedgerService } from './storage/sqliteLedgerService.js';
import { MarketProbeService } from './services/marketProbeService.js';
import { AppearanceManager } from './managers/appearanceManager.js';
import { ThemeManager } from './managers/themeManager.js';
import { WealthManager } from './managers/wealthManager.js';
import { HeaderController } from './controllers/headerController.js';
import { WealthCardController } from './controllers/wealthController.js';
import { BankController } from './controllers/bankController.js';
import { StockController } from './controllers/stockController.js';
import { WalletController } from './controllers/walletController.js';
import { AnalyticsController } from './controllers/analyticsController.js';
import { SettingsSheetController } from './controllers/settingsController.js';

class App {
  constructor() {
    this.featureFlags = new FeatureFlags(DEV_MODE_ENABLED);
    this.themeManager = new ThemeManager(DEFAULT_DEBUG_STATUS);
    this.appearanceManager = new AppearanceManager(DEFAULT_APPEARANCE);
    this.settingsManager = new SettingsManager();
    this.userStorage = new UserStorageManager();

    // Data models
    this.bankStorage = new BankStorageManager();
    this.stockStorage = new StockStorageManager();
    this.walletStorage = new WalletStorageManager();

    // Relational SQLite/IndexedDB Ledger
    this.sqliteLedger = new SQLiteLedgerService(this.bankStorage, this.stockStorage);

    // Wealth Net Worth Engine (Takes Banks + Stocks + Wallet + SQLite)
    this.wealthManager = new WealthManager(this.bankStorage, this.stockStorage, this.sqliteLedger, this.walletStorage);

    // Live Stock Fetching Engine
    this.marketProbeService = new MarketProbeService(
      this.stockStorage,
      this.sqliteLedger,
      async () => {
        if (this.wealthController) await this.wealthController.render();
        if (this.stockController) this.stockController.render();
        if (this.analyticsController) await this.analyticsController.render();
      }
    );

    // Controllers
    this.settingsController = null;
    this.headerController = null;
    this.wealthController = null;
    this.bankController = null;
    this.stockController = null;
    this.walletController = null;
    this.analyticsController = null;
  }

  async init() {
    const rootContainer = document.getElementById('app');
    if (!rootContainer) {
      console.error('[App] #app element missing.');
      return;
    }

    // 1. Settings Controller
    try {
      const user = this.userStorage.getUser();
      this.settingsController = new SettingsSheetController(
        this.featureFlags,
        this.themeManager,
        this.settingsManager,
        user,
        this.sqliteLedger,
        this.marketProbeService,
        async () => {
          if (this.analyticsController) await this.analyticsController.render();
          if (this.wealthController) await this.wealthController.render();
        }
      );
      this.settingsController.init();
    } catch (err) {
      console.error('[App] SettingsSheetController init error:', err);
    }

    // 2. Theme Managers
    try {
      this.appearanceManager.apply();
      this.themeManager.setAppElement(rootContainer);
      this.themeManager.applyTheme();
      const partitions = Array.from(document.querySelectorAll('.layout-section'));
      this.themeManager.assignSlotColors(partitions);
    } catch (err) {
      console.error('[App] Appearance error:', err);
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
      console.error('[App] HeaderController error:', err);
    }

    // 4. Wealth Controller (Current Net Worth, Cost Basis & Single Corner Horizon Button)
    try {
      this.wealthController = new WealthCardController(this.wealthManager);
      this.wealthController.init();
    } catch (err) {
      console.error('[App] WealthCardController error:', err);
    }

    const onPortfolioDataChanged = async () => {
      if (this.wealthController) await this.wealthController.render();
      if (this.analyticsController) await this.analyticsController.render();
      await this.sqliteLedger.recordDailySnapshot('end');
    };

    // 5. Bank Accounts Carousel
    try {
      this.bankController = new BankController(
        this.bankStorage,
        this.settingsManager,
        onPortfolioDataChanged
      );
      this.bankController.init();
    } catch (err) {
      console.error('[App] BankController error:', err);
    }

    // 6. Stock Portfolio Controller
    try {
      this.stockController = new StockController(
        this.stockStorage,
        this.marketProbeService,
        this.sqliteLedger,
        onPortfolioDataChanged
      );
      this.stockController.init();
    } catch (err) {
      console.error('[App] StockController error:', err);
    }

    // 7. Physical Cash Wallet Controller
    try {
      this.walletController = new WalletController(
        this.walletStorage,
        onPortfolioDataChanged
      );
      this.walletController.init();
    } catch (err) {
      console.error('[App] WalletController error:', err);
    }

    // 8. Financial Analytics Controller
    try {
      this.analyticsController = new AnalyticsController(
        this.sqliteLedger,
        this.bankStorage,
        this.stockStorage
      );
      await this.analyticsController.init();
    } catch (err) {
      console.error('[App] AnalyticsController error:', err);
    }

    // 9. Live Stock Market Probe
    try {
      await this.marketProbeService.init();
    } catch (err) {
      console.error('[App] MarketProbeService init error:', err);
    }
  }
}

const app = new App();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => app.init());
} else {
  app.init();
}