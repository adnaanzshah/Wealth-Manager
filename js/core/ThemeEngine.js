/**
 * ThemeEngine
 * Handles dark/light modes, user overrides, and system theme observers.
 */
export class ThemeEngine {
  constructor(storageKey = 'wm_theme_preference') {
    this.storageKey = storageKey;
    this.root = document.documentElement;
    this.currentTheme = this.resolveInitialTheme();
    this.applyTheme(this.currentTheme);
    this.listenToSystemChanges();
  }

  resolveInitialTheme() {
    const saved = localStorage.getItem(this.storageKey);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    return systemPrefersDark ? 'dark' : 'light';
  }

  applyTheme(theme) {
    this.currentTheme = theme;
    this.root.setAttribute('data-theme', theme);
    localStorage.setItem(this.storageKey, theme);
  }

  toggleTheme() {
    const nextTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
    this.applyTheme(nextTheme);
    return nextTheme;
  }

  listenToSystemChanges() {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      if (!localStorage.getItem(this.storageKey)) {
        this.applyTheme(e.matches ? 'dark' : 'light');
      }
    });
  }
}