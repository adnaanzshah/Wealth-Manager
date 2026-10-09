/**
 * User Profile Storage
 */
export class UserStorageManager {
  constructor() {
    this.storageKey = 'wealth_user_profile';
    this.fallbackUser = {
      name: 'Adnaan Shah',
      email: 'adnaanzshah@gmail.com'
    };
  }

  getUser() {
    try {
      const data = localStorage.getItem(this.storageKey);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.warn('[UserStorageManager] Reading profile failed, using fallback.', e);
    }
    return this.fallbackUser;
  }

  setUser(userData) {
    localStorage.setItem(this.storageKey, JSON.stringify(userData));
  }
}