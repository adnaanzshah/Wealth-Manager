/**
 * Settings & Diagnostics Orchestrator - v1.5
 * Architecture: Object-Oriented Programming (OOP)
 * Owns Settings Modal, Developer Tools (File Checker + Live Stock Verifier),
 * Historical Reset Modal, and Ticker Database Explorer.
 */

export class SettingsSheetController {
  constructor(featureFlags, themeManager, settingsManager, user, sqliteLedger, marketProbeService, onDataReset) {
    this.featureFlags = featureFlags;
    this.themeManager = themeManager;
    this.settingsManager = settingsManager;
    this.user = user;
    this.sqliteLedger = sqliteLedger;
    this.marketProbeService = marketProbeService;
    this.onDataReset = onDataReset;

    this.settingsBackdrop = document.getElementById('settingsBackdrop');
    this.toolsBackdrop = document.getElementById('developerToolsBackdrop');
    this.resetBackdrop = document.getElementById('resetStatsBackdrop');
    this.tickerDbBackdrop = document.getElementById('tickerDbBackdrop');

    this.diagnosticRegistry = {
      "Core & Entrypoint": [
        { name: "app.js", path: "./js/app.js" },
        { name: "config.js", path: "./js/config.js" },
        { name: "helpers.js", path: "./js/helpers.js" }
      ],
      "Storage Models": [
        { name: "userStorage.js", path: "./js/storage/userStorage.js" },
        { name: "bankStorage.js", path: "./js/storage/bankStorage.js" },
        { name: "stockStorage.js", path: "./js/storage/stockStorage.js" },
        { name: "settingsStorage.js", path: "./js/storage/settingsStorage.js" },
        { name: "sqliteLedgerService.js", path: "./js/storage/sqliteLedgerService.js" }
      ],
      "Services & Engines": [
        { name: "marketProbeService.js", path: "./js/services/marketProbeService.js" }
      ],
      "State & Logic Managers": [
        { name: "appearanceManager.js", path: "./js/managers/appearanceManager.js" },
        { name: "themeManager.js", path: "./js/managers/themeManager.js" },
        { name: "wealthManager.js", path: "./js/managers/wealthManager.js" }
      ],
      "UI View Controllers": [
        { name: "headerController.js", path: "./js/controllers/headerController.js" },
        { name: "wealthController.js", path: "./js/controllers/wealthController.js" },
        { name: "bankController.js", path: "./js/controllers/bankController.js" },
        { name: "stockController.js", path: "./js/controllers/stockController.js" },
        { name: "analyticsController.js", path: "./js/controllers/analyticsController.js" },
        { name: "settingsController.js", path: "./js/controllers/settingsController.js" }
      ],
      "Stylesheets (CSS Modules)": [
        { name: "base.css", path: "./css/base.css", isCss: true },
        { name: "header.css", path: "./css/header.css", isCss: true },
        { name: "wealth.css", path: "./css/wealth.css", isCss: true },
        { name: "carousel.css", path: "./css/carousel.css", isCss: true },
        { name: "analytics.css", path: "./css/analytics.css", isCss: true },
        { name: "upcoming.css", path: "./css/upcoming.css", isCss: true },
        { name: "footer.css", path: "./css/footer.css", isCss: true },
        { name: "modals.css", path: "./css/modals.css", isCss: true }
      ]
    };
  }

