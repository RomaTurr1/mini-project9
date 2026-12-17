import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  balanceReaction,
  gramsToMoles,
  hillFormula,
  massFractions,
  molarMass,
  molesToGrams,
  parseFormulaWithError,
  percentDiff,
  sameComposition,
  unknownElements,
} from '../lib/chem.js';
import { lookupPubChem, searchByFormulaPubChem } from '../api/data.js';

const VARIANT_HINTS = [
  { label: 'aspirin (C9H8O4)', formula: 'C9H8O4', pubchemName: 'aspirin' },
  { label: 'CuSO4·5H2O', formula: 'CuSO4·5H2O', pubchemName: 'copper(II) sulfate pentahydrate' },
  { label: 'K4[Fe(CN)6]', formula: 'K4[Fe(CN)6]', pubchemName: 'potassium ferrocyanide' },
  { label: 'Ca(OH)2', formula: 'Ca(OH)2', pubchemName: 'calcium hydroxide' },
  { label: 'H2O', formula: 'H2O', pubchemName: 'water' },
  { label: '2H2O', formula: '2H2O', pubchemName: 'water' },
];

export default function CalculatorPage({ elementsData, saved, dispatchSaved }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFormula = searchParams.get('f') || 'C9H8O4';

  const [formula, setFormula] = useState(initialFormula);
  const [gramsInput, setGramsInput] = useState('10');
  const [molesInput, setMolesInput] = useState('');
  const [lastEdited, setLastEdited] = useState('grams');

  // Variant 1 task: Solution mode (m = C * V * M)
  const [concC, setConcC] = useState('0.1');
  const [volV, setVolV] = useState('0.5');
  const [volUnit, setVolUnit] = useState('L');

  // PubChem verification state
  const [pubchemQuery, setPubchemQuery] = useState(initialFormula === 'C9H8O4' ? 'aspirin' : '');
  const [pubchemLoading, setPubchemLoading] = useState(false);
  const [pubchemResult, setPubchemResult] = useState(null);

  // Advanced: fastformula search
  const [fastFormulaLoading, setFastFormulaLoading] = useState(false);
  const [fastFormulaResult, setFastFormulaResult] = useState(null);

  // Advanced: reaction balancer
  const [reactionInput, setReactionInput] = useState('H2 + O2 = H2O');

  const [copiedLink, setCopiedLink] = useState(false);

  // Sync URL ?f= when formula changes via user input or URL navigation
  useEffect(() => {
    const paramF = searchParams.get('f');
    if (paramF && paramF !== formula) {
      setFormula(paramF);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const updateFormula = (nextFormula) => {
    setFormula(nextFormula);
    setPubchemResult(null);
    setFastFormulaResult(null);
    if (nextFormula.trim()) {
      setSearchParams({ f: nextFormula }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const { masses, bySymbol, loading: elementsLoading, error: elementsError } = elementsData;

  const parsed = useMemo(() => parseFormulaWithError(formula), [formula]);
  const counts = parsed.counts;

  const unknown = useMemo(
    () => (counts && masses ? unknownElements(counts, masses) : []),
    [counts, masses]
  );

  const M = useMemo(
    () => (counts && masses && unknown.length === 0 ? molarMass(counts, masses) : null),
    [counts, masses, unknown]
  );

  const fractions = useMemo(
    () => (counts && masses && unknown.length === 0 ? massFractions(counts, masses) : null),
    [counts, masses, unknown]
  );

  const hill = useMemo(() => (counts ? hillFormula(counts) : null), [counts]);

  const isSaved = useMemo(
    () => Boolean(hill && saved.some((item) => item.hill === hill)),
    [hill, saved]
  );

  // Grams <-> Moles live values
  const displayedMoles = useMemo(() => {
    if (lastEdited === 'moles') return molesInput;
    if (M === null || gramsInput.trim() === '') return '';
    const g = Number(gramsInput);
    if (!Number.isFinite(g)) return '';
    const res = gramsToMoles(g, M);
    return res === null ? '' : String(res);
  }, [lastEdited, molesInput, gramsInput, M]);

  const displayedGrams = useMemo(() => {
    if (lastEdited === 'grams') return gramsInput;
    if (M === null || molesInput.trim() === '') return '';
    const n = Number(molesInput);
    if (!Number.isFinite(n)) return '';
    const res = molesToGrams(n, M);
    return res === null ? '' : String(res);
  }, [lastEdited, gramsInput, molesInput, M]);

  // Solution mass m = C * V * M
  const solutionMass = useMemo(() => {
    if (M === null) return null;
    const c = Number(concC);
    const vRaw = Number(volV);
    if (!Number.isFinite(c) || !Number.isFinite(vRaw) || c < 0 || vRaw < 0) return null;
    const vLiters = volUnit === 'mL' ? vRaw / 1000 : vRaw;
    return Math.round((c * vLiters * M + Number.EPSILON) * 1000) / 1000;
  }, [M, concC, volV, volUnit]);

  const reactionResult = useMemo(() => balanceReaction(reactionInput), [reactionInput]);

  const handlePubChemVerify = async (e) => {
    e.preventDefault();
    setPubchemLoading(true);
    const res = await lookupPubChem(pubchemQuery);
    setPubchemResult(res);
    setPubchemLoading(false);
  };

  const handleFastFormulaSearch = async () => {
    const queryFormula = hill || formula.trim();
    if (!queryFormula) return;
    setFastFormulaLoading(true);
    const res = await searchByFormulaPubChem(queryFormula);
    setFastFormulaResult(res);
    setFastFormulaLoading(false);
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="page-grid">
      <section className="card">
        <div className="card-header">
          <div>
            <h2>Калькулятор формул</h2>
            <p className="muted">Вариант 1: aspirin (C9H8O4) и CuSO4·5H2O · Режим «Раствор»</p>
          </div>
          <div className="header-actions">
            <button type="button" className="btn-secondary" onClick={handleCopyShareLink}>
              {copiedLink ? 'Ссылка скопирована' : 'Поделиться ссылкой'}
            </button>
            {counts && (
              <button
                type="button"
                className={isSaved ? 'btn-saved' : 'btn-primary'}
                onClick={() => dispatchSaved({ type: 'ADD', formula })}
              >
                {isSaved ? 'В избранном ★' : 'Сохранить ☆'}
              </button>
            )}
          </div>
        </div>

        <label className="field-label" htmlFor="formula-input">
          Химическая формула (скобки <code>()</code>, <code>[]</code>, гидраты <code>·</code>, <code>*</code>, <code>.</code>)
        </label>
        <input
          id="formula-input"
          type="text"
          className={`formula-input ${!counts && formula.trim() ? 'input-error' : ''}`}
          value={formula}
          onChange={(e) => updateFormula(e.target.value)}
          placeholder="Например: CuSO4·5H2O или K4[Fe(CN)6]"
          autoComplete="off"
          spellCheck="false"
        />

        <div className="hints-row">
          <span className="muted">Подсказки:</span>
          {VARIANT_HINTS.map((hint) => (
            <button
              key={hint.label}
              type="button"
              className="chip"
              onClick={() => {
                updateFormula(hint.formula);
                setPubchemQuery(hint.pubchemName);
              }}
            >
              {hint.label}
            </button>
          ))}
        </div>

        {elementsLoading && <p className="info-banner">Загрузка таблицы атомных масс…</p>}
        {elementsError && <p className="error-banner">{elementsError}</p>}

        {!counts && (
          <div className="error-box" role="alert">
            <p className="error-title">{parsed.errorMessage}</p>
            {formula.length > 0 && parsed.errorIndex !== null && (
              <div className="error-highlight" aria-label="Место ошибки в формуле">
                <code>
                  <span>{formula.slice(0, parsed.errorIndex)}</span>
                  <mark className="error-char">
                    {formula[parsed.errorIndex] || '␣'}
                  </mark>
                  <span>{formula.slice(parsed.errorIndex + 1)}</span>
                </code>
              </div>
            )}
          </div>
        )}

        {counts && unknown.length > 0 && (
          <div className="warn-box">
            Формула разобрана, но неизвестны элементы: <strong>{unknown.join(', ')}</strong>. Молярная масса не рассчитана.
          </div>
        )}

        {counts && (
          <>
            <div className="stats-grid">
              <div className="stat-box">
                <span className="stat-label">Молярная масса (M)</span>
                <strong className="stat-value">
                  {M !== null ? `${M} г/моль` : '—'}
                </strong>
              </div>
              <div className="stat-box">
                <span className="stat-label">Формула Хилла</span>
                <strong className="stat-value">{hill}</strong>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Элемент</th>
                    <th>Атомов</th>
                    <th>Атомная масса</th>
                    <th>Массовая доля</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(counts).map(([sym, count]) => {
                    const elInfo = bySymbol?.[sym];
                    const mass = masses?.[sym];
                    const isRadioactiveInt = elInfo && elInfo.number >= 104;
                    return (
                      <tr key={sym}>
                        <td>
                          {elInfo ? (
                            <Link to={`/element/${sym}`} className="element-link">
                              <strong>{sym}</strong> <span className="muted">({elInfo.name})</span>
                            </Link>
                          ) : (
                            <strong>{sym}</strong>
                          )}
                        </td>
                        <td>{count}</td>
                        <td>
                          {typeof mass === 'number' ? (
                            <>
                              {mass}
                              {isRadioactiveInt && (
                                <span className="badge-isotope" title="Целое массовое число самого долгоживущего изотопа">
                                  изотоп
                                </span>
                              )}
                            </>
                          ) : (
                            'Неизвестен'
                          )}
                        </td>
                        <td>{fractions ? `${fractions[sym]}%` : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {M !== null && (
          <div className="subcards-grid">
            <div className="subcard">
              <h3>Пересчёт: граммы ↔ моли</h3>
              <div className="two-inputs">
                <div>
                  <label htmlFor="grams-input">Масса (г)</label>
                  <input
                    id="grams-input"
                    type="number"
                    step="any"
                    value={displayedGrams}
                    onChange={(e) => {
                      setLastEdited('grams');
                      setGramsInput(e.target.value);
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="moles-input">Количество (моль)</label>
                  <input
                    id="moles-input"
                    type="number"
                    step="any"
                    value={displayedMoles}
                    onChange={(e) => {
                      setLastEdited('moles');
                      setMolesInput(e.target.value);
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="subcard">
              <h3>Режим «Раствор» (вариант 1)</h3>
              <p className="muted small">m = C × V × M</p>
              <div className="two-inputs">
                <div>
                  <label htmlFor="conc-input">Концентрация C (моль/л)</label>
                  <input
                    id="conc-input"
                    type="number"
                    min="0"
                    step="any"
                    value={concC}
                    onChange={(e) => setConcC(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="vol-input">Объём V</label>
                  <div className="input-with-select">
                    <input
                      id="vol-input"
                      type="number"
                      min="0"
                      step="any"
                      value={volV}
                      onChange={(e) => setVolV(e.target.value)}
                    />
                    <select value={volUnit} onChange={(e) => setVolUnit(e.target.value)} aria-label="Единица объёма">
                      <option value="L">л</option>
                      <option value="mL">мл</option>
                    </select>
                  </div>
                </div>
              </div>
              <p className="solution-result">
                Необходимая масса вещества: <strong>{solutionMass !== null ? `${solutionMass} г` : '—'}</strong>
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Сверка с базой данных PubChem</h2>
        <p className="muted">
          Запрос отправляется только по нажатию кнопки. Повторная сверка берётся из кэша (Map).
        </p>

        <form onSubmit={handlePubChemVerify} className="inline-form">
          <input
            type="text"
            value={pubchemQuery}
            onChange={(e) => setPubchemQuery(e.target.value)}
            placeholder="Английское название (например: aspirin)"
            aria-label="Английское название вещества для PubChem"
          />
          <button type="submit" className="btn-primary" disabled={pubchemLoading}>
            {pubchemLoading ? 'Запрос…' : 'Сверить с PubChem'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleFastFormulaSearch}
            disabled={fastFormulaLoading || (!hill && !formula.trim())}
          >
            {fastFormulaLoading ? 'Поиск…' : 'Найти по формуле (fastformula)'}
          </button>
        </form>

        {pubchemResult && !pubchemResult.ok && (
          <div className="error-box">{pubchemResult.error}</div>
        )}

        {pubchemResult && pubchemResult.ok && (
          <div className="pubchem-compare">
            <div className="pubchem-details">
              <div className="pubchem-badges">
                <span className="badge">CID: {pubchemResult.cid}</span>
                {pubchemResult.fromCache && <span className="badge badge-cache">из кэша</span>}
                {counts && (
                  <span
                    className={`badge ${
                      sameComposition(formula, pubchemResult.formula) ? 'badge-ok' : 'badge-warn'
                    }`}
                  >
                    {sameComposition(formula, pubchemResult.formula)
                      ? 'Состав совпадает'
                      : 'Состав отличается'}
                  </span>
                )}
              </div>
              <p>
                <strong>IUPAC:</strong> {pubchemResult.iupacName || '—'}
              </p>
              <table className="data-table compact">
                <thead>
                  <tr>
                    <th>Параметр</th>
                    <th>Наш расчёт</th>
                    <th>PubChem</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Формула</td>
                    <td>{hill || '—'}</td>
                    <td>{pubchemResult.formula}</td>
                  </tr>
                  <tr>
                    <td>Молярная масса</td>
                    <td>{M !== null ? `${M} г/моль` : '—'}</td>
                    <td>{pubchemResult.molecularWeight} г/моль</td>
                  </tr>
                  <tr>
                    <td>Расхождение</td>
                    <td colSpan="2">
                      {M !== null
                        ? `${percentDiff(M, pubchemResult.molecularWeight)}%`
                        : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="pubchem-image-box">
              <img
                src={pubchemResult.imageUrl}
                alt={`Структурная формула ${pubchemQuery}`}
                className="pubchem-img"
              />
            </div>
          </div>
        )}

        {fastFormulaResult && !fastFormulaResult.ok && (
          <div className="warn-box">{fastFormulaResult.error}</div>
        )}

        {fastFormulaResult && fastFormulaResult.ok && (
          <div className="fastformula-box">
            <p>
              Найдено соединений в PubChem для <strong>{hill || formula}</strong>: {fastFormulaResult.total}
              {fastFormulaResult.fromCache && <span className="badge badge-cache">из кэша</span>}
            </p>
            <div className="cid-list">
              {fastFormulaResult.cids.map((cid) => (
                <a
                  key={cid}
                  href={`https://pubchem.ncbi.nlm.nih.gov/compound/${cid}`}
                  target="_blank"
                  rel="noreferrer"
                  className="cid-chip"
                >
                  CID {cid}
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Уравнивание простых реакций</h2>
        <p className="muted">Перебор коэффициентов 1–10 с проверкой баланса каждого элемента</p>
        <div className="hints-row">
          {['H2 + O2 = H2O', 'Fe + O2 = Fe2O3', 'CH4 + O2 = CO2 + H2O'].map((eq) => (
            <button key={eq} type="button" className="chip" onClick={() => setReactionInput(eq)}>
              {eq}
            </button>
          ))}
        </div>
        <input
          type="text"
          className="formula-input"
          value={reactionInput}
          onChange={(e) => setReactionInput(e.target.value)}
          placeholder="Например: H2 + O2 = H2O"
          aria-label="Уравнение химической реакции"
        />
        {reactionResult ? (
          <p className="reaction-ok">
            Уравнено: <strong>{reactionResult.formatted}</strong>
          </p>
        ) : (
          <p className="muted">
            Не удалось уравнять (проверьте синтаксис вида <code>A + B = C</code> и коэффициенты в пределах 1–10).
          </p>
        )}
      </section>
    </div>
  );
}
