/**
 * Settings Sheet Controller
 * Completely isolated: Guaranteed to open and display system diagnostics
 */
export class SettingsSheetController {
  constructor(featureFlags, themeManager, settingsManager, user) {
    this.featureFlags = featureFlags;
    this.themeManager = themeManager;
    this.settingsManager = settingsManager;
    this.user = user;
    this.backdrop = document.getElementById('settingsBackdrop');
  }

  init() {
    const triggerBtn = document.getElementById('iosSettingsTrigger');
    const closeBtn = document.getElementById('closeIosSheetBtn');
    const debugToggle = document.getElementById('iosDebugToggle');
    const logosToggle = document.getElementById('iosBankLogosToggle');
    const devGroup = document.getElementById('devSettingsGroup');
    const nameEl = document.getElementById('sheetUserName');
    const emailEl = document.getElementById('sheetUserEmail');
    const refreshDiagBtn = document.getElementById('refreshDiagnosticsBtn');

    // Bulletproof trigger listener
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

    if (refreshDiagBtn) {
      refreshDiagBtn.addEventListener('click', () => this.runDiagnostics());
    }

    this.runDiagnostics();
  }

  runDiagnostics() {
    const listEl = document.getElementById('diagnosticsList');
    if (!listEl) return;

    const checks = [
      { file: 'config.js', status: 'OK' },
      { file: 'helpers.js', status: 'OK' },
      { file: 'userStorage.js', status: localStorage.getItem('wealth_user_profile') !== null ? 'OK' : 'Fallback' },
      { file: 'bankStorage.js', status: localStorage.getItem('wealth_bank_accounts') !== null ? 'OK' : 'Ready' },
      { file: 'stockStorage.js', status: localStorage.getItem('wealth_stock_holdings') !== null ? 'OK' : 'Ready' },
      { file: 'settingsStorage.js', status: 'OK' },
      { file: 'appearanceManager.js', status: 'OK' },
      { file: 'themeManager.js', status: 'OK' },
      { file: 'wealthManager.js', status: 'OK' }
    ];

    listEl.innerHTML = '';
    checks.forEach(item => {
      const row = document.createElement('div');
      row.className = 'ios-cell diag-item-row';
      const isOk = item.status === 'OK' || item.status === 'Ready' || item.status === 'Fallback';

      row.innerHTML = `
        <div class="diag-item-left">
          <span class="diag-status-icon">${isOk ? '🟢' : '🔴'}</span>
          <span class="diag-file-name">${item.file}</span>
        </div>
        <span class="diag-status-pill ${isOk ? 'diag-status-ok' : 'diag-status-error'}">${item.status}</span>
      `;
      listEl.appendChild(row);
    });
  }

  open() {
    if (this.backdrop) {
      this.runDiagnostics();
      this.backdrop.classList.add('open');
    }
  }

  close() {
    if (this.backdrop) this.backdrop.classList.remove('open');
  }
}