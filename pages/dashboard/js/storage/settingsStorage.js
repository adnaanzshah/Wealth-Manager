/**
 * Settings & Preferences Storage
 */
export class SettingsManager {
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