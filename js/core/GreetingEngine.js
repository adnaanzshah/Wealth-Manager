/**
 * GreetingEngine
 * Computes time-of-day circadian greetings.
 */
export class GreetingEngine {
  constructor(elementId = 'greetingTimeText') {
    this.element = document.getElementById(elementId);
    this.updateGreeting();
  }

  resolveGreeting() {
    const hour = new Date().getHours();
    if (hour >= 4 && hour < 12) {
      return 'Good morning';
    } else if (hour >= 12 && hour < 17) {
      return 'Good afternoon';
    } else if (hour >= 17 && hour < 22) {
      return 'Good evening';
    } else {
      return 'Good night';
    }
  }

  updateGreeting() {
    if (this.element) {
      this.element.textContent = this.resolveGreeting();
    }
  }
}