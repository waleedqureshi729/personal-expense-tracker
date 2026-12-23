
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const getToday = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const initialForm = {
    category_id: '',
    type: 'expense',
    amount: '',
    description: '',
    transaction_date: getToday()
};

function Transactions() {
    const navigate = useNavigate();

    const [transactions, setTransactions] = useState([]);
    const [categories, setCategories] = useState([]);
    const [formData, setFormData] = useState(initialForm);

    const [editingId, setEditingId] = useState(null);
    const [filterType, setFilterType] = useState('');
    const [filterCategory, setFilterCategory] = useState('');

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const fetchCategories = async () => {
        try {
            const response = await api.get('/categories');
            setCategories(response.data.categories || []);
        } catch (err) {
            setError(err.response?.data?.message || 'Unable to load categories.');
        }
    };

    const fetchTransactions = async () => {
        try {
            setLoading(true);
            setError('');

            const params = {};

            if (filterType) params.type = filterType;
            if (filterCategory) params.category_id = filterCategory;

            const response = await api.get('/transactions', { params });

            setTransactions(response.data.transactions || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to load transactions.'
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    useEffect(() => {
        fetchTransactions();
    }, [filterType, filterCategory]);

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
            setError('Enter an amount greater than zero.');
            return;
        }

        const payload = {
            category_id: formData.category_id
                ? Number(formData.category_id)
                : null,
            type: formData.type,
            amount,
            description: formData.description.trim(),
            transaction_date: formData.transaction_date
        };

        try {
            setSaving(true);

            if (editingId) {
                await api.put(`/transactions/${editingId}`, payload);
                setSuccess('Transaction updated successfully!');
            } else {
                await api.post('/transactions', payload);
                setSuccess('Transaction added successfully!');
            }

            setFormData(initialForm);
            setEditingId(null);

            await fetchTransactions();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to save transaction.'
            );
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (transaction) => {
        setEditingId(transaction.id);

        setFormData({
            category_id: transaction.category_id
                ? String(transaction.category_id)
                : '',
            type: transaction.type,
            amount: String(transaction.amount),
            description: transaction.description || '',
            transaction_date: transaction.transaction_date
                ? String(transaction.transaction_date).slice(0, 10)
                : getToday()
        });

        setError('');
        setSuccess('');

        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const cancelEdit = () => {
        setEditingId(null);
        setFormData(initialForm);
        setError('');
        setSuccess('');
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this transaction?')) return;

        try {
            setError('');
            setSuccess('');

            await api.delete(`/transactions/${id}`);

            if (editingId === id) {
                cancelEdit();
            }

            setSuccess('Transaction deleted successfully!');
            await fetchTransactions();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to delete transaction.'
            );
        }
    };

    const formatAmount = (amount) =>
        `Rs. ${Number(amount || 0).toLocaleString('en-PK', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;

    const formatDate = (date) => {
        if (!date) return '-';

        const [year, month, day] = String(date).slice(0, 10).split('-');
        return `${day}/${month}/${year}`;
    };

    const availableCategories = categories.filter(
        (category) => category.type === formData.type
    );

    return (
        <div className="transactions-container">

            <header className="transactions-header">
                <div>
                    <h1>Transactions</h1>
                    <p>Manage your income and expenses</p>
                </div>

                <button
                    className="back-button"
                    onClick={() => navigate('/dashboard')}
                >
                    Back to Dashboard
                </button>
            </header>

            {error && <div className="transaction-error">{error}</div>}
            {success && <div className="transaction-success">{success}</div>}

            <section className="transaction-form-card">
                <h2>
                    {editingId ? 'Edit Transaction' : 'Add New Transaction'}
                </h2>

                <form onSubmit={handleSubmit}>
                    <div className="transaction-form-grid">

                        <div>
                            <label>Transaction Type</label>
                            <select
                                name="type"
                                value={formData.type}
                                onChange={(e) => {
                                    setFormData((previous) => ({
                                        ...previous,
                                        type: e.target.value,
                                        category_id: ''
                                    }));
                                }}
                                required
                            >
                                <option value="expense">Expense</option>
                                <option value="income">Income</option>
                            </select>
                        </div>

                        <div>
                            <label>Category</label>
                            <select
                                name="category_id"
                                value={formData.category_id}
                                onChange={handleChange}
                            >
                                <option value="">No category</option>

                                {availableCategories.map((category) => (
                                    <option key={category.id} value={category.id}>
                                        {category.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label>Amount (Rs.)</label>
                            <input
                                type="number"
                                name="amount"
                                value={formData.amount}
                                onChange={handleChange}
                                placeholder="Enter amount"
                                min="0.01"
                                step="0.01"
                                required
                            />
                        </div>

                        <div>
                            <label>Date</label>
                            <input
                                type="date"
                                name="transaction_date"
                                value={formData.transaction_date}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="full-width">
                            <label>Description</label>
                            <input
                                type="text"
                                name="description"
                                value={formData.description}
                                onChange={handleChange}
                                placeholder="Enter description"
                            />
                        </div>

                    </div>

                    <div className="transaction-form-actions">
                        <button
                            type="submit"
                            className="save-button"
                            disabled={saving}
                        >
                            {saving
                                ? 'Saving...'
                                : editingId
                                    ? 'Update Transaction'
                                    : 'Add Transaction'}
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

            <section className="transaction-list-card">
                <div className="transaction-list-header">
                    <h2>Transaction History</h2>

                    <div className="transaction-filters">
                        <select
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                        >
                            <option value="">All Types</option>
                            <option value="income">Income</option>
                            <option value="expense">Expense</option>
                        </select>

                        <select
                            value={filterCategory}
                            onChange={(e) => setFilterCategory(e.target.value)}
                        >
                            <option value="">All Categories</option>

                            {categories.map((category) => (
                                <option key={category.id} value={category.id}>
                                    {category.name} ({category.type})
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {loading ? (
                    <p className="transaction-loading">
                        Loading transactions...
                    </p>
                ) : transactions.length === 0 ? (
                    <p className="empty-transactions">
                        No transactions found. Add your first transaction!
                    </p>
                ) : (
                    <div className="transaction-table-wrapper">
                        <table className="transaction-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Description</th>
                                    <th>Category</th>
                                    <th>Type</th>
                                    <th>Amount</th>
                                    <th>Date</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {transactions.map((transaction) => (
                                    <tr key={transaction.id}>
                                        <td>{transaction.id}</td>
                                        <td>{transaction.description || '-'}</td>
                                        <td>{transaction.category_name || '-'}</td>
                                        <td>
                                            <span className={
                                                transaction.type === 'income'
                                                    ? 'income-label'
                                                    : 'expense-label'
                                            }>
                                                {transaction.type}
                                            </span>
                                        </td>
                                        <td>{formatAmount(transaction.amount)}</td>
                                        <td>
                                            {formatDate(transaction.transaction_date)}
                                        </td>
                                        <td>
                                            <div className="action-buttons">
                                                <button
                                                    className="edit-button"
                                                    onClick={() => handleEdit(transaction)}
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    className="delete-button"
                                                    onClick={() => handleDelete(transaction.id)}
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

export default Transactions;
