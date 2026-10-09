/**
 * Stock Portfolio Storage - v1.6
 * Supports optional Order Date (Purchase Date) and holding durations.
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

  addStock(name, buyingPrice, quantity, exchangeSymbol = '', orderDate = '') {
    const stocks = this.getStocks();
    const cleanName = name.trim().toUpperCase();

    if (!cleanName) return { success: false, error: 'Stock name is required.' };
    if (stocks.some(s => s.name.toUpperCase() === cleanName)) {
      return { success: false, error: 'This stock holding already exists in your portfolio.' };
    }

    const price = parseFloat(buyingPrice);
    const qty = parseFloat(quantity);

    if (isNaN(price) || price <= 0) return { success: false, error: 'Please enter a valid buying price.' };
    if (isNaN(qty) || qty <= 0) return { success: false, error: 'Please enter a valid number of shares.' };

    const symbol = exchangeSymbol.trim().toUpperCase() || (cleanName.includes('.') ? cleanName : `${cleanName}.NS`);
    const dateFormatted = orderDate ? orderDate.trim() : new Date().toISOString().split('T')[0];

    const newStock = {
      id: 'stock_' + Date.now(),
      name: cleanName,
      exchangeSymbol: symbol,
      buyingPrice: price,
      originalBuyingPrice: price,
      orderDate: dateFormatted,
      ltp: null,
      dayChange: 0,
      dayChangePercent: 0,
      viewMode: 'total', // 'total' | 'day'
      quantity: qty,
      isRevealed: false,
      isLiveSynced: false,
      updatedAt: Date.now()
    };

    stocks.push(newStock);
    this.saveStocks(stocks);
    return { success: true, stock: newStock };
  }

  updateStock(id, newBuyingPrice, newQuantity, newSymbol = null, newOrderDate = null) {
    const stocks = this.getStocks();
    const target = stocks.find(s => s.id === id);
    if (!target) return false;

    const price = parseFloat(newBuyingPrice);
    const qty = parseFloat(newQuantity);

    if (!isNaN(price) && price > 0) target.buyingPrice = price;
    if (!isNaN(qty) && qty > 0) target.quantity = qty;
    if (newSymbol) target.exchangeSymbol = newSymbol.trim().toUpperCase();
    if (newOrderDate !== null) target.orderDate = newOrderDate.trim();

    target.updatedAt = Date.now();
    this.saveStocks(stocks);
    return true;
  }

  updateStockLTP(id, livePrice, dayChange = 0, dayChangePercent = 0, isSynced = true) {
    const stocks = this.getStocks();
    const target = stocks.find(s => s.id === id);
    if (!target) return false;

    target.ltp = parseFloat(livePrice);
    target.dayChange = parseFloat(dayChange);
    target.dayChangePercent = parseFloat(dayChangePercent);
    target.isLiveSynced = Boolean(isSynced);
    target.updatedAt = Date.now();
    this.saveStocks(stocks);
    return true;
  }

  toggleStockViewMode(id) {
    const stocks = this.getStocks();
    const target = stocks.find(s => s.id === id);
    if (!target) return 'total';

    target.viewMode = target.viewMode === 'day' ? 'total' : 'day';
    this.saveStocks(stocks);
    return target.viewMode;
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