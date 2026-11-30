import { DEFAULT_PRESIDENT_ID, isPresidentId, PresidentId } from '../data/presidents';

const STORAGE_KEYS = {
  BEST_WAVE: 'iron_corridor_best_wave_v1',
  MUTED: 'iron_corridor_muted_v1',
  PRESIDENT: 'iron_corridor_president_v1',
};

/**
 * Platform storage adapter.
 * Uses localStorage on Web/PWA; designed to swap cleanly to Capacitor Preferences on iOS/Android.
 */
export const platformStorage = {
  getBestWave(): number {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.BEST_WAVE);
      const parsed = raw ? Number.parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) ? parsed : 0;
    } catch {
      return 0;
    }
  },

  setBestWave(wave: number): void {
    try {
      const current = this.getBestWave();
      if (wave > current) {
        window.localStorage.setItem(STORAGE_KEYS.BEST_WAVE, String(wave));
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  },

  getMuted(): boolean {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.MUTED) === 'true';
    } catch {
      return false;
    }
  },

  setMuted(muted: boolean): void {
    try {
      window.localStorage.setItem(STORAGE_KEYS.MUTED, String(muted));
    } catch {
      // Ignore storage errors
    }
  },

  getPresident(): PresidentId {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.PRESIDENT);
      return isPresidentId(raw) ? raw : DEFAULT_PRESIDENT_ID;
    } catch {
      return DEFAULT_PRESIDENT_ID;
    }
  },

  setPresident(id: PresidentId): void {
    try {
      window.localStorage.setItem(STORAGE_KEYS.PRESIDENT, id);
    } catch {
      // Ignore storage errors
    }
  },
};
