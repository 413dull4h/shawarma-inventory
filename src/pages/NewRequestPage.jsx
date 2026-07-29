import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext.jsx';

const urgencyOptions = [
  { value: 'emergency', label: 'Emergency now', hint: 'Buy immediately' },
  { value: 'today', label: 'Need today', hint: 'By the end of the day' },
  { value: 'tomorrow', label: 'Need tomorrow', hint: 'For the next shift' },
  { value: 'day_after_tomorrow', label: 'Day after tomorrow', hint: 'Planned purchase' },
  { value: 'in_a_week', label: 'In a week', hint: 'Plan for next week' },
];

export default function NewRequestPage() {
  const navigate = useNavigate();
  const { ingredients, requests, addRequest } = useAppData();
  const activeIngredients = ingredients.filter((ingredient) => !ingredient.archived);
  const [form, setForm] = useState({
    ingredientId: activeIngredients[0]?.id ?? '',
    quantity: '',
    unit: activeIngredients[0]?.defaultUnit ?? 'kg',
    urgency: 'today',
    note: '',
  });

  const duplicate = useMemo(
    () => requests.find(
      (request) => request.ingredientId === form.ingredientId && !['completed', 'cancelled'].includes(request.status),
    ),
    [requests, form.ingredientId],
  );

  function changeIngredient(id) {
    const ingredient = ingredients.find((item) => item.id === id);
    setForm({ ...form, ingredientId: id, unit: ingredient?.defaultUnit ?? form.unit });
  }

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.ingredientId || Number(form.quantity) <= 0) return;
    setError('');
    setSubmitting(true);
    try {
      await addRequest(form);
      navigate('/dashboard');
    } catch (caught) {
      setError(caught.message || 'Could not create request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-stack narrow-page">
      <header className="page-header">
        <div>
          <p className="eyebrow">New request</p>
          <h1>What needs to be ordered?</h1>
          <p className="muted">Choose the ingredient, quantity, and urgency.</p>
        </div>
      </header>

      <form className="panel request-form" onSubmit={handleSubmit}>
        <label>
          Ingredient
          <select value={form.ingredientId} onChange={(event) => changeIngredient(event.target.value)} required>
            {activeIngredients.map((ingredient) => (
              <option key={ingredient.id} value={ingredient.id}>{ingredient.name}</option>
            ))}
          </select>
        </label>

        {duplicate && (
          <div className="duplicate-warning">
            <strong>An active request already exists</strong>
            <span>{duplicate.quantity} {duplicate.unit}. Check whether another request is necessary.</span>
          </div>
        )}

        <div className="form-row two-columns">
          <label>
            Quantity
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={form.quantity}
              onChange={(event) => setForm({ ...form, quantity: event.target.value })}
              placeholder="15"
              required
            />
          </label>
          <label>
            Unit
            <input value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} required />
          </label>
        </div>

        <fieldset>
          <legend>When is it needed?</legend>
          <div className="urgency-options">
            {urgencyOptions.map((option) => (
              <label key={option.value} className={`urgency-option option-${option.value}`}>
                <input
                  type="radio"
                  name="urgency"
                  value={option.value}
                  checked={form.urgency === option.value}
                  onChange={(event) => setForm({ ...form, urgency: event.target.value })}
                />
                <span className="radio-mark" />
                <span>
                  <strong>{option.label}</strong>
                  <small>{option.hint}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label>
          Note
          <textarea
            rows="4"
            value={form.note}
            onChange={(event) => setForm({ ...form, note: event.target.value })}
            placeholder="For example: only enough remains for the evening shift"
          />
        </label>

        {error && <div className="form-error">{error}</div>}

        <div className="form-actions">
          <button className="button button-ghost" type="button" onClick={() => navigate(-1)}>Cancel</button>
          <button className="button button-primary" type="submit" disabled={submitting}>{submitting ? 'Creating…' : 'Create request'}</button>
        </div>
      </form>
    </div>
  );
}
