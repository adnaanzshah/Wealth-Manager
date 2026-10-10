import { ThemeEngine } from './core/ThemeEngine.js';
import { WelcomeDirector } from './core/WelcomeDirector.js';
import { SettingsModal } from './core/SettingsModal.js';
import { GreetingEngine } from './core/GreetingEngine.js';
import { UpdateClient } from './core/UpdateClient.js';

class App {
  constructor() {
    this.themeEngine = new ThemeEngine();
    this.welcomeDirector = new WelcomeDirector();
    this.settingsModal = new SettingsModal();
    this.greetingEngine = new GreetingEngine();
    this.updateClient = new UpdateClient();
  }

  init() {
    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        this.themeEngine.toggleTheme();
      });
    }

    this.welcomeDirector.playOrBypass();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  app.init();
});