export const MAX_SAVED = 20;
export const initialSaved = [];

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Parses a chemical formula into element counts and optional error details.
 * @param {string} formula
 * @returns {{ counts: Record<string, number> | null, errorIndex: number | null, errorMessage: string | null }}
 */
export function parseFormulaWithError(formula) {
  if (typeof formula !== 'string') {
    return { counts: null, errorIndex: 0, errorMessage: 'Формула должна быть строкой' };
  }

  const n = formula.length;
  let i = 0;

  const skipSpaces = () => {
    while (i < n && /\s/.test(formula[i])) {
      i++;
    }
  };

  const readNumber = () => {
    const start = i;
    while (i < n && formula[i] >= '0' && formula[i] <= '9') {
      i++;
    }
    if (i === start) {
      return { hasNumber: false, value: 1, invalid: false, index: start };
    }
    const raw = formula.slice(start, i);
    if (raw[0] === '0') {
      return { hasNumber: true, value: 0, invalid: true, index: start };
    }
    return { hasNumber: true, value: Number(raw), invalid: false, index: start };
  };

  skipSpaces();
  if (i >= n) {
    return { counts: null, errorIndex: 0, errorMessage: 'Введите химическую формулу' };
  }

  const totalCounts = {};

  while (i < n) {
    skipSpaces();
    const partStart = i;
    const coeffInfo = readNumber();
    if (coeffInfo.invalid) {
      return {
        counts: null,
        errorIndex: coeffInfo.index,
        errorMessage: `Коэффициент не может начинаться с нуля (позиция ${coeffInfo.index + 1})`,
      };
    }
    const partCoeff = coeffInfo.value;

    skipSpaces();
    const stack = [{ counts: {}, openChar: null, openIndex: -1 }];

    while (i < n) {
      skipSpaces();
      if (i >= n) break;

      const ch = formula[i];
      if (ch === '·' || ch === '*' || ch === '.') {
        break;
      }

      if (ch === '(' || ch === '[') {
        stack.push({ counts: {}, openChar: ch, openIndex: i });
        i++;
      } else if (ch === ')' || ch === ']') {
        if (stack.length === 1) {
          return {
            counts: null,
            errorIndex: i,
            errorMessage: `Лишняя закрывающая скобка «${ch}» (позиция ${i + 1})`,
          };
        }
        const top = stack.pop();
        const expected = top.openChar === '(' ? ')' : ']';
        if (ch !== expected) {
          return {
            counts: null,
            errorIndex: i,
            errorMessage: `Несоответствующая скобка «${ch}», ожидалась «${expected}» (позиция ${i + 1})`,
          };
        }
        if (Object.keys(top.counts).length === 0) {
          return {
            counts: null,
            errorIndex: top.openIndex,
            errorMessage: `Пустые скобки (позиция ${top.openIndex + 1})`,
          };
        }
        i++;
        const multInfo = readNumber();
        if (multInfo.invalid) {
          return {
            counts: null,
            errorIndex: multInfo.index,
            errorMessage: `Индекс не может начинаться с нуля (позиция ${multInfo.index + 1})`,
          };
        }
        const target = stack[stack.length - 1].counts;
        for (const [sym, cnt] of Object.entries(top.counts)) {
          target[sym] = (target[sym] || 0) + cnt * multInfo.value;
        }
      } else if (ch >= 'A' && ch <= 'Z') {
        let sym = ch;
        i++;
        if (i < n && formula[i] >= 'a' && formula[i] <= 'z') {
          sym += formula[i];
          i++;
        }
        const countInfo = readNumber();
        if (countInfo.invalid) {
          return {
            counts: null,
            errorIndex: countInfo.index,
            errorMessage: `Индекс элемента не может начинаться с нуля (позиция ${countInfo.index + 1})`,
          };
        }
        const target = stack[stack.length - 1].counts;
        target[sym] = (target[sym] || 0) + countInfo.value;
      } else {
        return {
          counts: null,
          errorIndex: i,
          errorMessage: `Недопустимый символ «${ch}» (позиция ${i + 1})`,
        };
      }
    }

    if (stack.length > 1) {
      const unclosed = stack[stack.length - 1];
      return {
        counts: null,
        errorIndex: unclosed.openIndex,
        errorMessage: `Незакрытая скобка «${unclosed.openChar}» (позиция ${unclosed.openIndex + 1})`,
      };
    }

    const partCounts = stack[0].counts;
    if (Object.keys(partCounts).length === 0) {
      return {
        counts: null,
        errorIndex: partStart < n ? partStart : n - 1,
        errorMessage: `Пустая часть формулы (позиция ${Math.min(partStart, n - 1) + 1})`,
      };
    }

    for (const [sym, cnt] of Object.entries(partCounts)) {
      totalCounts[sym] = (totalCounts[sym] || 0) + cnt * partCoeff;
    }

    if (i < n && (formula[i] === '·' || formula[i] === '*' || formula[i] === '.')) {
      const dotIndex = i;
      i++;
      skipSpaces();
      if (i >= n) {
        return {
          counts: null,
          errorIndex: dotIndex,
          errorMessage: `Точка гидрата в конце формулы (позиция ${dotIndex + 1})`,
        };
      }
    }
  }

  return { counts: totalCounts, errorIndex: null, errorMessage: null };
}

