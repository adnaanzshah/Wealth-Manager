/**
 * iOS Analytics & Insights Controller
 * Renders vector Liquid Glass Bar Graphs, Allocation Pie Charts,
 * and quantitative financial health diagnostics.
 */

export class AnalyticsController {
  constructor(ledgerService, bankStorage, stockStorage) {
    this.ledgerService = ledgerService;
    this.bankStorage = bankStorage;
    this.stockStorage = stockStorage;
    this.activeTimeframe = 'days'; // 'days' | 'months' | 'years'
  }

  init() {
    this.ledgerService.ensureSeedData();
    this.bindControls();
    this.render();
  }

  bindControls() {
    const segButtons = document.querySelectorAll('.analytics-seg-btn');
    segButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        segButtons.forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this.activeTimeframe = e.currentTarget.dataset.timeframe;
        this.render();
      });
    });
  }

  render() {
    this.renderBarComparisonChart();
    this.renderAllocationPieChart();
    this.renderFinancialInsights();
  }

  /**
   * Bar graph fulfilling exact multi-tier specifications:
   * - Days: 1st of prev month vs Last of prev month vs each day of current month
   * - Months: 1st of month vs Last of month across year
   * - Years: 1st Jan vs 31st Dec across years
   */
  renderBarComparisonChart() {
    const chartContainer = document.getElementById('analyticsBarChart');
    if (!chartContainer) return;

    const ledger = this.ledgerService.getLedger();
    let dataPoints = [];

    if (this.activeTimeframe === 'years') {
      // 1st Jan vs 31st Dec of previous years up to current year
      dataPoints = ledger.snapshots.filter(s => s.month === 1 && s.day === 1 || s.month === 12 && s.day === 31);
      if (dataPoints.length === 0) dataPoints = ledger.snapshots.slice(-6);
    } else if (this.activeTimeframe === 'months') {
      // 1st of month vs End of month
      const now = new Date();
      dataPoints = ledger.snapshots.filter(s => s.year === now.getFullYear() && (s.day === 1 || s.day >= 28));
    } else {
      // Days: 1st of prev month, last of prev month, then every day of this month
      const now = new Date();
      const currentMonth = now.getMonth() + 1;
      dataPoints = ledger.snapshots.filter(s => s.month === currentMonth || (s.month === currentMonth - 1 && (s.day === 1 || s.day >= 28)));
    }

    if (dataPoints.length === 0) {
      chartContainer.innerHTML = '<div class="chart-empty-text">No recorded snapshots available for this view.</div>';
      return;
    }

    const maxVal = Math.max(...dataPoints.map(d => d.totalWealth), 1000);
    const minVal = Math.min(...dataPoints.map(d => d.totalWealth), 0);
    const range = maxVal - minVal || 1;

    let barsHtml = dataPoints.map(d => {
      const heightPercent = Math.max(12, Math.round(((d.totalWealth - minVal) / range) * 82));
      const formattedLabel = `${d.day}/${d.month}`;
      const formattedAmount = `₹${(d.totalWealth / 1000).toFixed(0)}k`;

      return `
        <div class="chart-bar-column">
          <span class="bar-tooltip-val">${formattedAmount}</span>
          <div class="chart-bar-fill" style="height: ${heightPercent}%;"></div>
          <span class="bar-x-label">${formattedLabel}</span>
        </div>
      `;
    }).join('');

    chartContainer.innerHTML = `
      <div class="bar-chart-track">
        ${barsHtml}
      </div>
    `;
  }

  /**
   * SVG Pie Chart for Bank Cash vs Stock Allocation
   */
  renderAllocationPieChart() {
    const pieContainer = document.getElementById('analyticsPieChart');
    if (!pieContainer) return;

    const banks = this.bankStorage.getBanks();
    const stocks = this.stockStorage.getStocks();

    let bankTotal = 0;
    banks.forEach(b => { if (b.balance) bankTotal += Number(b.balance); });

    let stockTotal = 0;
    stocks.forEach(s => {
      const p = s.ltp || s.buyingPrice;
      stockTotal += Number(p) * Number(s.quantity);
    });

    const grandTotal = bankTotal + stockTotal || 1;
    const bankPercent = Math.round((bankTotal / grandTotal) * 100);
    const stockPercent = 100 - bankPercent;

    // SVG stroke-dasharray math on 100-circumference circle (radius = 15.9155)
    const bankDash = `${bankPercent} ${100 - bankPercent}`;
    const stockDash = `${stockPercent} ${100 - stockPercent}`;

    pieContainer.innerHTML = `
      <div class="pie-chart-wrapper">
        <svg viewBox="0 0 42 42" class="pie-svg">
          <circle class="pie-hole" cx="21" cy="21" r="15.9155" fill="transparent"></circle>
          <circle class="pie-segment segment-bank" cx="21" cy="21" r="15.9155" fill="transparent"
                  stroke-dasharray="${bankDash}" stroke-dashoffset="25"></circle>
          <circle class="pie-segment segment-stock" cx="21" cy="21" r="15.9155" fill="transparent"
                  stroke-dasharray="${stockDash}" stroke-dashoffset="${25 - bankPercent}"></circle>
        </svg>
        <div class="pie-legend">
          <div class="legend-row">
            <span class="legend-dot dot-bank"></span>
            <span class="legend-title">Bank Deposits</span>
            <span class="legend-val">${bankPercent}%</span>
          </div>
          <div class="legend-row">
            <span class="legend-dot dot-stock"></span>
            <span class="legend-title">Stock Equities</span>
            <span class="legend-val">${stockPercent}%</span>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Quantitative Financial Insights & Smart Advisory
   */
  renderFinancialInsights() {
    const insightsContainer = document.getElementById('analyticsInsights');
    if (!insightsContainer) return;

    const banks = this.bankStorage.getBanks();
    const stocks = this.stockStorage.getStocks();

    let bankTotal = 0;
    banks.forEach(b => { if (b.balance) bankTotal += Number(b.balance); });

    let totalInvestment = 0;
    let currentStockVal = 0;

    stocks.forEach(s => {
      totalInvestment += Number(s.buyingPrice) * Number(s.quantity);
      const ltp = s.ltp || s.buyingPrice;
      currentStockVal += Number(ltp) * Number(s.quantity);
    });

    const netWorth = bankTotal + currentStockVal;
    const stockGain = currentStockVal - totalInvestment;
    const stockGainPercent = totalInvestment > 0 ? ((stockGain / totalInvestment) * 100).toFixed(1) : 0;

    let healthStatus = 'Balanced';
    let advisoryNote = 'Healthy distribution between liquid savings and risk equity.';

    if (netWorth > 0 && (bankTotal / netWorth) > 0.75) {
      healthStatus = 'Heavy Liquid Cash';
      advisoryNote = 'Consider deploying excess cash into systematic equity or fixed income to counter inflation.';
    } else if (netWorth > 0 && (currentStockVal / netWorth) > 0.8) {
      healthStatus = 'High Equity Exposure';
      advisoryNote = 'Maintain at least 3 to 6 months of liquid emergency funds in your verified bank accounts.';
    }

    insightsContainer.innerHTML = `
      <div class="insight-metric-card">
        <div class="insight-header">
          <span class="insight-badge">${healthStatus}</span>
          <span class="insight-delta ${stockGain >= 0 ? 'delta-positive' : 'delta-negative'}">
            ${stockGain >= 0 ? '+' : ''}${stockGainPercent}% Equities
          </span>
        </div>
        <p class="insight-text">${advisoryNote}</p>
      </div>
    `;
  }
}