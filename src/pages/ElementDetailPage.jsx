import { Link, useParams } from 'react-router-dom';

export default function ElementDetailPage({ elementsData }) {
  const { symbol } = useParams();
  const { bySymbol, loading, error } = elementsData;

  if (loading) return <div className="card">Загрузка данных элемента…</div>;
  if (error) return <div className="card error-box">{error}</div>;

  const element = bySymbol?.[symbol];
  if (!element) {
    return (
      <div className="card">
        <h2>Элемент «{symbol}» не найден</h2>
        <p className="muted">Проверьте символ элемента или выберите его из таблицы Менделеева.</p>
        <Link to="/table" className="btn-primary">
          Открыть таблицу Менделеева
        </Link>
      </div>
    );
  }

  const isIsotopeInt = element.number >= 104;

  return (
    <section className="card element-detail">
      <div className="card-header">
        <div>
          <span className="muted">Атомный номер #{element.number}</span>
          <h2>
            {element.symbol} — {element.name}
          </h2>
        </div>
        <Link to="/table" className="btn-secondary">
          ← К таблице
        </Link>
      </div>

      <div className="stats-grid">
        <div className="stat-box">
          <span className="stat-label">Атомная масса</span>
          <strong className="stat-value">
            {element.atomic_mass}
            {isIsotopeInt && ' (массовое число изотопа)'}
          </strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Категория</span>
          <strong className="stat-value">{element.category || '—'}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Позиция (группа / период)</span>
          <strong className="stat-value">
            {element.xpos} / {element.ypos}
          </strong>
        </div>
      </div>

      {isIsotopeInt && (
        <div className="warn-box">
          Для элементов 104–119 в наборе данных <code>Periodic-Table-JSON</code> в поле <code>atomic_mass</code> указано целое число (массовое число наиболее долгоживущего или предсказанного изотопа), так как стабильных изотопов нет.
        </div>
      )}

      <div className="element-summary">
        <h3>Описание</h3>
        <p>{element.summary || 'Описание отсутствует.'}</p>
      </div>
    </section>
  );
}
