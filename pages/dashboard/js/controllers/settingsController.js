/**
 * Settings Sheet Controller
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
  }

  open() {
    if (this.backdrop) this.backdrop.classList.add('open');
  }

  close() {
    if (this.backdrop) this.backdrop.classList.remove('open');
  }
}