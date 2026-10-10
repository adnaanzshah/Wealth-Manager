/**
 * WelcomeDirector
 * Coordinates the one-time welcome splash screen.
 * Uses sessionStorage to prevent intrusive repeats on regular page refreshes.
 */
export class WelcomeDirector {
  constructor(splashSelector = '#welcomeSplash', shellSelector = '#appRoot') {
    this.splashElement = document.querySelector(splashSelector);
    this.shellElement = document.querySelector(shellSelector);
    this.sessionKey = 'wm_welcome_shown';
    this.durationMs = 1800; // Optimal presentation delay for the welcome message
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
      // Immediate bypass: user has already seen it this session
      this.splashElement.classList.add('is-dismissed');
      this.shellElement.classList.remove('is-hidden');
      return;
    }

    // First time in session: run the presentation animation
    setTimeout(() => {
      this.dismiss();
    }, this.durationMs);
  }

  dismiss() {
    this.splashElement.classList.add('is-dismissed');
    this.shellElement.classList.remove('is-hidden');
    this.markAsShown();
  }
}