  init() {
    const triggerBtn = document.getElementById('iosSettingsTrigger');
    const closeBtn = document.getElementById('closeIosSheetBtn');
    const debugToggle = document.getElementById('iosDebugToggle');
    const logosToggle = document.getElementById('iosBankLogosToggle');
    const nameEl = document.getElementById('sheetUserName');
    const emailEl = document.getElementById('sheetUserEmail');

    const openToolsBtn = document.getElementById('openDevToolsBtn');
    const closeToolsBtn = document.getElementById('closeDevToolsBtn');
    const refreshFilesBtn = document.getElementById('refreshFileDiagnosticsBtn');
    const verifyStockBtn = document.getElementById('executeStockCheckBtn');

    const openResetBtn = document.getElementById('openResetStatsBtn');
    const closeResetBtn = document.getElementById('closeResetStatsBtn');
    const confirmResetBtn = document.getElementById('confirmPeriodResetBtn');

    const openTickerDbBtn = document.getElementById('openTickerDbBtn');
    const closeTickerDbBtn = document.getElementById('closeTickerDbBtn');
    const addCustomMappingBtn = document.getElementById('addCustomMappingBtn');

    if (triggerBtn) {
      triggerBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.open();
      });
    }

    if (nameEl) nameEl.innerText = this.user.name;
    if (emailEl) emailEl.innerText = this.user.email;

    if (logosToggle) {
      logosToggle.checked = this.settingsManager.getUseOfficialLogos();
      logosToggle.addEventListener('change', (e) => {
        this.settingsManager.setUseOfficialLogos(e.target.checked);
      });
    }

    if (debugToggle) {
      debugToggle.checked = this.themeManager.isDebugging();
      debugToggle.addEventListener('change', (e) => {
        this.themeManager.setStatus(e.target.checked ? 'debugging' : 'normal');
      });
    }

    if (closeBtn) closeBtn.addEventListener('click', () => this.close());
    if (this.settingsBackdrop) {
      this.settingsBackdrop.addEventListener('click', (e) => {
        if (e.target === this.settingsBackdrop) this.close();
      });
    }

    // 1. Developer Tools (File Integrity + Live Stock Verifier)
    if (openToolsBtn) {
      openToolsBtn.addEventListener('click', () => {
        this.close();
        if (this.toolsBackdrop) {
          this.toolsBackdrop.classList.add('open');
          this.renderFileDiagnostics();
        }
      });
    }

    if (closeToolsBtn) {
      closeToolsBtn.addEventListener('click', () => {
        if (this.toolsBackdrop) this.toolsBackdrop.classList.remove('open');
        this.open();
      });
    }

    if (refreshFilesBtn) {
      refreshFilesBtn.addEventListener('click', () => this.renderFileDiagnostics());
    }

    if (verifyStockBtn) {
      verifyStockBtn.addEventListener('click', () => this.executeStockVerificationProbe());
    }

    // 2. Timeline Stats Reset Modal
    if (openResetBtn) {
      openResetBtn.addEventListener('click', () => {
        this.close();
        if (this.resetBackdrop) this.resetBackdrop.classList.add('open');
      });
    }

    if (closeResetBtn) {
      closeResetBtn.addEventListener('click', () => {
        if (this.resetBackdrop) this.resetBackdrop.classList.remove('open');
        this.open();
      });
    }

    if (confirmResetBtn) {
      confirmResetBtn.addEventListener('click', async () => {
        const select = document.getElementById('resetPeriodSelector');
        const period = select ? select.value : 'current_month';
        const deletedCount = await this.sqliteLedger.resetSnapshotsForPeriod(period);
        alert(`Purged ${deletedCount} historical snapshots.`);
        if (this.resetBackdrop) this.resetBackdrop.classList.remove('open');
        if (typeof this.onDataReset === 'function') this.onDataReset();
      });
    }

    // 3. Ticker Database Explorer
    if (openTickerDbBtn) {
      openTickerDbBtn.addEventListener('click', async () => {
        this.close();
        if (this.tickerDbBackdrop) {
          this.tickerDbBackdrop.classList.add('open');
          await this.renderTickerDbRows();
        }
      });
    }

    if (closeTickerDbBtn) {
      closeTickerDbBtn.addEventListener('click', () => {
        if (this.tickerDbBackdrop) this.tickerDbBackdrop.classList.remove('open');
        this.open();
      });
    }

    if (addCustomMappingBtn) {
      addCustomMappingBtn.addEventListener('click', async () => {
        const aliasInput = document.getElementById('customAliasInput');
        const symbolInput = document.getElementById('customSymbolInput');
        if (aliasInput && symbolInput && aliasInput.value.trim() && symbolInput.value.trim()) {
          await this.sqliteLedger.saveTickerMapping(aliasInput.value.trim(), symbolInput.value.trim());
          aliasInput.value = '';
          symbolInput.value = '';
          await this.renderTickerDbRows();
        }
      });
    }
  }

  async testModule(item) {
    if (item.isCss) {
      try {
        const res = await fetch(item.path);
        return { name: item.name, ok: res.ok, status: res.ok ? "OK" : "404" };
      } catch (err) {
        return { name: item.name, ok: false, status: "ERR" };
      }
    }
    try {
      await import(item.path + "?t=" + Date.now());
      return { name: item.name, ok: true, status: "OK" };
    } catch (err) {
      return { name: item.name, ok: false, status: "FAIL" };
    }
  }

  async renderFileDiagnostics() {
    const container = document.getElementById('devFileDiagnosticsList');
    if (!container) return;

    container.innerHTML = '<div style="padding: 14px; opacity: 0.6; font-size: 13px; text-align: center;">Scanning files...</div>';

    const categories = Object.keys(this.diagnosticRegistry);
    const allChecks = [];

    categories.forEach(cat => {
      this.diagnosticRegistry[cat].forEach(item => {
        allChecks.push(this.testModule(item).then(res => ({ category: cat, result: res })));
      });
    });

    const completed = await Promise.all(allChecks);
    container.innerHTML = '';

    categories.forEach(cat => {
      const items = completed.filter(c => c.category === cat);
      const section = document.createElement('div');
      section.className = 'ios-inset-group diag-category-group';

      const header = document.createElement('div');
      header.className = 'diag-group-header';
      header.innerText = cat;
      section.appendChild(header);

      items.forEach(entry => {
        const row = document.createElement('div');
        row.className = 'ios-cell diag-item-row';
        const isOk = entry.result.ok;
        row.innerHTML = `
          <div class="diag-item-left">
            <span class="diag-status-icon">${isOk ? '🟢' : '🔴'}</span>
            <span class="diag-file-name">${entry.result.name}</span>
          </div>
          <span class="diag-status-pill ${isOk ? 'diag-status-ok' : 'diag-status-error'}">${entry.result.status}</span>
        `;
        section.appendChild(row);
      });

      container.appendChild(section);
    });
  }

  async executeStockVerificationProbe() {
    const input = document.getElementById('testStockTickerInput');
    const output = document.getElementById('testStockOutputBox');
    if (!input || !output) return;

    const raw = input.value.trim().toUpperCase();
    if (!raw) {
      output.innerHTML = '<span style="color:#ff3b30;">Please enter a stock name or ticker (e.g. IOC, SJVN.NS).</span>';
      return;
    }

    const targetSymbol = raw.includes('.') ? raw : `${raw}.NS`;
    output.innerHTML = `<span style="opacity:0.6;">Contacting live proxy for <strong>${targetSymbol}</strong>...</span>`;

    const quote = await this.marketProbeService.fetchLiveQuote(targetSymbol);

    if (quote && quote.valid) {
      output.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
          <strong style="color:#34c759; font-size:14px;">✓ ${quote.symbol} Verified</strong>
          <span style="font-size:11px; opacity:0.6;">${quote.currency}</span>
        </div>
        <div style="font-size:20px; font-weight:800; font-variant-numeric:tabular-nums; margin:4px 0;">
          ₹${quote.price.toFixed(2)}
        </div>
        <div style="font-size:12px; font-weight:600; color:${quote.dayChange >= 0 ? '#34c759' : '#ff3b30'};">
          Day Change: ${quote.dayChange >= 0 ? '+' : ''}₹${quote.dayChange} (${quote.dayChangePercent}%)
        </div>
      `;
    } else {
      output.innerHTML = `
        <div style="color:#ff3b30; font-weight:700; margin-bottom:4px;">✗ Failed to pull price for ${targetSymbol}</div>
        <div style="font-size:11.5px; opacity:0.7;">Check that the symbol is exact on Yahoo Finance (e.g. IOC.NS or ASHOKA.NS).</div>
      `;
    }
  }

  async renderTickerDbRows() {
    const listEl = document.getElementById('tickerDbList');
    if (!listEl) return;

    const entries = await this.sqliteLedger.getAllTickerMappings();
    listEl.innerHTML = '';

    if (entries.length === 0) {
      listEl.innerHTML = '<div style="padding:16px; opacity:0.5; font-size:13px; text-align:center;">No stored mappings.</div>';
      return;
    }

    entries.forEach(item => {
      const row = document.createElement('div');
      row.className = 'ios-cell';
      row.innerHTML = `
        <div>
          <div class="ios-cell-label" style="font-family:monospace;">${item.inputAlias}</div>
          <div class="ios-cell-sub">Maps to: ${item.exchangeSymbol}</div>
        </div>
        <span class="diag-status-pill diag-status-ok">SAVED</span>
      `;
      listEl.appendChild(row);
    });
  }

  open() {
    if (this.settingsBackdrop) this.settingsBackdrop.classList.add('open');
  }

  close() {
    if (this.settingsBackdrop) this.settingsBackdrop.classList.remove('open');
  }
}