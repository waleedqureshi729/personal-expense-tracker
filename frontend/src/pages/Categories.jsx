
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const initialForm = {
    name: '',
    type: 'expense'
};

function Categories() {
    const navigate = useNavigate();

    const [categories, setCategories] = useState([]);
    const [formData, setFormData] = useState(initialForm);
    const [editingId, setEditingId] = useState(null);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const fetchCategories = async () => {
        try {
            setLoading(true);
            const response = await api.get('/categories');
            setCategories(response.data.categories || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to load categories.'
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setError('');
        setSuccess('');

        if (!formData.name.trim()) {
            setError('Enter a category name.');
            return;
        }

        try {
            setSaving(true);

            if (editingId) {
                await api.put(`/categories/${editingId}`, {
                    name: formData.name.trim(),
                    type: formData.type
                });

                setSuccess('Category updated successfully!');
            } else {
                await api.post('/categories', {
                    name: formData.name.trim(),
                    type: formData.type
                });

                setSuccess('Category added successfully!');
            }

            setFormData(initialForm);
            setEditingId(null);

            await fetchCategories();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to save category.'
            );
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (category) => {
        if (category.user_id === null) {
            setError('Default categories cannot be edited.');
            return;
        }

        setEditingId(category.id);

        setFormData({
            name: category.name,
            type: category.type
        });

        setError('');
        setSuccess('');

        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleDelete = async (category) => {
        if (category.user_id === null) {
            setError('Default categories cannot be deleted.');
            return;
        }

        if (!window.confirm(`Delete category "${category.name}"?`)) {
            return;
        }

        try {
            setError('');
            setSuccess('');

            await api.delete(`/categories/${category.id}`);

            setSuccess('Category deleted successfully!');

            if (editingId === category.id) {
                cancelEdit();
            }

            await fetchCategories();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to delete category.'
            );
        }
    };

    const cancelEdit = () => {
        setEditingId(null);
        setFormData(initialForm);
        setError('');
        setSuccess('');
    };

    const incomeCategories = categories.filter(
        (category) => category.type === 'income'
    );

    const expenseCategories = categories.filter(
        (category) => category.type === 'expense'
    );

    const renderCategoryList = (items) => {
        if (loading) {
            return <p className="category-empty">Loading...</p>;
        }

        if (items.length === 0) {
            return (
                <p className="category-empty">
                    No categories found.
                </p>
            );
        }

        return (
            <div className="category-items">
                {items.map((category) => (
                    <div className="category-item" key={category.id}>
                        <div>
                            <strong>{category.name}</strong>

                            {category.user_id === null && (
                                <small className="default-category">
                                    Default
                                </small>
                            )}
                        </div>

                        <div className="action-buttons">
                            <button
                                className="edit-button"
                                disabled={category.user_id === null}
                                onClick={() => handleEdit(category)}
                            >
                                Edit
                            </button>

                            <button
                                className="delete-button"
                                disabled={category.user_id === null}
                                onClick={() => handleDelete(category)}
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div className="categories-container">

            <header className="categories-header">
                <div>
                    <h1>Categories</h1>
                    <p>Manage your income and expense categories.</p>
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

            <section className="category-form-card">
                <h2>
                    {editingId ? 'Edit Category' : 'Add New Category'}
                </h2>

                <form onSubmit={handleSubmit}>
                    <div className="category-form-grid">

                        <div>
                            <label>Category Name</label>

                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="Example: Food, Salary, Transport"
                                maxLength={60}
                                required
                            />
                        </div>

                        <div>
                            <label>Category Type</label>

                            <select
                                name="type"
                                value={formData.type}
                                onChange={handleChange}
                            >
                                <option value="expense">Expense</option>
                                <option value="income">Income</option>
                            </select>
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
                                    ? 'Update Category'
                                    : 'Add Category'}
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

            <section className="category-list-grid">

                <div className="category-list-card">
                    <h2>Income Categories</h2>

                    {renderCategoryList(incomeCategories)}

                    <p className="category-count">
                        Total: {incomeCategories.length}
                    </p>
                </div>

                <div className="category-list-card">
                    <h2>Expense Categories</h2>

                    {renderCategoryList(expenseCategories)}

                    <p className="category-count">
                        Total: {expenseCategories.length}
                    </p>
                </div>

            </section>

        </div>
    );
}

export default Categories;
