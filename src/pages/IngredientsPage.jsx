import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useAppData } from '../context/AppDataContext.jsx';

const units = ['kg', 'g', 'L', 'mL', 'pcs', 'packs', 'boxes', 'bottles'];

export default function IngredientsPage() {
  const { user } = useAuth();
  const { ingredients, requests, addIngredient, archiveIngredient, restoreIngredient } = useAppData();
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [form, setForm] = useState({ name: '', category: '', defaultUnit: 'kg' });
  const [message, setMessage] = useState('');

  const visibleIngredients = useMemo(
    () =>
      ingredients
        .filter((ingredient) => (showArchived ? ingredient.archived : !ingredient.archived))
        .filter((ingredient) => ingredient.name.toLowerCase().includes(query.toLowerCase())),
    [ingredients, query, showArchived],
  );

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.name.trim()) return;
    setMessage('');
    try {
      await addIngredient(form);
      setForm({ name: '', category: '', defaultUnit: 'kg' });
      setMessage('Ingredient added.');
    } catch (error) {
      setMessage(error.message || 'Could not add ingredient.');
    }
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1>Ingredients</h1>
          <p className="muted">Employees can add items. Only the admin can archive them.</p>
        </div>
      </header>

      <section className="panel form-panel">
        <div className="panel-heading">
          <div>
            <h2>Add ingredient</h2>
            <p>For example: lavash, chicken, cabbage, or packaging.</p>
          </div>
        </div>
        <form className="inline-form" onSubmit={handleSubmit}>
          <label>
            Name
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="For example, red onion"
              required
            />
          </label>
          <label>
            Category
            <input
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value })}
              placeholder="Vegetables"
            />
          </label>
          <label>
            Unit
            <select value={form.defaultUnit} onChange={(event) => setForm({ ...form, defaultUnit: event.target.value })}>
              {units.map((unit) => <option key={unit}>{unit}</option>)}
            </select>
          </label>
          <button className="button button-primary" type="submit">Add</button>
        </form>
        {message && <p className="success-message">{message}</p>}
      </section>

      <section className="panel">
        <div className="toolbar">
          <input
            className="search-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search ingredients"
          />
          {['admin', 'super_admin'].includes(user.role) && (
            <button className="button button-ghost" onClick={() => setShowArchived((value) => !value)}>
              {showArchived ? 'Show active' : 'Show archive'}
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Category</th>
                <th>Unit</th>
                <th>Active requests</th>
                {['admin', 'super_admin'].includes(user.role) && <th className="align-right">Action</th>}
              </tr>
            </thead>
            <tbody>
              {visibleIngredients.map((ingredient) => {
                const activeCount = requests.filter(
                  (request) => request.ingredientId === ingredient.id && !['completed', 'cancelled'].includes(request.status),
                ).length;
                return (
                  <tr key={ingredient.id}>
                    <td><strong>{ingredient.name}</strong></td>
                    <td>{ingredient.category}</td>
                    <td>{ingredient.defaultUnit}</td>
                    <td>{activeCount}</td>
                    {['admin', 'super_admin'].includes(user.role) && (
                      <td className="align-right">
                        {ingredient.archived ? (
                          <button className="text-button" onClick={() => restoreIngredient(ingredient.id).catch((error) => setMessage(error.message))}>Restore</button>
                        ) : (
                          <button className="text-button danger-text" onClick={() => archiveIngredient(ingredient.id).catch((error) => setMessage(error.message))}>Archive</button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!visibleIngredients.length && <div className="empty-state">Nothing found.</div>}
      </section>
    </div>
  );
}
