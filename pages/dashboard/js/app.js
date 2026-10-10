/**
 * Main Application Orchestrator - v1.6.0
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

    this.bankStorage = new BankStorageManager();
    this.stockStorage = new StockStorageManager();
    this.walletStorage = new WalletStorageManager();
    this.sqliteLedger = new SQLiteLedgerService(this.bankStorage, this.stockStorage);
    this.wealthManager = new WealthManager(this.bankStorage, this.stockStorage, this.sqliteLedger, this.walletStorage);

    this.marketProbeService = new MarketProbeService(
      this.stockStorage,
      this.sqliteLedger,
      async () => {
        if (this.wealthController) await this.wealthController.render();
        if (this.stockController) this.stockController.render();
        if (this.analyticsController) await this.analyticsController.render();
      }
    );
  }

  async loadAppVersion() {
    const versionEl = document.getElementById('appVersionDisplay');
    if (!versionEl) return;

    const paths = ['./version.json', '../../version.json', '/version.json'];
    for (const path of paths) {
      try {
        const res = await fetch(path, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.version) {
            versionEl.innerText = `v${data.version}`;
            return;
          }
        }
      } catch (err) {
        // Fallback silently to next candidate
      }
    }
  }

  async init() {
    const rootContainer = document.getElementById('app');
    if (!rootContainer) return;

    // Load and render version tag in footer
    await this.loadAppVersion();

    try {
      const user = this.userStorage.getUser();
      this.settingsController = new SettingsSheetController(
        this.featureFlags, this.themeManager, this.settingsManager, user, this.sqliteLedger, this.marketProbeService,
        async () => {
          if (this.analyticsController) await this.analyticsController.render();
          if (this.wealthController) await this.wealthController.render();
        }
      );
      this.settingsController.init();
    } catch (err) {
      console.error('[App] Settings init error:', err);
    }

    try {
      this.appearanceManager.apply();
      this.themeManager.setAppElement(rootContainer);
      this.themeManager.applyTheme();
      this.themeManager.assignSlotColors(Array.from(document.querySelectorAll('.layout-section')));
    } catch (err) {
      console.error('[App] Theme error:', err);
    }

    try {
      const user = this.userStorage.getUser();
      this.headerController = new HeaderController(user, this.appearanceManager, () => {
        if (this.settingsController) this.settingsController.open();
      });
      this.headerController.init();
    } catch (err) {
      console.error('[App] Header error:', err);
    }

    try {
      this.wealthController = new WealthCardController(this.wealthManager);
      this.wealthController.init();
    } catch (err) {
      console.error('[App] Wealth controller error:', err);
    }

    const onDataChanged = async () => {
      if (this.wealthController) await this.wealthController.render();
      if (this.analyticsController) await this.analyticsController.render();
      await this.sqliteLedger.recordDailySnapshot('end');
    };

    try {
      this.bankController = new BankController(this.bankStorage, this.settingsManager, onDataChanged);
      this.bankController.init();
    } catch (err) {
      console.error('[App] Bank controller error:', err);
    }

    try {
      this.stockController = new StockController(this.stockStorage, this.marketProbeService, this.sqliteLedger, onDataChanged);
      this.stockController.init();
    } catch (err) {
      console.error('[App] Stock controller error:', err);
    }

    try {
      this.walletController = new WalletController(this.walletStorage, onDataChanged);
      this.walletController.init();
    } catch (err) {
      console.error('[App] Wallet controller error:', err);
    }

    try {
      this.analyticsController = new AnalyticsController(this.sqliteLedger, this.bankStorage, this.stockStorage);
      await this.analyticsController.init();
    } catch (err) {
      console.error('[App] Analytics error:', err);
    }

    try {
      await this.marketProbeService.init();
    } catch (err) {
      console.error('[App] Market probe error:', err);
    }
  }
}

const app = new App();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => app.init());
} else {
  app.init();
}