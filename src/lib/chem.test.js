import { describe, expect, it } from 'vitest';
import {
  MAX_SAVED,
  balanceReaction,
  gramsToMoles,
  hillFormula,
  initialSaved,
  massFractions,
  molarMass,
  molesToGrams,
  parseFormula,
  parseFormulaWithError,
  percentDiff,
  sameComposition,
  savedReducer,
  unknownElements,
} from './chem.js';

const masses = {
  H: 1.008,
  C: 12.011,
  N: 14.007,
  O: 15.999,
  Na: 22.99,
  S: 32.06,
  Cl: 35.45,
  K: 39.098,
  Ca: 40.078,
  Fe: 55.845,
  Cu: 63.546,
};

describe('parseFormula', () => {
  it('parses simple formulas and sums repeated elements', () => {
    expect(parseFormula('H2O')).toEqual({ H: 2, O: 1 });
    expect(parseFormula('C2H5OH')).toEqual({ C: 2, H: 6, O: 1 });
    expect(parseFormula('CH3CH2OH')).toEqual({ C: 2, H: 6, O: 1 });
  });

  it('parses single-letter and two-letter elements', () => {
    expect(parseFormula('NaCl')).toEqual({ Na: 1, Cl: 1 });
    expect(parseFormula('Xx2O')).toEqual({ Xx: 2, O: 1 });
  });

  it('parses nested parentheses and square brackets', () => {
    expect(parseFormula('Ca(OH)2')).toEqual({ Ca: 1, O: 2, H: 2 });
    expect(parseFormula('K4[Fe(CN)6]')).toEqual({ K: 4, Fe: 1, C: 6, N: 6 });
    expect(parseFormula('Ca((OH)2)')).toEqual({ Ca: 1, O: 2, H: 2 });
  });

  it('parses hydrates with middle dot, asterisk, and period, and leading coefficients', () => {
    expect(parseFormula('CuSO4·5H2O')).toEqual({ Cu: 1, S: 1, O: 9, H: 10 });
    expect(parseFormula('CuSO4*5H2O')).toEqual({ Cu: 1, S: 1, O: 9, H: 10 });
    expect(parseFormula('CuSO4.5H2O')).toEqual({ Cu: 1, S: 1, O: 9, H: 10 });
    expect(parseFormula('2H2O')).toEqual({ H: 4, O: 2 });
    expect(parseFormula('2Na2CO3 · 10H2O')).toEqual({ Na: 4, C: 2, O: 16, H: 20 });
  });

  it('ignores spaces around parts and formula', () => {
    expect(parseFormula('  H2O  ')).toEqual({ H: 2, O: 1 });
    expect(parseFormula('CuSO4 · 5 H2O')).toEqual({ Cu: 1, S: 1, O: 9, H: 10 });
  });

  it('returns null for empty string, non-string, and invalid syntax', () => {
    expect(parseFormula('')).toBeNull();
    expect(parseFormula('   ')).toBeNull();
    expect(parseFormula(null)).toBeNull();
    expect(parseFormula(123)).toBeNull();
    expect(parseFormula('h2o')).toBeNull();
    expect(parseFormula('H2o')).toBeNull();
  });

  it('returns null for zero subscripts or zero coefficients', () => {
    expect(parseFormula('H0')).toBeNull();
    expect(parseFormula('H02O')).toBeNull();
    expect(parseFormula('0H2O')).toBeNull();
    expect(parseFormula('Ca(OH)0')).toBeNull();
  });

  it('returns null for bracket errors, trailing dots, and invalid characters', () => {
    expect(parseFormula('H2O)')).toBeNull();
    expect(parseFormula('(H2O')).toBeNull();
    expect(parseFormula('()')).toBeNull();
    expect(parseFormula('[]')).toBeNull();
    expect(parseFormula('[Fe(CN)6)')).toBeNull();
    expect(parseFormula('CO2.')).toBeNull();
    expect(parseFormula('.H2O')).toBeNull();
    expect(parseFormula('H2O..H2O')).toBeNull();
    expect(parseFormula('H2O+NaCl')).toBeNull();
  });

  it('provides exact errorIndex in parseFormulaWithError', () => {
    const res = parseFormulaWithError('H2O)');
    expect(res.counts).toBeNull();
    expect(res.errorIndex).toBe(3);
  });
});