/**
 * Parses a chemical formula string into an element-to-count map, or null on syntax error.
 * @param {string} formula
 * @returns {Record<string, number> | null}
 */
export function parseFormula(formula) {
  return parseFormulaWithError(formula).counts;
}

/**
 * Returns sorted list of element symbols in counts that are missing from masses.
 * @param {Record<string, number> | null} counts
 * @param {Record<string, number>} masses
 * @returns {string[]}
 */
export function unknownElements(counts, masses) {
  if (!counts || typeof counts !== 'object' || !masses || typeof masses !== 'object') {
    return [];
  }
  return Object.keys(counts)
    .filter((sym) => typeof masses[sym] !== 'number' || !Number.isFinite(masses[sym]))
    .sort();
}

function computeRawMolarMass(counts, masses) {
  if (!counts || typeof counts !== 'object' || !masses || typeof masses !== 'object') {
    return null;
  }
  const entries = Object.entries(counts);
  if (entries.length === 0) return null;

  let sum = 0;
  for (const [sym, count] of entries) {
    const mass = masses[sym];
    if (typeof mass !== 'number' || !Number.isFinite(mass)) {
      return null;
    }
    sum += count * mass;
  }
  return sum;
}

/**
 * Computes molar mass rounded to 3 decimal places, or null on error/unknown element.
 * @param {Record<string, number> | null} counts
 * @param {Record<string, number>} masses
 * @returns {number | null}
 */
export function molarMass(counts, masses) {
  const sum = computeRawMolarMass(counts, masses);
  if (sum === null) return null;
  return roundTo(sum, 3);
}

/**
 * Computes mass fractions in % for each element, rounded to 2 decimal places.
 * @param {Record<string, number> | null} counts
 * @param {Record<string, number>} masses
 * @returns {Record<string, number> | null}
 */
export function massFractions(counts, masses) {
  const total = computeRawMolarMass(counts, masses);
  if (total === null || total <= 0) return null;

  const result = {};
  for (const [sym, count] of Object.entries(counts)) {
    result[sym] = roundTo(((count * masses[sym]) / total) * 100, 2);
  }
  return result;
}

/**
 * Formats counts in Hill system: C first, then H (if C present), then remaining alphabetically.
 * @param {Record<string, number> | null} counts
 * @returns {string | null}
 */
export function hillFormula(counts) {
  if (!counts || typeof counts !== 'object') return null;
  const keys = Object.keys(counts);
  if (keys.length === 0) return null;

  const ordered = [];
  if ('C' in counts) {
    ordered.push('C');
    if ('H' in counts) {
      ordered.push('H');
    }
    const rest = keys.filter((k) => k !== 'C' && k !== 'H').sort();
    ordered.push(...rest);
  } else {
    ordered.push(...keys.sort());
  }

  return ordered.map((sym) => sym + (counts[sym] > 1 ? String(counts[sym]) : '')).join('');
}

/**
 * Returns true if both formulas parse and yield the same Hill formula.
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
export function sameComposition(a, b) {
  const countsA = parseFormula(a);
  const countsB = parseFormula(b);
  if (!countsA || !countsB) return false;
  return hillFormula(countsA) === hillFormula(countsB);
}

/**
 * Converts grams to moles (rounded to 4 decimal places). Returns null if M <= 0 or invalid.
 * @param {number} g
 * @param {number} M
 * @returns {number | null}
 */
export function gramsToMoles(g, M) {
  if (typeof g !== 'number' || !Number.isFinite(g) || typeof M !== 'number' || !Number.isFinite(M) || M <= 0) {
    return null;
  }
  return roundTo(g / M, 4);
}

/**
 * Converts moles to grams (rounded to 3 decimal places). Returns null if M <= 0 or invalid.
 * @param {number} n
 * @param {number} M
 * @returns {number | null}
 */
export function molesToGrams(n, M) {
  if (typeof n !== 'number' || !Number.isFinite(n) || typeof M !== 'number' || !Number.isFinite(M) || M <= 0) {
    return null;
  }
  return roundTo(n * M, 3);
}

