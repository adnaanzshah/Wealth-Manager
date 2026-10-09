/**
 * Configuration & Feature Flags
 */
export const DEV_MODE_ENABLED = true;
export const DEFAULT_DEBUG_STATUS = 'debugging'; // 'debugging' or 'normal'
export const DEFAULT_APPEARANCE = 'dark';        // 'light' or 'dark'

export class FeatureFlags {
  constructor(isDevModeEnabled) {
    this.isDevModeEnabled = Boolean(isDevModeEnabled);
  }

  isDevSettingsVisible() {
    return this.isDevModeEnabled;
  }
}