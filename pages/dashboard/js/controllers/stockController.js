import { StockBrandHelper } from '../helpers.js';

export class StockController {
  constructor(stockStorage, marketProbeService, sqliteLedger, onDataChanged) {
    this.stockStorage = stockStorage;
    this.marketProbeService = marketProbeService;
    this.sqliteLedger = sqliteLedger;
    this.onDataChanged = onDataChanged;

    this.activeEditId = null;
    this.expandedCardId = null;

    this.container = document.getElementById('stockListContainer');
    this.dotsContainer = document.getElementById('stockCarouselDots');
    this.badgeEl = document.getElementById('stockCountBadge');
    this.modalBackdrop = document.getElementById('addStockBackdrop');
    this.confirmModalBackdrop = document.getElementById('tickerConfirmBackdrop');

    this.pendingStockPayload = null;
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

    this.bindTickerConfirmationEvents();
    this.render();
  }

  bindTickerConfirmationEvents() {
    const approveBtn = document.getElementById('approveTickerBtn');
    const rejectBtn = document.getElementById('rejectTickerBtn');

    if (approveBtn) {
      approveBtn.addEventListener('click', async () => {
        if (!this.pendingStockPayload) return;
        const { name, symbol, price, qty, orderDate } = this.pendingStockPayload;
        if (this.sqliteLedger) await this.sqliteLedger.saveTickerMapping(name, symbol);
        await this.finalizeStockAddition(name, symbol, price, qty, orderDate);
      });
    }

    if (rejectBtn) {
      rejectBtn.addEventListener('click', async () => {
        if (!this.pendingStockPayload) return;
        const manualInput = document.getElementById('manualTickerCorrectInput');
        const corrected = manualInput && manualInput.value.trim() ? manualInput.value.trim().toUpperCase() : '';

        if (corrected) {
          const finalSymbol = corrected.includes('.') ? corrected : `${corrected}.NS`;
          const { name, price, qty, orderDate } = this.pendingStockPayload;
          if (this.sqliteLedger) await this.sqliteLedger.saveTickerMapping(name, finalSymbol);
          await this.finalizeStockAddition(name, finalSymbol, price, qty, orderDate);
        } else {
          this.closeConfirmModal();
        }
      });
    }
  }

  openAddModal() {
    const nameInput = document.getElementById('newStockNameInput');
    const symbolInput = document.getElementById('newStockSymbolInput');
    const priceInput = document.getElementById('newStockBuyingPriceInput');
    const qtyInput = document.getElementById('newStockQuantityInput');
    const dateInput = document.getElementById('newStockOrderDateInput');

    if (nameInput) nameInput.value = '';
    if (symbolInput) symbolInput.value = '';
    if (priceInput) priceInput.value = '';
    if (qtyInput) qtyInput.value = '';
    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

    if (this.modalBackdrop) this.modalBackdrop.classList.add('open');
    if (nameInput) nameInput.focus();
  }

  closeAddModal() {
    if (this.modalBackdrop) this.modalBackdrop.classList.remove('open');
  }

  closeConfirmModal() {
    if (this.confirmModalBackdrop) this.confirmModalBackdrop.classList.remove('open');
    this.pendingStockPayload = null;
  }

  async handleAddSubmit() {
    const nameInput = document.getElementById('newStockNameInput');
    const symbolInput = document.getElementById('newStockSymbolInput');
    const priceInput = document.getElementById('newStockBuyingPriceInput');
    const qtyInput = document.getElementById('newStockQuantityInput');
    const dateInput = document.getElementById('newStockOrderDateInput');

    const name = nameInput ? nameInput.value.trim() : '';
    const explicitSymbol = symbolInput ? symbolInput.value.trim() : '';
    const price = priceInput ? parseFloat(priceInput.value.trim()) : 0;
    const qty = qtyInput ? parseFloat(qtyInput.value.trim()) : 0;
    const orderDate = dateInput ? dateInput.value.trim() : '';

    if (!name) {
      alert('Please enter a stock name or ticker.');
      return;
    }
    if (isNaN(price) || price <= 0) {
      alert('Please enter a valid buying price.');
      return;
    }
    if (isNaN(qty) || qty <= 0) {
      alert('Please enter a valid number of shares.');
      return;
    }

    const resolution = await this.marketProbeService.resolveTicker(name, explicitSymbol);

    if (explicitSymbol || name.includes('.')) {
      await this.finalizeStockAddition(name, resolution.exchangeSymbol, price, qty, orderDate);
      this.closeAddModal();
      return;
    }

    this.pendingStockPayload = { name, symbol: resolution.exchangeSymbol, price, qty, orderDate };
    this.closeAddModal();
    this.openConfirmModal(name, resolution.exchangeSymbol);
  }

  openConfirmModal(name, resolvedSymbol) {
    const promptEl = document.getElementById('confirmTickerPrompt');
    const manualInput = document.getElementById('manualTickerCorrectInput');

    if (promptEl) {
      promptEl.innerHTML = `Did we identify <strong>${name}</strong> correctly as <strong>${resolvedSymbol}</strong>?`;
    }
    if (manualInput) manualInput.value = resolvedSymbol;

    if (this.confirmModalBackdrop) this.confirmModalBackdrop.classList.add('open');
  }

