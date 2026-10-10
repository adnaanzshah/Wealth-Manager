/**
 * WelcomeDirector
 * Coordinates the one-time welcome splash screen.
 */
export class WelcomeDirector {
  constructor(splashSelector = '#welcomeSplash', shellSelector = '#appRoot') {
    this.splashElement = document.querySelector(splashSelector);
    this.shellElement = document.querySelector(shellSelector);
    this.sessionKey = 'wm_welcome_shown';
    this.debugKey = 'wm_debug_splash_mode';
    this.durationMs = 1400;
  }

  isDebugActive() {
    return localStorage.getItem(this.debugKey) === 'true';
  }

  hasShownInSession() {
    if (this.isDebugActive()) {
      return false;
    }
    return sessionStorage.getItem(this.sessionKey) === 'true';
  }

  markAsShown() {
    if (!this.isDebugActive()) {
      sessionStorage.setItem(this.sessionKey, 'true');
    }
  }

  playOrBypass() {
    if (!this.splashElement || !this.shellElement) return;

    if (this.hasShownInSession()) {
      this.splashElement.classList.add('is-dismissed');
      this.shellElement.classList.remove('is-hidden');
      return;
    }

    // First time in session (or debug active)
    document.documentElement.classList.remove('splash-bypassed');
    this.splashElement.classList.remove('is-dismissed');

    setTimeout(() => {
      this.dismiss();
    }, this.durationMs);
  }

  dismiss() {
    if (this.splashElement) {
      this.splashElement.classList.add('is-dismissed');
    }
    if (this.shellElement) {
      this.shellElement.classList.remove('is-hidden');
    }
    this.markAsShown();
  }
}