/**
 * Diagnostic Debug Theme Manager
 */
export class ThemeManager {
  constructor(defaultStatus) {
    this.storageKey = 'wealth_manager_debug_status';
    this.status = localStorage.getItem(this.storageKey) || defaultStatus;
    this.appElement = null;

    this.debugPaletteSlots = [
      'debug-slot-1',
      'debug-slot-2',
      'debug-slot-3',
      'debug-slot-4',
      'debug-slot-5'
    ];
  }

  setAppElement(element) {
    this.appElement = element;
  }

  isDebugging() {
    return this.status === 'debugging';
  }

  setStatus(newStatus) {
    this.status = newStatus === 'debugging' ? 'debugging' : 'normal';
    localStorage.setItem(this.storageKey, this.status);
    this.applyTheme();
  }

  applyTheme() {
    if (!this.appElement) return;

    if (this.isDebugging()) {
      this.appElement.classList.remove('theme-normal');
      this.appElement.classList.add('theme-debugging');
    } else {
      this.appElement.classList.remove('theme-debugging');
      this.appElement.classList.add('theme-normal');
    }
  }

  assignSlotColors(partitions) {
    partitions.forEach((partition, index) => {
      const slotClass = this.debugPaletteSlots[index % this.debugPaletteSlots.length];
      if (slotClass) {
        partition.classList.add(slotClass);
      }
    });
  }
}