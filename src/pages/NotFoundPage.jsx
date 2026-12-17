import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section className="card empty-state">
      <h2>404 — Страница не найдена</h2>
      <p className="muted">Запрошенный маршрут не существует.</p>
      <Link to="/" className="btn-primary">
        На главную
      </Link>
    </section>
  );
}
