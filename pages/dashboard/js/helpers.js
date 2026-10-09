/**
 * Utility & Asset Helpers
 */
export class GreetingHelper {
  static getGreeting() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) {
      return 'Good morning';
    } else if (hour >= 12 && hour < 17) {
      return 'Good afternoon';
    } else {
      return 'Good evening';
    }
  }
}

export class BankBrandHelper {
  static getBankAsset(name, useOfficialLogos = true) {
    const initials = name.trim().substring(0, 2).toUpperCase() || 'BK';

    if (!useOfficialLogos) {
      return { html: `<span class="brand-logo-fallback">${initials}</span>` };
    }

    const n = name.trim().toLowerCase();
    const officialLogos = {
      sbi: `
        <svg viewBox="0 0 100 100" class="brand-logo-img">
          <circle cx="50" cy="50" r="48" fill="#0080c6"/>
          <circle cx="50" cy="38" r="15" fill="#ffffff"/>
          <rect x="44" y="38" width="12" height="46" fill="#ffffff"/>
        </svg>
      `,
      hdfc: `
        <svg viewBox="0 0 100 100" class="brand-logo-img">
          <rect width="100" height="100" rx="14" fill="#004c8f"/>
          <rect x="36" y="16" width="28" height="68" fill="#ed232a"/>
          <rect x="16" y="36" width="68" height="28" fill="#ed232a"/>
          <rect x="36" y="36" width="28" height="28" fill="#ffffff"/>
        </svg>
      `,
      kotak: `
        <svg viewBox="0 0 100 100" class="brand-logo-img">
          <rect width="100" height="100" rx="14" fill="#e31837"/>
          <path d="M28 22 h14 v56 h-14 Z" fill="#ffffff"/>
          <path d="M42 50 L68 22 h18 L58 50 L88 78 h-18 Z" fill="#ffffff"/>
        </svg>
      `,
      axis: `
        <svg viewBox="0 0 100 100" class="brand-logo-img">
          <rect width="100" height="100" rx="14" fill="#97144d"/>
          <polygon points="50,16 18,82 40,82 50,58 60,82 82,82" fill="#ffffff"/>
          <polygon points="50,16 35,46 65,46" fill="#97144d"/>
        </svg>
      `,
      icici: `
        <svg viewBox="0 0 100 100" class="brand-logo-img">
          <rect width="100" height="100" rx="14" fill="#f58220"/>
          <circle cx="50" cy="38" r="16" fill="#ffffff"/>
          <path d="M30 68 C35 52 65 52 70 68 Z" fill="#ffffff"/>
        </svg>
      `
    };

    for (const key of Object.keys(officialLogos)) {
      if (n.includes(key)) {
        return {
          html: `<img src="assets/logos/${key}.svg" class="brand-logo-img" onerror="this.outerHTML=\`${officialLogos[key].replace(/`/g, '\\`')}\`">`
        };
      }
    }

    return { html: `<span class="brand-logo-fallback">${initials}</span>` };
  }
}

export class StockBrandHelper {
  static getStockBadge(name) {
    const initials = name.trim().substring(0, 3).toUpperCase() || 'STK';
    return `<span class="brand-logo-fallback" style="font-size: 13px;">${initials}</span>`;
  }
}