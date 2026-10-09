import { StockBrandHelper } from '../helpers.js';

export class StockController {
  constructor(stockStorage, onDataChanged) {
    this.stockStorage = stockStorage;
    this.onDataChanged = onDataChanged;
    this.activeEditId = null;

    this.container = document.getElementById('stockListContainer');
    this.dotsContainer = document.getElementById('stockCarouselDots');
    this.badgeEl = document.getElementById('stockCountBadge');
    this.modalBackdrop = document.getElementById('addStockBackdrop');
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
    const openBtn = document.getElementById('openAddStockModalBtn');
    const cancelBtn = document.getElementById('cancelAddStockBtn');
    const confirmBtn = document.getElementById('confirmAddStockBtn');

    if (openBtn) openBtn.addEventListener('click', () => this.openAddModal());
    if (cancelBtn) cancelBtn.addEventListener('click', () => this.closeAddModal());
    if (confirmBtn) confirmBtn.addEventListener('click', () => this.handleAddSubmit());

    if (this.modalBackdrop) {
      this.modalBackdrop.addEventListener('click', (e) => {
        if (e.target === this.modalBackdrop) this.closeAddModal();
      });
    }

    if (this.container) {
      this.container.addEventListener('scroll', () => this.updateActiveDot());
    }

    this.render();
  }

  openAddModal() {
    const nameInput = document.getElementById('newStockNameInput');
    const priceInput = document.getElementById('newStockBuyingPriceInput');
    const qtyInput = document.getElementById('newStockQuantityInput');

    if (nameInput) nameInput.value = '';
    if (priceInput) priceInput.value = '';
    if (qtyInput) qtyInput.value = '';

    if (this.modalBackdrop) this.modalBackdrop.classList.add('open');
    if (nameInput) nameInput.focus();
  }

  closeAddModal() {
    if (this.modalBackdrop) this.modalBackdrop.classList.remove('open');
  }

  handleAddSubmit() {
    const nameInput = document.getElementById('newStockNameInput');
    const priceInput = document.getElementById('newStockBuyingPriceInput');
    const qtyInput = document.getElementById('newStockQuantityInput');

    const name = nameInput ? nameInput.value.trim() : '';
    const price = priceInput ? priceInput.value.trim() : '';
    const qty = qtyInput ? qtyInput.value.trim() : '';

    const res = this.stockStorage.addStock(name, price, qty);
    if (!res.success) {
      alert(res.error);
      return;
    }

    this.closeAddModal();
    this.render();
    if (typeof this.onDataChanged === 'function') this.onDataChanged();
  }

  toggleStockEye(id) {
    this.stockStorage.toggleStockVisibility(id);
    this.render();
  }

  startEdit(id) {
    this.activeEditId = id;
    this.render();
  }

  cancelEdit() {
    this.activeEditId = null;
    this.render();
  }

  saveEdit(id) {
    const priceInput = document.getElementById(`inlineStockPrice_${id}`);
    const qtyInput = document.getElementById(`inlineStockQty_${id}`);

    if (!priceInput || !qtyInput) return;

    const pVal = priceInput.value.trim();
    const qVal = qtyInput.value.trim();

    const price = parseFloat(pVal);
    const qty = parseFloat(qVal);

    if (isNaN(price) || price < 0) {
      alert('Please enter a valid buying price.');
      return;
    }
    if (isNaN(qty) || qty <= 0) {
      alert('Please enter a valid number of shares.');
      return;
    }

    this.stockStorage.updateStock(id, price, qty);
    this.activeEditId = null;
    this.render();
    if (typeof this.onDataChanged === 'function') this.onDataChanged();
  }

