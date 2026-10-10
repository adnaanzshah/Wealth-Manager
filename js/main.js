import { ThemeEngine } from './core/ThemeEngine.js';
import { WelcomeDirector } from './core/WelcomeDirector.js';

/**
 * Application Bootstrap
 */
class App {
  constructor() {
    this.themeEngine = new ThemeEngine();
    this.welcomeDirector = new WelcomeDirector();
  }

  init() {
    // 1. Initialize theme switcher UI event
    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        this.themeEngine.toggleTheme();
      });
    }

    // 2. Run the one-time welcome sequence
    this.welcomeDirector.playOrBypass();
  }
}

// Instantiate on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  app.init();
});