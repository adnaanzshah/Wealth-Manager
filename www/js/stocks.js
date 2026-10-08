// Stock market data helper
const StockService = {
  // Example fetching quote using standard free endpoints
  async getQuote(symbol) {
    try {
      // In Capacitor native app, native HTTP fetches bypass CORS completely.
      // For browser testing, we use standard CORS-friendly market proxies.
      const response = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`);
      const data = await response.json();
      const meta = data.chart.result[0].meta;
      return {
        symbol: symbol,
        price: meta.regularMarketPrice,
        currency: meta.currency
      };
    } catch (error) {
      console.error(`Failed to fetch ${symbol}:`, error);
      return null;
    }
  }
};
