/**
 * UpdateClient
 * Polls backend update status every 15s.
 * Controls the Liquid Glass Update Pill and performs instant update overrides.
 */
export class UpdateClient {
  constructor(pillSelector = '#updatePill') {
    this.pill = document.querySelector(pillSelector);
    this.pollIntervalMs = 15000;
    this.isUpdating = false;

    this.init();
  }

  init() {
    if (!this.pill) return;

    // Attach click handler for immediate override
    this.pill.addEventListener('click', () => this.applyInstantUpdate());

    // Initial check and start 15s polling cycle
    this.checkStatus();
    setInterval(() => this.checkStatus(), this.pollIntervalMs);
  }

  async checkStatus() {
    if (this.isUpdating) return;
    try {
      const res = await fetch('/api/update/status');
      if (!res.ok) return;
      const data = await res.json();

      if (data.update_available) {
        this.pill.classList.remove('is-hidden');
      } else {
        this.pill.classList.add('is-hidden');
      }
    } catch (e) {
      // Offline or network error
    }
  }

  async applyInstantUpdate() {
    if (this.isUpdating) return;
    this.isUpdating = true;

    this.pill.innerHTML = `<span class="pill-sparkle"></span><span class="pill-text">Updating...</span>`;
    this.pill.style.opacity = '0.7';

    try {
      const res = await fetch('/api/update/apply', { method: 'POST' });
      const data = await res.json();

      if (data.success) {
        this.pill.innerHTML = `<span class="pill-sparkle"></span><span class="pill-text">Done! Reloading</span>`;
        setTimeout(() => {
          window.location.reload();
        }, 600);
      } else {
        alert('Update failed: ' + (data.error || 'Unknown error'));
        this.isUpdating = false;
        this.checkStatus();
      }
    } catch (err) {
      alert('Network error while applying update.');
      this.isUpdating = false;
      this.checkStatus();
    }
  }
}