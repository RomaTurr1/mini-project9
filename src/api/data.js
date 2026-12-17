const PERIODIC_TABLE_URL =
  'https://cdn.jsdelivr.net/gh/Bowserinator/Periodic-Table-JSON@a4859536499c2cb7ddf2666d8273e4ec98084d0a/PeriodicTableJSON.json';

let elementsPromise = null;
const pubchemCache = new Map();
const formulaSearchCache = new Map();

/**
 * Loads Periodic Table JSON once per session (deduplicating concurrent calls).
 * @returns {Promise<{ elements: Array<object>, masses: Record<string, number>, bySymbol: Record<string, object> }>}
 */
export function loadElements() {
  if (!elementsPromise) {
    elementsPromise = fetch(PERIODIC_TABLE_URL)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Ошибка загрузки таблицы Менделеева (${res.status})`);
        }
        return res.json();
      })
      .then((data) => {
        const elements = Array.isArray(data?.elements) ? data.elements : [];
        const masses = {};
        const bySymbol = {};
        for (const el of elements) {
          if (el?.symbol) {
            masses[el.symbol] = el.atomic_mass;
            bySymbol[el.symbol] = el;
          }
        }
        return { elements, masses, bySymbol };
      })
      .catch((err) => {
        elementsPromise = null;
        throw err;
      });
  }
  return elementsPromise;
}

/**
 * Looks up a compound by English name in PubChem, caching responses in a Map.
 * @param {string} name
 */
export async function lookupPubChem(name) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (!trimmed) {
    return { ok: false, error: 'Введите английское название вещества (например, aspirin)' };
  }

  const key = trimmed.toLowerCase();
  if (pubchemCache.has(key)) {
    return { ...pubchemCache.get(key), fromCache: true };
  }

  const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(
    trimmed
  )}/property/MolecularFormula,MolecularWeight,IUPACName/JSON`;

  try {
    const res = await fetch(url);
    if (res.status === 404) {
      const notFound = {
        ok: false,
        error: 'Вещество не найдено, введите английское название (например, aspirin)',
      };
      pubchemCache.set(key, notFound);
      return { ...notFound, fromCache: false };
    }
    if (!res.ok) {
      return { ok: false, error: `Ошибка PubChem (HTTP ${res.status})` };
    }
    const data = await res.json();
    const prop = data?.PropertyTable?.Properties?.[0];
    if (!prop) {
      const emptyResult = { ok: false, error: 'Вещество не найдено в ответе PubChem' };
      pubchemCache.set(key, emptyResult);
      return { ...emptyResult, fromCache: false };
    }

    const result = {
      ok: true,
      cid: prop.CID,
      formula: prop.MolecularFormula,
      molecularWeight: prop.MolecularWeight,
      iupacName: prop.IUPACName || '',
      imageUrl: `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${prop.CID}/PNG`,
    };
    pubchemCache.set(key, result);
    return { ...result, fromCache: false };
  } catch {
    return { ok: false, error: 'Ошибка сети при обращении к PubChem. Проверьте подключение.' };
  }
}

/**
 * Searches PubChem compounds by formula using fastformula endpoint, cached in a Map.
 * @param {string} formula
 */
export async function searchByFormulaPubChem(formula) {
  const trimmed = typeof formula === 'string' ? formula.trim() : '';
  if (!trimmed) {
    return { ok: false, error: 'Введите формулу для поиска в PubChem' };
  }

  const key = trimmed.toUpperCase();
  if (formulaSearchCache.has(key)) {
    return { ...formulaSearchCache.get(key), fromCache: true };
  }

  const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/fastformula/${encodeURIComponent(
    trimmed
  )}/cids/JSON`;

  try {
    const res = await fetch(url);
    if (res.status === 404) {
      const notFound = { ok: false, error: 'Соединения с такой формулой в PubChem не найдены' };
      formulaSearchCache.set(key, notFound);
      return { ...notFound, fromCache: false };
    }
    if (!res.ok) {
      return { ok: false, error: `Ошибка поиска PubChem (HTTP ${res.status})` };
    }
    const data = await res.json();
    const cids = Array.isArray(data?.IdentifierList?.CID) ? data.IdentifierList.CID : [];
    const result = {
      ok: true,
      total: cids.length,
      cids: cids.slice(0, 20),
    };
    formulaSearchCache.set(key, result);
    return { ...result, fromCache: false };
  } catch {
    return { ok: false, error: 'Ошибка сети при поиске формулы в PubChem' };
  }
}
