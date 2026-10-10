export class SettingsModal {
  constructor() {
    this.backdrop = document.getElementById('settingsBackdrop');
    this.openBtn = document.getElementById('settingsBtn');
    this.closeBtn = document.getElementById('closeSettingsBtn');
    this.splashSwitch = document.getElementById('splashDebugSwitch');
    this.debugKey = 'wm_debug_splash_mode';

    this.init();
  }

  init() {
    if (!this.backdrop || !this.openBtn || !this.closeBtn || !this.splashSwitch) return;

    this.splashSwitch.checked = localStorage.getItem(this.debugKey) === 'true';

    this.openBtn.addEventListener('click', () => this.open());
    this.closeBtn.addEventListener('click', () => this.close());
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.close();
    });

    this.splashSwitch.addEventListener('change', (e) => {
      localStorage.setItem(this.debugKey, e.target.checked ? 'true' : 'false');
      if (e.target.checked) {
        sessionStorage.removeItem('wm_welcome_shown');
      }
    });
  }

  open() {
    this.backdrop.classList.remove('is-hidden');
  }

  close() {
    this.backdrop.classList.add('is-hidden');
  }
}