/**
 * Light / Dark Appearance Controller
 */
export class AppearanceManager {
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