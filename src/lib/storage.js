import { initialSaved, parseFormula } from './chem.js';

const STORAGE_KEY = 'chem_calc_saved_v1';

export function loadSavedFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialSaved;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return initialSaved;
    return parsed.filter(
      (item) =>
        item &&
        typeof item.formula === 'string' &&
        typeof item.hill === 'string' &&
        parseFormula(item.formula) !== null
    );
  } catch {
    return initialSaved;
  }
}

export function saveSavedToStorage(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private mode errors
  }
}
