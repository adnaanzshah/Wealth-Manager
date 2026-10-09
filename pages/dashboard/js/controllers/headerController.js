import { GreetingHelper } from '../helpers.js';

export class HeaderController {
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