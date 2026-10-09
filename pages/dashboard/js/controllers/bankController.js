import { BankBrandHelper } from '../helpers.js';

export class BankController {
  constructor(bankStorage, settingsManager, onDataChanged) {
    this.bankStorage = bankStorage;
    this.settingsManager = settingsManager;
    this.onDataChanged = onDataChanged;
    this.activeEditId = null;
    this.expandedBankId = null;

    this.container = document.getElementById('bankListContainer');
    this.dotsContainer = document.getElementById('bankCarouselDots');
    this.badgeEl = document.getElementById('bankCountBadge');
    this.modalBackdrop = document.getElementById('addBankBackdrop');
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
    const openBtn = document.getElementById('openAddBankModalBtn');
    const cancelBtn = document.getElementById('cancelAddBankBtn');
    const confirmBtn = document.getElementById('confirmAddBankBtn');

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

    this.settingsManager.subscribe(() => {
      this.render();
    });

    this.render();
  }

  openAddModal() {
    const nameInput = document.getElementById('newBankNameInput');
    const balanceInput = document.getElementById('newBankBalanceInput');

    if (nameInput) nameInput.value = '';
    if (balanceInput) balanceInput.value = '';

    if (this.modalBackdrop) this.modalBackdrop.classList.add('open');
    if (nameInput) nameInput.focus();
  }

  closeAddModal() {
    if (this.modalBackdrop) this.modalBackdrop.classList.remove('open');
  }

  handleAddSubmit() {
    const nameInput = document.getElementById('newBankNameInput');
    const balanceInput = document.getElementById('newBankBalanceInput');
    const typeSelect = document.getElementById('newBankAccountTypeSelect');

    const name = nameInput ? nameInput.value.trim() : '';
    const rawBalance = balanceInput ? balanceInput.value.trim() : '';
    const balanceVal = rawBalance !== '' ? parseFloat(rawBalance) : null;
    const accountType = typeSelect ? typeSelect.value : 'Savings';

    if (!name) {
      alert('Please enter a bank name.');
      return;
    }

    const res = this.bankStorage.addBank(name, balanceVal, accountType);
    if (!res.success) {
      alert(res.error);
      return;
    }

    this.closeAddModal();
    this.render();
    if (typeof this.onDataChanged === 'function') this.onDataChanged();
  }

  toggleBankEye(id) {
    this.bankStorage.toggleBankVisibility(id);
    this.render();
  }

