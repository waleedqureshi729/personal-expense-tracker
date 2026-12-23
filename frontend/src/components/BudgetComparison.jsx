import { useEffect, useState } from 'react';
import api from '../services/api';

function BudgetComparison() {
    const [month, setMonth] = useState(
        new Date().toISOString().slice(0, 7)
    );
    const [data, setData] = useState({
        totalBudget: 0,
        totalSpent: 0,
        budgets: []
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        fetchComparison();
    }, [month]);

    const fetchComparison = async () => {
        try {
            setLoading(true);
            setError('');

            const response = await api.get(
                `/budgets/comparison/${month}`
            );

            setData(response.data);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to load budget comparison.'
            );
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount) => {
        return `Rs. ${Number(amount || 0).toLocaleString('en-PK', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };

    const overallPercentage = data.totalBudget > 0
        ? Math.round((data.totalSpent / data.totalBudget) * 100)
        : 0;

    return (
        <section className="budget-comparison">
            <div className="section-heading">
                <div>
                    <h2>Budget vs Actual Expenses</h2>
                    <p>Compare your planned budget with your spending.</p>
                </div>

                <input
                    type="month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                />
            </div>

            {loading ? (
                <p>Loading budget comparison...</p>
            ) : error ? (
                <p className="error-message">{error}</p>
            ) : (
                <>
                    <div className="comparison-summary">
                        <div className="comparison-card">
                            <span>Total Budget</span>
                            <h3>{formatCurrency(data.totalBudget)}</h3>
                        </div>

                        <div className="comparison-card">
                            <span>Actual Expenses</span>
                            <h3>{formatCurrency(data.totalSpent)}</h3>
                        </div>

                        <div className="comparison-card">
                            <span>Remaining Budget</span>
                            <h3 className={
                                data.totalBudget - data.totalSpent < 0
                                    ? 'negative-amount'
                                    : 'positive-amount'
                            }>
                                {formatCurrency(
                                    data.totalBudget - data.totalSpent
                                )}
                            </h3>
                        </div>
                    </div>

                    <div className="overall-progress">
                        <div className="progress-heading">
                            <strong>Overall Budget Usage</strong>
                            <span>{overallPercentage}%</span>
                        </div>

                        <div className="progress-track">
                            <div
                                className={`progress-fill ${
                                    overallPercentage > 100 ? 'over-budget' : ''
                                }`}
                                style={{
                                    width: `${Math.min(overallPercentage, 100)}%`
                                }}
                            />
                        </div>
                    </div>

                    <h3 className="comparison-subheading">
                        Category Breakdown
                    </h3>

                    {data.budgets.length === 0 ? (
                        <p>No budgets found for this month. Add a budget first.</p>
                    ) : (
                        <div className="comparison-list">
                            {data.budgets.map((item) => (
                                <div
                                    className="comparison-item"
                                    key={item.budget_id}
                                >
                                    <div className="comparison-item-heading">
                                        <strong>{item.category_name}</strong>
                                        <span className={
                                            item.exceeded
                                                ? 'negative-amount'
                                                : 'positive-amount'
                                        }>
                                            {item.exceeded
                                                ? 'Over budget'
                                                : 'Within budget'}
                                        </span>
                                    </div>

                                    <div className="comparison-values">
                                        <span>
                                            Spent: {formatCurrency(item.actual_expenses)}
                                        </span>
                                        <span>
                                            Budget: {formatCurrency(item.budget_amount)}
                                        </span>
                                    </div>

                                    <div className="progress-track">
                                        <div
                                            className={`progress-fill ${
                                                item.exceeded ? 'over-budget' : ''
                                            }`}
                                            style={{
                                                width: `${Math.min(item.percentage, 100)}%`
                                            }}
                                        />
                                    </div>

                                    <div className="comparison-values">
                                        <span>
                                            {item.percentage}% used
                                        </span>
                                        <span>
                                            Remaining: {formatCurrency(item.remaining)}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}
        </section>
    );
}

export default BudgetComparison;