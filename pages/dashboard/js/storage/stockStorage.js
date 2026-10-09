/**
 * Stock Portfolio Storage (With Live LTP and Original Baseline Support)
 */
export class StockStorageManager {
  constructor() {
    this.storageKey = 'wealth_stock_holdings';
  }

  getStocks() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error('[StockStorageManager] Error reading stocks:', e);
      return [];
    }
  }

  saveStocks(stocks) {
    localStorage.setItem(this.storageKey, JSON.stringify(stocks));
  }

  addStock(name, buyingPrice, quantity) {
    const stocks = this.getStocks();
    const cleanName = name.trim().toUpperCase();

    if (!cleanName) return { success: false, error: 'Stock name/ticker is required.' };
    if (stocks.some(s => s.name.toUpperCase() === cleanName)) {
      return { success: false, error: 'This stock holding already exists in your portfolio.' };
    }

    const price = parseFloat(buyingPrice);
    const qty = parseFloat(quantity);

    if (isNaN(price) || price < 0) return { success: false, error: 'Please enter a valid buying price.' };
    if (isNaN(qty) || qty <= 0) return { success: false, error: 'Please enter a valid number of shares.' };

    const newStock = {
      id: 'stock_' + Date.now(),
      name: cleanName,
      buyingPrice: price,
      originalBuyingPrice: price, // Preserved original baseline
      ltp: price, // Initialized with buy price until first live probe
      quantity: qty,
      isRevealed: false,
      updatedAt: Date.now()
    };

    stocks.push(newStock);
    this.saveStocks(stocks);
    return { success: true, stock: newStock };
  }

  updateStock(id, newBuyingPrice, newQuantity) {
    const stocks = this.getStocks();
    const target = stocks.find(s => s.id === id);
    if (!target) return false;

    const price = parseFloat(newBuyingPrice);
    const qty = parseFloat(newQuantity);

    if (!isNaN(price) && price >= 0) target.buyingPrice = price;
    if (!isNaN(qty) && qty > 0) target.quantity = qty;

    target.updatedAt = Date.now();
    this.saveStocks(stocks);
    return true;
  }

  updateStockLTP(id, livePrice) {
    const stocks = this.getStocks();
    const target = stocks.find(s => s.id === id);
    if (!target) return false;

    target.ltp = parseFloat(livePrice);
    target.updatedAt = Date.now();
    this.saveStocks(stocks);
    return true;
  }

  toggleStockVisibility(id) {
    const stocks = this.getStocks();
    const target = stocks.find(s => s.id === id);
    if (!target) return false;

    target.isRevealed = !target.isRevealed;
    this.saveStocks(stocks);
    return target.isRevealed;
  }

  deleteStock(id) {
    const stocks = this.getStocks().filter(s => s.id !== id);
    this.saveStocks(stocks);
  }
}