describe('unknownElements, molarMass, massFractions', () => {
  it('detects unknown elements sorted alphabetically', () => {
    expect(unknownElements({ Xx: 1, H: 2, Aa: 3 }, masses)).toEqual(['Aa', 'Xx']);
    expect(unknownElements({ H: 2, O: 1 }, masses)).toEqual([]);
  });

  it('calculates molarMass rounded to 3 decimals and handles errors', () => {
    expect(molarMass(parseFormula('Ca(OH)2'), masses)).toBe(74.092);
    expect(molarMass(parseFormula('C9H8O4'), masses)).toBe(180.159);
    expect(molarMass(null, masses)).toBeNull();
    expect(molarMass({ Xx: 1, O: 1 }, masses)).toBeNull();
  });

  it('calculates massFractions rounded to 2 decimals', () => {
    const fractions = massFractions(parseFormula('H2O'), masses);
    expect(fractions).toEqual({ H: 11.19, O: 88.81 });
    expect(massFractions(null, masses)).toBeNull();
    expect(massFractions({ Xx: 1 }, masses)).toBeNull();
  });
});

describe('hillFormula and sameComposition', () => {
  it('formats Hill formula with C, H, then alphabetical; without C all alphabetical', () => {
    expect(hillFormula(parseFormula('C2H5OH'))).toBe('C2H6O');
    expect(hillFormula(parseFormula('NaCl'))).toBe('ClNa');
    expect(hillFormula(parseFormula('CuSO4·5H2O'))).toBe('CuH10O9S');
    expect(hillFormula(null)).toBeNull();
  });

  it('compares composition using Hill formula', () => {
    expect(sameComposition('C2H5OH', 'CH3CH2OH')).toBe(true);
    expect(sameComposition('H2O', 'H2O2')).toBe(false);
    expect(sameComposition('H2O)', 'H2O')).toBe(false);
  });
});

describe('gramsToMoles, molesToGrams, percentDiff', () => {
  it('converts grams <-> moles with exact rounding and guards M <= 0', () => {
    expect(gramsToMoles(18.015, 18.015)).toBe(1);
    expect(gramsToMoles(10, 180.159)).toBe(0.0555);
    expect(molesToGrams(0.5, 180.159)).toBe(90.08);
    expect(gramsToMoles(10, 0)).toBeNull();
    expect(molesToGrams(1, -5)).toBeNull();
  });

  it('calculates percentDiff with numeric or string reference', () => {
    expect(percentDiff(180.159, '180.16')).toBe(0.001);
    expect(percentDiff(100, 100)).toBe(0);
    expect(percentDiff(100, '0')).toBeNull();
    expect(percentDiff(100, 'abc')).toBeNull();
    expect(percentDiff(100, '')).toBeNull();
  });
});

describe('savedReducer', () => {
  it('adds valid formulas on top, deduplicates by Hill formula, and caps at MAX_SAVED', () => {
    let state = initialSaved;
    state = savedReducer(state, { type: 'ADD', formula: 'H2O' });
    state = savedReducer(state, { type: 'ADD', formula: 'C2H5OH' });
    state = savedReducer(state, { type: 'ADD', formula: 'CH3CH2OH' });
    expect(state).toEqual([
      { formula: 'CH3CH2OH', hill: 'C2H6O' },
      { formula: 'H2O', hill: 'H2O' },
    ]);

    const prev = state;
    expect(savedReducer(state, { type: 'ADD', formula: 'bad)' })).toBe(prev);
    expect(savedReducer(state, { type: 'UNKNOWN' })).toBe(prev);

    for (let i = 1; i <= 25; i++) {
      state = savedReducer(state, { type: 'ADD', formula: `C${i}H${i * 2 + 2}` });
    }
    expect(state.length).toBe(MAX_SAVED);

    const removed = savedReducer(state, { type: 'REMOVE', hill: state[0].hill });
    expect(removed.length).toBe(MAX_SAVED - 1);

    expect(savedReducer(removed, { type: 'CLEAR' })).toEqual([]);
  });
});

describe('balanceReaction', () => {
  it('balances simple reactions using coefficients 1..10', () => {
    expect(balanceReaction('H2 + O2 = H2O')?.formatted).toBe('2H2 + O2 = 2H2O');
    expect(balanceReaction('Fe + O2 -> Fe2O3')?.formatted).toBe('4Fe + 3O2 = 2Fe2O3');
    expect(balanceReaction('CH4 + O2 = CO2 + H2O')?.formatted).toBe('CH4 + 2O2 = CO2 + 2H2O');
    expect(balanceReaction('H2 = O2')).toBeNull();
    expect(balanceReaction('invalid')).toBeNull();
  });
});
