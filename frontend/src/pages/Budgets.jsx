
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const getCurrentMonth = () => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

const initialForm = {
    category_id: '',
    amount: '',
    month: getCurrentMonth()
};

function Budgets() {
    const navigate = useNavigate();

    const [budgets, setBudgets] = useState([]);
    const [categories, setCategories] = useState([]);
    const [formData, setFormData] = useState(initialForm);

    const [editingId, setEditingId] = useState(null);
    const [filterMonth, setFilterMonth] = useState(getCurrentMonth());

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const fetchCategories = async () => {
        try {
            const response = await api.get('/categories');

            setCategories(
                (response.data.categories || []).filter(
                    (category) => category.type === 'expense'
                )
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to load categories.'
            );
        }
    };

    const fetchBudgets = async (month = filterMonth) => {
        try {
            setLoading(true);
            setError('');

            const response = await api.get(
                `/budgets/month/${month}`
            );

            setBudgets(response.data.budgets || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to load budgets.'
            );
            setBudgets([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    useEffect(() => {
        fetchBudgets(filterMonth);
    }, [filterMonth]);

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setError('');
        setSuccess('');

        const amount = Number(formData.amount);

        if (!Number.isFinite(amount) || amount <= 0) {
            setError('Budget amount must be greater than zero.');
            return;
        }

        const payload = {
            category_id: formData.category_id
                ? Number(formData.category_id)
                : null,
            amount,
            month: formData.month
        };

        try {
            setSaving(true);

            if (editingId) {
                await api.put(`/budgets/${editingId}`, payload);
                setSuccess('Budget updated successfully!');
            } else {
                await api.post('/budgets', payload);
                setSuccess('Budget added successfully!');
            }

            setFilterMonth(formData.month);
            setEditingId(null);
            setFormData({
                ...initialForm,
                month: formData.month
            });

            await fetchBudgets(formData.month);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to save budget.'
            );
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (budget) => {
        setEditingId(budget.id);

        setFormData({
            category_id: budget.category_id
                ? String(budget.category_id)
                : '',
            amount: String(budget.amount),
            month: String(budget.month).slice(0, 7)
        });

        setError('');
        setSuccess('');

        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const cancelEdit = () => {
        setEditingId(null);
        setFormData({
            ...initialForm,
            month: filterMonth
        });
        setError('');
        setSuccess('');
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this budget?')) {
            return;
        }

        try {
            setError('');
            setSuccess('');

            await api.delete(`/budgets/${id}`);

            setSuccess('Budget deleted successfully!');
            await fetchBudgets(filterMonth);

            if (editingId === id) {
                cancelEdit();
            }
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to delete budget.'
            );
        }
    };

    const formatAmount = (amount) => {
        return `Rs. ${Number(amount || 0).toLocaleString('en-PK', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };

    const totalBudget = budgets.reduce(
        (total, budget) => total + Number(budget.amount || 0),
        0
    );

    return (
        <div className="budgets-container">

            <header className="budgets-header">
                <div>
                    <h1>Monthly Budgets</h1>
                    <p>Plan and manage your monthly spending limits.</p>
                </div>

                <button
                    className="back-button"
                    onClick={() => navigate('/dashboard')}
                >
                    Back to Dashboard
                </button>
            </header>

            {error && (
                <div className="transaction-error">{error}</div>
            )}

            {success && (
                <div className="transaction-success">{success}</div>
            )}

            <section className="budget-summary-card">
                <h3>Total Budget for {filterMonth}</h3>
                <h2>{formatAmount(totalBudget)}</h2>
                <p>{budgets.length} budget(s) created</p>
            </section>

            <section className="budget-form-card">
                <h2>{editingId ? 'Edit Budget' : 'Add New Budget'}</h2>

                <form onSubmit={handleSubmit}>
                    <div className="budget-form-grid">

                        <div>
                            <label>Expense Category</label>

                            <select
                                name="category_id"
                                value={formData.category_id}
                                onChange={handleChange}
                            >
                                <option value="">General Budget</option>

                                {categories.map((category) => (
                                    <option
                                        key={category.id}
                                        value={category.id}
                                    >
                                        {category.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label>Budget Amount (Rs.)</label>

                            <input
                                type="number"
                                name="amount"
                                value={formData.amount}
                                onChange={handleChange}
                                placeholder="Enter budget amount"
                                min="0.01"
                                step="0.01"
                                required
                            />
                        </div>

                        <div>
                            <label>Budget Month</label>

                            <input
                                type="month"
                                name="month"
                                value={formData.month}
                                onChange={handleChange}
                                required
                            />
                        </div>

                    </div>

                    <div className="budget-form-actions">
                        <button
                            type="submit"
                            className="save-button"
                            disabled={saving}
                        >
                            {saving
                                ? 'Saving...'
                                : editingId
                                    ? 'Update Budget'
                                    : 'Add Budget'}
                        </button>

                        {editingId && (
                            <button
                                type="button"
                                className="cancel-button"
                                onClick={cancelEdit}
                            >
                                Cancel
                            </button>
                        )}
                    </div>
                </form>
            </section>

            <section className="budget-list-card">
                <div className="budget-list-header">
                    <h2>Budget History</h2>

                    <div>
                        <label htmlFor="budget-month-filter">
                            Select Month
                        </label>

                        <input
                            id="budget-month-filter"
                            type="month"
                            value={filterMonth}
                            onChange={(e) => setFilterMonth(e.target.value)}
                        />
                    </div>
                </div>

                {loading ? (
                    <p className="budget-empty">Loading budgets...</p>
                ) : budgets.length === 0 ? (
                    <p className="budget-empty">
                        No budgets found for this month.
                    </p>
                ) : (
                    <div className="budget-table-wrapper">
                        <table className="budget-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Category</th>
                                    <th>Month</th>
                                    <th>Budget Amount</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {budgets.map((budget) => (
                                    <tr key={budget.id}>
                                        <td>{budget.id}</td>
                                        <td>
                                            {budget.category_name || 'General Budget'}
                                        </td>
                                        <td>
                                            {String(budget.month).slice(0, 7)}
                                        </td>
                                        <td>
                                            {formatAmount(budget.amount)}
                                        </td>
                                        <td>
                                            <div className="action-buttons">
                                                <button
                                                    className="edit-button"
                                                    onClick={() => handleEdit(budget)}
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    className="delete-button"
                                                    onClick={() => handleDelete(budget.id)}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

        </div>
    );
}

export default Budgets;
