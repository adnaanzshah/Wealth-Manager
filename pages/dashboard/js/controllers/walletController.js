/**
 * Physical Cash Wallet Controller - v1.6
 * Renders cash balance, cash flow transactions, and cash inflow/outflow modal forms.
 */

export class WalletController {
  constructor(walletStorage, onDataChanged) {
    this.walletStorage = walletStorage;
    this.onDataChanged = onDataChanged;
    this.isEditing = false;
  }

  init() {
    const addCashBtn = document.getElementById('openAddCashModalBtn');
    const cancelBtn = document.getElementById('cancelCashTxBtn');
    const confirmBtn = document.getElementById('confirmCashTxBtn');
    const modalBackdrop = document.getElementById('cashTxBackdrop');

    if (addCashBtn) addCashBtn.addEventListener('click', () => this.openModal());
    if (cancelBtn) cancelBtn.addEventListener('click', () => this.closeModal());
    if (confirmBtn) confirmBtn.addEventListener('click', () => this.handleTransactionSubmit());

    if (modalBackdrop) {
      modalBackdrop.addEventListener('click', (e) => {
        if (e.target === modalBackdrop) this.closeModal();
      });
    }

    this.render();
  }

  openModal() {
    const amountInput = document.getElementById('cashTxAmountInput');
    const noteInput = document.getElementById('cashTxNoteInput');
    const modalBackdrop = document.getElementById('cashTxBackdrop');

    if (amountInput) amountInput.value = '';
    if (noteInput) noteInput.value = '';
    if (modalBackdrop) modalBackdrop.classList.add('open');
  }

  closeModal() {
    const modalBackdrop = document.getElementById('cashTxBackdrop');
    if (modalBackdrop) modalBackdrop.classList.remove('open');
  }

  handleTransactionSubmit() {
    const amountInput = document.getElementById('cashTxAmountInput');
    const typeSelect = document.getElementById('cashTxTypeSelect');
    const noteInput = document.getElementById('cashTxNoteInput');

    const amount = amountInput ? parseFloat(amountInput.value.trim()) : 0;
    const type = typeSelect ? typeSelect.value : 'inflow';
    const note = noteInput ? noteInput.value.trim() : '';

    if (isNaN(amount) || amount <= 0) {
      alert('Please enter a valid cash amount.');
      return;
    }

    this.walletStorage.addCashTransaction(amount, type, note);
    this.closeModal();
    this.render();

    if (typeof this.onDataChanged === 'function') this.onDataChanged();
  }

  render() {
    const balanceEl = document.getElementById('walletBalanceDisplay');
    const txContainer = document.getElementById('walletTxList');

    const currentBalance = this.walletStorage.getBalance();

    if (balanceEl) {
      balanceEl.innerText = `₹${currentBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    if (!txContainer) return;

    const transactions = this.walletStorage.getRecentTransactions();
    txContainer.innerHTML = '';

    if (transactions.length === 0) {
      txContainer.innerHTML = '<div style="font-size:12px; opacity:0.5; padding:8px 0;">No cash flow records logged yet.</div>';
      return;
    }

    transactions.slice(0, 4).forEach(tx => {
      const row = document.createElement('div');
      row.className = 'wallet-tx-row';
      const isInflow = tx.type === 'inflow';

      row.innerHTML = `
        <div class="wallet-tx-info">
          <span class="wallet-tx-note">${tx.note}</span>
          <span class="wallet-tx-date">${tx.date}</span>
        </div>
        <span class="wallet-tx-amount ${isInflow ? 'tx-inflow' : 'tx-outflow'}">
          ${isInflow ? '+' : '-'}₹${tx.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </span>
      `;
      txContainer.appendChild(row);
    });
  }
}