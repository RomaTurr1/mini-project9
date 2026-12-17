import { useEffect, useReducer, useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { loadElements } from './api/data.js';
import { initialSaved, savedReducer } from './lib/chem.js';
import { loadSavedFromStorage, saveSavedToStorage } from './lib/storage.js';
import CalculatorPage from './pages/CalculatorPage.jsx';
import ElementDetailPage from './pages/ElementDetailPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import PeriodicTablePage from './pages/PeriodicTablePage.jsx';
import SavedPage from './pages/SavedPage.jsx';

export default function App() {
  const [elementsData, setElementsData] = useState({
    elements: [],
    masses: null,
    bySymbol: null,
    loading: true,
    error: null,
  });

  const [saved, dispatchSaved] = useReducer(savedReducer, initialSaved, loadSavedFromStorage);

  useEffect(() => {
    saveSavedToStorage(saved);
  }, [saved]);

  useEffect(() => {
    let active = true;
    loadElements()
      .then((data) => {
        if (!active) return;
        setElementsData({ ...data, loading: false, error: null });
      })
      .catch((err) => {
        if (!active) return;
        setElementsData({
          elements: [],
          masses: null,
          bySymbol: null,
          loading: false,
          error: err?.message || 'Не удалось загрузить таблицу Менделеева',
        });
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand">
            Химический калькулятор
          </NavLink>
          <nav className="nav-links" aria-label="Основная навигация">
            <NavLink to="/" end className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              Калькулятор
            </NavLink>
            <NavLink to="/table" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              Таблица Менделеева
            </NavLink>
            <NavLink to="/saved" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              Избранное ({saved.length})
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="main-content">
        <Routes>
          <Route
            path="/"
            element={
              <CalculatorPage
                elementsData={elementsData}
                saved={saved}
                dispatchSaved={dispatchSaved}
              />
            }
          />
          <Route path="/table" element={<PeriodicTablePage elementsData={elementsData} />} />
          <Route path="/element/:symbol" element={<ElementDetailPage elementsData={elementsData} />} />
          <Route
            path="/saved"
            element={
              <SavedPage
                elementsData={elementsData}
                saved={saved}
                dispatchSaved={dispatchSaved}
              />
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
}
