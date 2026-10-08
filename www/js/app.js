document.addEventListener("DOMContentLoaded", () => {
  const stockList = document.getElementById("stock-list");
  const refreshBtn = document.getElementById("refresh-btn");
  const totalBalance = document.getElementById("total-balance");

  // Track holdings locally
  const holdings = [
    { symbol: "AAPL", shares: 2 },
    { symbol: "MSFT", shares: 1 },
    { symbol: "INFY.NS", shares: 10 }
  ];

  async function updatePortfolio() {
    stockList.innerHTML = "<li>Updating prices...</li>";
    let calculatedTotal = 0;
    let listHTML = "";

    for (const item of holdings) {
      const quote = await StockService.getQuote(item.symbol);
      const price = quote ? quote.price : 0;
      const value = price * item.shares;
      calculatedTotal += value;

      listHTML += `
        <li class="stock-item">
          <div>
            <strong>${item.symbol}</strong>
            <div>${item.shares} shares</div>
          </div>
          <div>
            <strong>${quote ? price.toFixed(2) : "N/A"}</strong>
            <div style="color: #94a3b8; font-size: 0.8rem;">Val: ${value.toFixed(2)}</div>
          </div>
        </li>
      `;
    }

    stockList.innerHTML = listHTML;
    totalBalance.innerText = "$" + calculatedTotal.toLocaleString(undefined, { minimumFractionDigits: 2 });
  }

  refreshBtn.addEventListener("click", updatePortfolio);

  // Initial load
  updatePortfolio();
});