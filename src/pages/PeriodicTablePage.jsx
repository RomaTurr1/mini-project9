import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

export default function PeriodicTablePage({ elementsData }) {
  const { elements, loading, error } = elementsData;
  const [search, setSearch] = useState('');

  const filteredSymbols = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return new Set(
      elements
        .filter(
          (el) =>
            el.symbol.toLowerCase().includes(q) ||
            el.name.toLowerCase().includes(q) ||
            String(el.number) === q
        )
        .map((el) => el.symbol)
    );
  }, [elements, search]);

  if (loading) return <div className="card">Загрузка таблицы Менделеева…</div>;
  if (error) return <div className="card error-box">{error}</div>;

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Интерактивная таблица Менделеева ({elements.length} элементов)</h2>
          <p className="muted">
            Нажмите на элемент для подробностей. Элементы 104–119 отмечены <code>*</code> — указано целое массовое число изотопа.
          </p>
        </div>
        <input
          type="search"
          className="search-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск: Fe, Iron, 26…"
          aria-label="Поиск элемента"
        />
      </div>

      <div className="periodic-scroll">
        <div className="periodic-grid">
          {elements.map((el) => {
            const dimmed = filteredSymbols && !filteredSymbols.has(el.symbol);
            const isSuperheavy = el.number >= 104;
            return (
              <Link
                key={el.symbol}
                to={`/element/${el.symbol}`}
                className={`pt-cell ${dimmed ? 'pt-dimmed' : ''} ${isSuperheavy ? 'pt-superheavy' : ''}`}
                style={{
                  gridColumn: el.xpos,
                  gridRow: el.ypos,
                }}
                title={`${el.number} ${el.name} (${el.atomic_mass})`}
              >
                <span className="pt-num">
                  {el.number}
                  {isSuperheavy ? '*' : ''}
                </span>
                <strong className="pt-sym">{el.symbol}</strong>
                <span className="pt-mass">
                  {typeof el.atomic_mass === 'number'
                    ? Number.isInteger(el.atomic_mass)
                      ? el.atomic_mass
                      : el.atomic_mass.toFixed(2)
                    : '—'}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
