import { Link } from 'react-router-dom';
import { molarMass, parseFormula } from '../lib/chem.js';

export default function SavedPage({ elementsData, saved, dispatchSaved }) {
  const { masses } = elementsData;

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Избранные формулы ({saved.length}/20)</h2>
          <p className="muted">Хранятся в localStorage и управляются через savedReducer</p>
        </div>
        {saved.length > 0 && (
          <button
            type="button"
            className="btn-danger"
            onClick={() => dispatchSaved({ type: 'CLEAR' })}
          >
            Очистить всё
          </button>
        )}
      </div>

      {saved.length === 0 ? (
        <div className="empty-state">
          <p>Список избранных формул пока пуст.</p>
          <Link to="/" className="btn-primary">
            Перейти к калькулятору
          </Link>
        </div>
      ) : (
        <ul className="saved-list">
          {saved.map((item) => {
            const counts = parseFormula(item.formula);
            const M = counts && masses ? molarMass(counts, masses) : null;
            return (
              <li key={item.hill} className="saved-item">
                <div className="saved-info">
                  <Link
                    to={`/?f=${encodeURIComponent(item.formula)}`}
                    className="saved-formula"
                  >
                    {item.formula}
                  </Link>
                  <span className="muted">
                    Хилл: {item.hill} · M = {M !== null ? `${M} г/моль` : '—'}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => dispatchSaved({ type: 'REMOVE', hill: item.hill })}
                >
                  Удалить
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