  updateActiveDot() {
    if (!this.container || !this.dotsContainer) return;
    const cards = this.container.querySelectorAll('.carousel-snap-card');
    if (cards.length <= 1) return;

    const scrollLeft = this.container.scrollLeft;
    const cardWidth = cards[0].offsetWidth + 14;
    const activeIndex = Math.round(scrollLeft / cardWidth);

    const dots = this.dotsContainer.querySelectorAll('.carousel-dot');
    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === activeIndex);
    });
  }

  renderDots(count) {
    if (!this.dotsContainer) return;
    this.dotsContainer.innerHTML = '';
    if (count <= 1) return;

    for (let i = 0; i < count; i++) {
      const dot = document.createElement('div');
      dot.className = `carousel-dot ${i === 0 ? 'active' : ''}`;
      this.dotsContainer.appendChild(dot);
    }
  }

  render() {
    const stocks = this.stockStorage.getStocks();
    if (this.badgeEl) this.badgeEl.innerText = stocks.length;

    if (!this.container) return;
    this.container.innerHTML = '';
    this.renderDots(stocks.length);

    if (stocks.length === 0) {
      const placeholder = document.createElement('div');
      placeholder.className = 'empty-state-card';
      placeholder.innerHTML = `
        <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
        </svg>
        <span class="empty-headline">No Stocks Added</span>
        <span class="empty-subtext">Add company shares with buying price and quantity to track live LTP performance.</span>
      `;
      this.container.appendChild(placeholder);
      return;
    }

    stocks.forEach(stock => {
      const card = document.createElement('div');
      card.className = 'carousel-snap-card';

      const badgeHtml = StockBrandHelper.getStockBadge(stock.name);
      const isStockRevealed = Boolean(stock.isRevealed);
      
      const currentLTP = stock.ltp || stock.buyingPrice;
      const totalHoldingVal = currentLTP * (stock.quantity || 0);
      const pnl = (currentLTP - stock.buyingPrice) * stock.quantity;
      const pnlPercent = stock.buyingPrice > 0 ? ((currentLTP - stock.buyingPrice) / stock.buyingPrice * 100).toFixed(1) : 0;

      let valueDisplay = '';
      if (!isStockRevealed) {
        valueDisplay = '<span class="card-primary-val masked">••••••••</span>';
      } else {
        valueDisplay = `<span class="card-primary-val">₹${totalHoldingVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>`;
      }

      const isEditing = this.activeEditId === stock.id;

      let bodySectionHtml = '';
      if (isEditing) {
        bodySectionHtml = `
          <div class="card-inline-edit-box">
            <span class="meta-label-dim">Edit Buy Price & Shares</span>
            <div class="card-inline-inputs-row">
              <input type="number" id="inlineStockPrice_${stock.id}" class="card-inline-input" placeholder="Buy Price (₹)" step="any" min="0" value="${stock.buyingPrice}">
              <input type="number" id="inlineStockQty_${stock.id}" class="card-inline-input" placeholder="Shares" step="any" min="1" value="${stock.quantity}">
            </div>
            <div class="card-inline-actions">
              <button class="card-icon-action-btn btn-confirm-tick" id="btnStockSave_${stock.id}" aria-label="Confirm">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              </button>
              <button class="card-icon-action-btn" id="btnStockCancel_${stock.id}" aria-label="Cancel">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </div>
        `;
      } else {
        bodySectionHtml = `
          <div class="card-body-metrics-row">
            <span class="meta-label-dim">Current Market Value (LTP: ₹${currentLTP.toFixed(2)})</span>
            ${valueDisplay}
            <div class="stock-sub-metrics">
              <span class="stock-metric-pill">Buy: <strong>₹${stock.buyingPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></span>
              <span class="stock-metric-pill">Qty: <strong>${stock.quantity}</strong></span>
              <span class="stock-metric-pill ${pnl >= 0 ? 'delta-positive' : 'delta-negative'}">
                <strong>${pnl >= 0 ? '+' : ''}${pnlPercent}%</strong>
              </span>
            </div>
          </div>
        `;
      }

      card.innerHTML = `
        <div class="card-top-header">
          <div class="card-brand-group">
            <div class="brand-badge-box">
              ${badgeHtml}
            </div>
            <span class="card-brand-title">${stock.name}</span>
          </div>

          <div class="card-header-actions">
            <button class="card-icon-action-btn" id="btnStockEye_${stock.id}" aria-label="Toggle Stock Visibility">
              ${this.getEyeIconSvg(isStockRevealed)}
            </button>
            <button class="card-icon-action-btn" id="btnStockEdit_${stock.id}" aria-label="Edit Stock">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 20h9"></path>
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
              </svg>
            </button>
          </div>
        </div>

        ${bodySectionHtml}
      `;

      this.container.appendChild(card);

      const eyeBtn = card.querySelector(`#btnStockEye_${stock.id}`);
      if (eyeBtn) {
        eyeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleStockEye(stock.id);
        });
      }

      if (isEditing) {
        const saveBtn = card.querySelector(`#btnStockSave_${stock.id}`);
        const cancelBtn = card.querySelector(`#btnStockCancel_${stock.id}`);
        if (saveBtn) saveBtn.addEventListener('click', () => this.saveEdit(stock.id));
        if (cancelBtn) cancelBtn.addEventListener('click', () => this.cancelEdit());
      } else {
        const editBtn = card.querySelector(`#btnStockEdit_${stock.id}`);
        if (editBtn) {
          editBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.startEdit(stock.id);
          });
        }
      }
    });
  }
}