  async finalizeStockAddition(name, symbol, price, qty, orderDate) {
    const cleanSym = symbol.trim().toUpperCase().replace(/\s+/g, '');
    const res = this.stockStorage.addStock(name, price, qty, cleanSym, orderDate);
    if (!res.success) {
      alert(res.error);
      return;
    }

    this.closeConfirmModal();
    this.render();

    const quote = await this.marketProbeService.fetchLiveQuote(cleanSym);
    if (quote && quote.valid) {
      this.stockStorage.updateStockLTP(
        res.stock.id, 
        quote.price, 
        quote.dayChange, 
        quote.dayChangePercent, 
        true
      );
      this.render();
    }

    if (typeof this.onDataChanged === 'function') this.onDataChanged();
  }

  toggleStockEye(id) {
    this.stockStorage.toggleStockVisibility(id);
    this.render();
  }

  toggleStockViewMode(id) {
    this.stockStorage.toggleStockViewMode(id);
    this.render();
  }

  toggleCardExpansion(id) {
    this.expandedCardId = this.expandedCardId === id ? null : id;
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

  async saveEdit(id) {
    const nameInput = document.getElementById(`inlineStockName_${id}`);
    const priceInput = document.getElementById(`inlineStockPrice_${id}`);
    const qtyInput = document.getElementById(`inlineStockQty_${id}`);
    const symInput = document.getElementById(`inlineStockSym_${id}`);
    const dateInput = document.getElementById(`inlineStockDate_${id}`);

    if (!priceInput || !qtyInput) return;

    const newName = nameInput ? nameInput.value.trim() : '';
    const price = parseFloat(priceInput.value.trim());
    const qty = parseFloat(qtyInput.value.trim());
    const rawSymbol = symInput ? symInput.value.trim().toUpperCase().replace(/\s+/g, '') : null;
    const newDate = dateInput ? dateInput.value.trim() : null;

    if (isNaN(price) || price <= 0 || isNaN(qty) || qty <= 0) {
      alert('Please enter valid numerical values.');
      return;
    }

    const stocks = this.stockStorage.getStocks();
    const target = stocks.find(s => s.id === id);
    if (!target) return;

    if (newName) target.name = newName;
    target.buyingPrice = price;
    target.quantity = qty;
    if (rawSymbol) target.exchangeSymbol = rawSymbol;
    if (newDate) target.orderDate = newDate;

    this.stockStorage.saveStocks(stocks);

    if (rawSymbol && this.sqliteLedger) {
      const aliasName = newName || target.name;
      await this.sqliteLedger.saveTickerMapping(aliasName, rawSymbol);
    }

    this.activeEditId = null;
    this.render();

    const activeSym = rawSymbol || target.exchangeSymbol;
    if (activeSym) {
      const quote = await this.marketProbeService.fetchLiveQuote(activeSym);
      if (quote && quote.valid) {
        this.stockStorage.updateStockLTP(id, quote.price, quote.dayChange, quote.dayChangePercent, true);
        this.render();
      }
    }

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
        <span class="empty-subtext">Add stocks (e.g. SJVN.NS, IOC.NS, ASHOKA.NS) to track live value.</span>
      `;
      this.container.appendChild(placeholder);
      return;
    }

    stocks.forEach(stock => {
      const card = document.createElement('div');
      card.className = 'carousel-snap-card';

      const badgeHtml = StockBrandHelper.getStockBadge(stock.name);
      const isStockRevealed = Boolean(stock.isRevealed);
      
      const hasLiveLTP = stock.ltp !== null && typeof stock.ltp === 'number';
      const effectivePrice = hasLiveLTP ? stock.ltp : stock.buyingPrice;
      const totalInvested = stock.buyingPrice * stock.quantity;
      const currentHoldingVal = effectivePrice * stock.quantity;

      const totalPnl = currentHoldingVal - totalInvested;
      const totalPnlPercent = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;

      const dayPnl = (stock.dayChange || 0) * stock.quantity;
      const dayPnlPercent = stock.dayChangePercent || 0;

      const viewMode = stock.viewMode || 'total';
      const isExpanded = this.expandedCardId === stock.id;
      const isEditing = this.activeEditId === stock.id;

      let valueDisplay = '';
      if (!isStockRevealed) {
        valueDisplay = '<span class="card-primary-val masked">••••••••</span>';
      } else {
        valueDisplay = `<span class="card-primary-val">₹${currentHoldingVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>`;
      }

      let bodySectionHtml = '';
      if (isEditing) {
        bodySectionHtml = `
          <div class="card-inline-edit-box">
            <span class="meta-label-dim">Edit Display Name, Symbol & Order Date</span>
            <div class="card-inline-inputs-row" style="margin-bottom: 6px;">
              <input type="text" id="inlineStockName_${stock.id}" class="card-inline-input" placeholder="Display Name" value="${stock.name}">
              <input type="text" id="inlineStockSym_${stock.id}" class="card-inline-input" placeholder="Yahoo Ticker (e.g. IOC.NS)" value="${stock.exchangeSymbol || ''}">
            </div>
            <div class="card-inline-inputs-row" style="margin-bottom: 6px;">
              <input type="number" id="inlineStockPrice_${stock.id}" class="card-inline-input" placeholder="Buy Price (₹)" step="any" min="0" value="${stock.buyingPrice}">
              <input type="number" id="inlineStockQty_${stock.id}" class="card-inline-input" placeholder="Shares" step="any" min="1" value="${stock.quantity}">
            </div>
            <div class="card-inline-inputs-row">
              <input type="date" id="inlineStockDate_${stock.id}" class="card-inline-input" value="${stock.orderDate || ''}">
            </div>
            <div class="card-inline-actions" style="margin-top: 8px;">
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
        const syncBadge = hasLiveLTP 
          ? `<span class="stock-sync-indicator synced">LTP: ₹${effectivePrice.toFixed(2)}</span>`
          : `<span class="stock-sync-indicator pending">No Live Price</span>`;

        let conditionText = '';
        let isPositive = false;

        if (viewMode === 'day') {
          isPositive = dayPnl >= 0;
          conditionText = `1D: ${isPositive ? '+' : ''}₹${Math.abs(dayPnl).toFixed(2)} (${isPositive ? '+' : ''}${dayPnlPercent.toFixed(2)}%)`;
        } else {
          isPositive = totalPnl >= 0;
          conditionText = `Total: ${isPositive ? '+' : ''}₹${Math.abs(totalPnl).toFixed(2)} (${isPositive ? '+' : ''}${totalPnlPercent.toFixed(2)}%)`;
        }

        const inspectionPanelHtml = isExpanded ? `
          <div class="stock-inspection-panel">
            <div class="inspection-row">
              <span class="inspection-key">Exchange Ticker</span>
              <span class="inspection-val"><strong>${stock.exchangeSymbol || `${stock.name}.NS`}</strong></span>
            </div>
            <div class="inspection-row">
              <span class="inspection-key">Order / Purchase Date</span>
              <span class="inspection-val">${stock.orderDate || 'Not specified'}</span>
            </div>
            <div class="inspection-row">
              <span class="inspection-key">Holding Status</span>
              <span class="inspection-val">${totalPnl >= 0 ? 'Profitable Position' : 'Position in Drawdown'}</span>
            </div>
          </div>
        ` : '';

        bodySectionHtml = `
          <div class="card-body-metrics-row">
            <div style="display: flex; justify-content: space-between; align-items: baseline;">
              <span class="meta-label-dim">${stock.exchangeSymbol || `${stock.name}.NS`}</span>
              ${syncBadge}
            </div>

            ${valueDisplay}

            <div class="stock-financial-matrix">
              <div class="stock-matrix-item">
                <span class="matrix-label">Invested</span>
                <span class="matrix-val">₹${totalInvested.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              <div class="stock-matrix-item">
                <span class="matrix-label">Avg Buy</span>
                <span class="matrix-val">₹${stock.buyingPrice.toFixed(2)} (${stock.quantity} sh)</span>
              </div>
            </div>

            <div class="stock-condition-bar">
              <span class="stock-condition-pill ${isPositive ? 'condition-up' : 'condition-down'}">
                ${conditionText}
              </span>

              <button class="stock-switch-mode-btn" id="btnSwitchMode_${stock.id}">
                ${viewMode === 'day' ? 'Switch to Total' : 'Switch to 1D'}
              </button>
            </div>

            ${inspectionPanelHtml}
          </div>
        `;
      }

      card.innerHTML = `
        <div class="card-top-header">
          <div class="card-brand-group" id="headerClick_${stock.id}" style="cursor: pointer;">
            <div class="brand-badge-box">
              ${badgeHtml}
            </div>
            <div>
              <span class="card-brand-title">${stock.name}</span>
              <span class="card-inspect-subtext">${isExpanded ? '▲ Hide details' : '▼ Tap to inspect'}</span>
            </div>
          </div>

          <div class="card-header-actions">
            <button class="card-icon-action-btn" id="btnStockEye_${stock.id}" aria-label="Toggle Stock Visibility">
              ${this.getEyeIconSvg(isStockRevealed)}
            </button>
            <button class="card-icon-action-btn" id="btnStockEdit_${stock.id}" aria-label="Edit Stock & Symbol">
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

      const cardHeaderClick = card.querySelector(`#headerClick_${stock.id}`);
      if (cardHeaderClick) {
        cardHeaderClick.addEventListener('click', () => {
          this.toggleCardExpansion(stock.id);
        });
      }

      const eyeBtn = card.querySelector(`#btnStockEye_${stock.id}`);
      if (eyeBtn) {
        eyeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleStockEye(stock.id);
        });
      }

      const switchBtn = card.querySelector(`#btnSwitchMode_${stock.id}`);
      if (switchBtn) {
        switchBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleStockViewMode(stock.id);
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