/**
 * Computes percentage difference |mine - ref| / ref * 100 rounded to 3 decimal places.
 * @param {number} mine
 * @param {number | string} reference
 * @returns {number | null}
 */
export function percentDiff(mine, reference) {
  if (typeof mine !== 'number' || !Number.isFinite(mine)) return null;
  if (reference === '' || reference === null || reference === undefined || typeof reference === 'boolean') {
    return null;
  }
  const ref = typeof reference === 'number' ? reference : Number(reference);
  if (!Number.isFinite(ref) || ref === 0) return null;
  return roundTo((Math.abs(mine - ref) / Math.abs(ref)) * 100, 3);
}

/**
 * Pure reducer for saved formulas list in localStorage.
 * @param {Array<{ formula: string, hill: string }>} state
 * @param {{ type: string, formula?: string, hill?: string }} action
 * @returns {Array<{ formula: string, hill: string }>}
 */
export function savedReducer(state, action) {
  if (!action || typeof action !== 'object') return state;

  switch (action.type) {
    case 'ADD': {
      const counts = parseFormula(action.formula);
      if (!counts) return state;
      const hill = hillFormula(counts);
      const next = [{ formula: action.formula.trim(), hill }, ...state.filter((item) => item.hill !== hill)];
      return next.slice(0, MAX_SAVED);
    }
    case 'REMOVE': {
      if (!action.hill) return state;
      const next = state.filter((item) => item.hill !== action.hill);
      return next.length === state.length ? state : next;
    }
    case 'CLEAR': {
      return state.length === 0 ? state : [];
    }
    default:
      return state;
  }
}

/**
 * Balances a simple chemical reaction equation (e.g. "H2 + O2 = H2O") using coefficients 1..10.
 * @param {string} equation
 * @returns {{ left: Array<{ formula: string, coeff: number }>, right: Array<{ formula: string, coeff: number }>, formatted: string } | null}
 */
export function balanceReaction(equation) {
  if (typeof equation !== 'string' || !equation.trim()) return null;

  const arrowMatch = equation.match(/(=|->|→)/);
  if (!arrowMatch) return null;

  const parts = equation.split(/=|->|→/);
  if (parts.length !== 2) return null;

  const parseSide = (sideStr) => {
    const tokens = sideStr
      .split('+')
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return null;
    const parsed = [];
    for (const raw of tokens) {
      const clean = raw.replace(/^\d+\s*/, '');
      const counts = parseFormula(clean);
      if (!counts) return null;
      parsed.push({ formula: clean, counts });
    }
    return parsed;
  };

  const leftSpecies = parseSide(parts[0]);
  const rightSpecies = parseSide(parts[1]);
  if (!leftSpecies || !rightSpecies) return null;

  const leftElements = new Set();
  const rightElements = new Set();
  leftSpecies.forEach((s) => Object.keys(s.counts).forEach((el) => leftElements.add(el)));
  rightSpecies.forEach((s) => Object.keys(s.counts).forEach((el) => rightElements.add(el)));

  if (leftElements.size !== rightElements.size) return null;
  for (const el of leftElements) {
    if (!rightElements.has(el)) return null;
  }

  const elements = Array.from(leftElements);
  const totalSpecies = leftSpecies.length + rightSpecies.length;
  if (totalSpecies > 6) return null;

  const coeffs = new Array(totalSpecies).fill(1);
  const leftCount = leftSpecies.length;

  const isBalanced = () => {
    for (const el of elements) {
      let sum = 0;
      for (let idx = 0; idx < leftCount; idx++) {
        sum += coeffs[idx] * (leftSpecies[idx].counts[el] || 0);
      }
      for (let idx = 0; idx < rightSpecies.length; idx++) {
        sum -= coeffs[leftCount + idx] * (rightSpecies[idx].counts[el] || 0);
      }
      if (sum !== 0) return false;
    }
    return true;
  };

  const search = (pos) => {
    if (pos === totalSpecies) {
      return isBalanced();
    }
    for (let c = 1; c <= 10; c++) {
      coeffs[pos] = c;
      if (search(pos + 1)) return true;
    }
    return false;
  };

  if (!search(0)) return null;

  const left = leftSpecies.map((s, idx) => ({ formula: s.formula, coeff: coeffs[idx] }));
  const right = rightSpecies.map((s, idx) => ({ formula: s.formula, coeff: coeffs[leftCount + idx] }));
  const fmt = (arr) => arr.map((item) => (item.coeff > 1 ? `${item.coeff}${item.formula}` : item.formula)).join(' + ');

  return {
    left,
    right,
    formatted: `${fmt(left)} = ${fmt(right)}`,
  };
}
