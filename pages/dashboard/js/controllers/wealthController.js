/**
 * Total Wealth Card Controller
 * Controls eye mask toggle, interactive multi-horizon switcher (Today, This Month, This Year, All-Time),
 * and renders Invested Capital & Portfolio Growth / Loss metrics.
 */

export class WealthCardController {
  constructor(wealthManager) {
    this.wealthManager = wealthManager;
  }

  getEyeIconSvg(isRevealed) {
    if (isRevealed) {
      return `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
          <line x1="2" y1="2" x2="22" y2="22"></line>
        </svg>
      `;
    } else {
      return `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
          <circle cx="12" cy="12" r="3"></circle>
        </svg>
      `;
    }
  }

  init() {
    const eyeBtn = document.getElementById('wealthEyeToggle');
    if (eyeBtn) {
      eyeBtn.addEventListener('click', async () => {
        this.wealthManager.toggleVisibility();
        await this.render();
      });
    }

    // Bind Horizon Switcher Toggles
    const horizonButtons = document.querySelectorAll('.wealth-horizon-btn');
    horizonButtons.forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const horizon = e.currentTarget.dataset.horizon;
        this.wealthManager.setTimeframe(horizon);
        this.updateActiveHorizonButton();
        await this.render();
      });
    });

    this.updateActiveHorizonButton();
    this.render();
  }

  updateActiveHorizonButton() {
    const active = this.wealthManager.getTimeframe();
    const horizonButtons = document.querySelectorAll('.wealth-horizon-btn');
    horizonButtons.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.horizon === active);
    });
  }

  async render() {
    const eyeBtn = document.getElementById('wealthEyeToggle');
    const netWorthEl = document.getElementById('wealthValueDisplay');
    const investedEl = document.getElementById('wealthInvestedDisplay');
    const growthEl = document.getElementById('wealthGrowthDisplay');

    const isRevealed = this.wealthManager.getIsRevealed();
    const data = await this.wealthManager.getFormattedDisplay();

    if (eyeBtn) eyeBtn.innerHTML = this.getEyeIconSvg(isRevealed);

    if (netWorthEl) {
      netWorthEl.innerText = data.netWorthText;
      netWorthEl.classList.toggle('wealth-value-masked', data.isMasked);
    }

    if (investedEl) {
      investedEl.innerText = data.investedCapitalText;
      investedEl.classList.toggle('wealth-value-masked', data.isMasked);
    }

    if (growthEl) {
      growthEl.innerText = data.growthText;
      growthEl.className = `wealth-growth-pill ${data.growthStatus}`;
      growthEl.classList.toggle('wealth-value-masked', data.isMasked);
    }
  }
}