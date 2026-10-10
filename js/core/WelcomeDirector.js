/**
 * WelcomeDirector
 * Coordinates the one-time welcome splash screen.
 * Uses sessionStorage to prevent repeats across page refreshes.
 */
export class WelcomeDirector {
  constructor(splashSelector = '#welcomeSplash', shellSelector = '#appRoot') {
    this.splashElement = document.querySelector(splashSelector);
    this.shellElement = document.querySelector(shellSelector);
    this.sessionKey = 'wm_welcome_shown';
    this.durationMs = 1500;
  }

  hasShownInSession() {
    return sessionStorage.getItem(this.sessionKey) === 'true';
  }

  markAsShown() {
    sessionStorage.setItem(this.sessionKey, 'true');
  }

  playOrBypass() {
    if (!this.splashElement || !this.shellElement) return;

    if (this.hasShownInSession()) {
      // Immediate skip without animation
      this.splashElement.classList.add('is-dismissed');
      this.shellElement.classList.remove('is-hidden');
      return;
    }

    // First time in session: run animation, then dismiss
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