  toggleBankExpansion(id) {
    this.expandedBankId = this.expandedBankId === id ? null : id;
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
    const input = document.getElementById(`inlineInput_${id}`);
    if (!input) return;

    const rawVal = input.value.trim();
    const numVal = rawVal !== '' ? parseFloat(rawVal) : null;

    if (rawVal !== '' && isNaN(numVal)) {
      alert('Please enter a valid amount.');
      return;
    }

    this.bankStorage.updateBalance(id, numVal);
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
    const banks = this.bankStorage.getBanks();
    if (this.badgeEl) this.badgeEl.innerText = banks.length;

    if (!this.container) return;
    this.container.innerHTML = '';
    this.renderDots(banks.length);

    if (banks.length === 0) {
      const placeholder = document.createElement('div');
      placeholder.className = 'empty-state-card';
      placeholder.innerHTML = `
        <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2" y="5" width="20" height="14" rx="2"></rect>
          <line x1="2" y1="10" x2="22" y2="10"></line>
        </svg>
        <span class="empty-headline">No Bank Accounts Added</span>
        <span class="empty-subtext">Add checking or savings accounts to monitor liquid cash.</span>
      `;
      this.container.appendChild(placeholder);
      return;
    }

    const useOfficialLogos = this.settingsManager.getUseOfficialLogos();

    banks.forEach(bank => {
      const card = document.createElement('div');
      card.className = 'carousel-snap-card';

      const brandAsset = BankBrandHelper.getBankAsset(bank.name, useOfficialLogos);
      const isBankRevealed = Boolean(bank.isRevealed);
      const isExpanded = this.expandedBankId === bank.id;

      let balanceDisplay = '';
      if (!isBankRevealed) {
        balanceDisplay = '<span class="card-primary-val masked">••••••••</span>';
      } else if (bank.balance === null) {
        balanceDisplay = '<span class="card-primary-val" style="opacity: 0.45; font-size: 18px;">No balance set</span>';
      } else {
        balanceDisplay = `<span class="card-primary-val">₹${Number(bank.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>`;
      }

      const isEditing = this.activeEditId === bank.id;

      let balanceSectionHtml = '';
      if (isEditing) {
        const initialVal = bank.balance !== null ? bank.balance : '';
        balanceSectionHtml = `
          <div class="card-body-metrics-row">
            <span class="meta-label-dim">Enter New Balance</span>
            <div class="card-inline-inputs-row" style="margin-top: 4px;">
              <input type="number" id="inlineInput_${bank.id}" class="card-inline-input" placeholder="Amount" step="any" min="0" value="${initialVal}">
              <button class="card-icon-action-btn btn-confirm-tick" id="btnSave_${bank.id}" aria-label="Confirm">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              </button>
              <button class="card-icon-action-btn" id="btnCancel_${bank.id}" aria-label="Cancel">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </div>
        `;
      } else {
        const inspectionHtml = isExpanded ? `
          <div class="stock-inspection-panel">
            <div class="inspection-row">
              <span class="inspection-key">Account Type</span>
              <span class="inspection-val"><strong>${bank.accountType || 'Savings Account'}</strong></span>
            </div>
            <div class="inspection-row">
              <span class="inspection-key">Baseline Balance</span>
              <span class="inspection-val">₹${(bank.initialBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="inspection-row">
              <span class="inspection-key">Last Balance Update</span>
              <span class="inspection-val">${bank.lastUpdatedDate || 'Today'}</span>
            </div>
          </div>
        ` : '';

        balanceSectionHtml = `
          <div class="card-body-metrics-row">
            <span class="meta-label-dim">Available Liquid Balance</span>
            ${balanceDisplay}
            ${inspectionHtml}
          </div>
        `;
      }

      card.innerHTML = `
        <div class="card-top-header">
          <div class="card-brand-group" id="bankHeaderClick_${bank.id}" style="cursor: pointer;">
            <div class="brand-badge-box">
              ${brandAsset.html}
            </div>
            <div>
              <span class="card-brand-title">${bank.name}</span>
              <span class="card-inspect-subtext">${isExpanded ? '▲ Hide status' : '▼ Tap for details'}</span>
            </div>
          </div>

          <div class="card-header-actions">
            <button class="card-icon-action-btn" id="btnEye_${bank.id}" aria-label="Toggle Bank Visibility">
              ${this.getEyeIconSvg(isBankRevealed)}
            </button>
            <button class="card-icon-action-btn" id="btnEdit_${bank.id}" aria-label="Edit Balance">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 20h9"></path>
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
              </svg>
            </button>
          </div>
        </div>

        ${balanceSectionHtml}
      `;

      this.container.appendChild(card);

      const headerClick = card.querySelector(`#bankHeaderClick_${bank.id}`);
      if (headerClick) {
        headerClick.addEventListener('click', () => {
          this.toggleBankExpansion(bank.id);
        });
      }

      const eyeBtn = card.querySelector(`#btnEye_${bank.id}`);
      if (eyeBtn) {
        eyeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleBankEye(bank.id);
        });
      }

      if (isEditing) {
        const saveBtn = card.querySelector(`#btnSave_${bank.id}`);
        const cancelBtn = card.querySelector(`#btnCancel_${bank.id}`);
        const inputField = card.querySelector(`#inlineInput_${bank.id}`);

        if (saveBtn) saveBtn.addEventListener('click', () => this.saveEdit(bank.id));
        if (cancelBtn) cancelBtn.addEventListener('click', () => this.cancelEdit());
        if (inputField) {
          inputField.focus();
          inputField.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.saveEdit(bank.id);
            if (e.key === 'Escape') this.cancelEdit();
          });
        }
      } else {
        const editBtn = card.querySelector(`#btnEdit_${bank.id}`);
        if (editBtn) {
          editBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.startEdit(bank.id);
          });
        }
      }
    });
  }
}