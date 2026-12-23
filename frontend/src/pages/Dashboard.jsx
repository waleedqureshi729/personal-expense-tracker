import { useEffect, useState } from 'react';

import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    PieChart,
    Pie,
    Cell
} from 'recharts';

import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import BudgetComparison from '../components/BudgetComparison';

const COLORS = [
    '#2563eb',
    '#16a34a',
    '#f59e0b',
    '#dc2626',
    '#9333ea',
    '#0891b2'
];

function Dashboard() {
    const navigate = useNavigate();

    const [summary, setSummary] = useState({
        totalIncome: 0,
        totalExpenses: 0,
        balance: 0
    });

    const [monthlyReport, setMonthlyReport] = useState([]);
    const [categoryBreakdown, setCategoryBreakdown] = useState([]);
    const [recentTransactions, setRecentTransactions] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const user = JSON.parse(localStorage.getItem('user') || 'null');

    useEffect(() => {
        const fetchDashboard = async () => {
            try {
                setLoading(true);
                setError('');

                const [
                    summaryResponse,
                    monthlyResponse,
                    categoryResponse,
                    recentResponse
                ] = await Promise.all([
                    api.get('/dashboard/summary'),
                    api.get('/dashboard/monthly'),
                    api.get('/dashboard/category-breakdown'),
                    api.get('/dashboard/recent-transactions')
                ]);

                setSummary({
                    totalIncome: Number(
                        summaryResponse.data.totalIncome || 0
                    ),
                    totalExpenses: Number(
                        summaryResponse.data.totalExpenses || 0
                    ),
                    balance: Number(
                        summaryResponse.data.balance || 0
                    )
                });

                setMonthlyReport(
                    monthlyResponse.data.monthlyReport || []
                );

                setCategoryBreakdown(
                    categoryResponse.data.breakdown || []
                );

                setRecentTransactions(
                    recentResponse.data.recentTransactions || []
                );

            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    'Unable to load dashboard data.'
                );

                if (
                    err.response?.status === 401 ||
                    err.response?.status === 403
                ) {
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');

                    navigate('/login', { replace: true });
                }
            } finally {
                setLoading(false);
            }
        };

        fetchDashboard();
    }, [navigate]);

    const formatAmount = (amount) => {
        return `Rs. ${Number(amount || 0).toLocaleString('en-PK', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };

    const formatDate = (date) => {
        if (!date) return '-';

        const dateString = String(date).slice(0, 10);
        const [year, month, day] = dateString.split('-');

        return `${day}/${month}/${year}`;
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');

        navigate('/login', { replace: true });
    };

    if (loading) {
        return (
            <div className="dashboard-loading">
                Loading dashboard...
            </div>
        );
    }

    return (
        <div className="dashboard-container">

            {/* HEADER */}

            <header className="dashboard-header">
                <div>
                    <h1>Expense Tracker</h1>
                    <p>Welcome, {user?.name || 'User'}!</p>
                </div>

                <button
                    className="logout-button"
                    onClick={handleLogout}
                >
                    Logout
                </button>
            </header>

            {/* NAVIGATION */}

            <nav className="dashboard-nav">
                <button
                    onClick={() => navigate('/dashboard')}
                >
                    Dashboard
                </button>

                <button
                    onClick={() => navigate('/transactions')}
                >
                    Transactions
                </button>

                <button
                    onClick={() => navigate('/categories')}
                >
                    Categories
                </button>

                <button
                    onClick={() => navigate('/budgets')}
                >
                    Budgets
                </button>
            </nav>

            <main>

                <h2>Financial Overview</h2>

                {error && (
                    <div className="error-message">
                        {error}
                    </div>
                )}

                {/* FINANCIAL SUMMARY */}

                <section className="summary-grid">

                    <div className="summary-card income-card">
                        <h3>Total Income</h3>
                        <h2>
                            {formatAmount(summary.totalIncome)}
                        </h2>
                    </div>

                    <div className="summary-card expense-card">
                        <h3>Total Expenses</h3>
                        <h2>
                            {formatAmount(summary.totalExpenses)}
                        </h2>
                    </div>

                    <div className="summary-card balance-card">
                        <h3>Current Balance</h3>
                        <h2>
                            {formatAmount(summary.balance)}
                        </h2>
                    </div>

                </section>

                {/* BUDGET COMPARISON */}

                <BudgetComparison />

                {/* CHARTS */}

                <section className="charts-grid">

                    {/* MONTHLY INCOME AND EXPENSES */}

                    <div className="chart-card">
                        <h3>Monthly Income and Expenses</h3>

                        {monthlyReport.length > 0 ? (
                            <ResponsiveContainer
                                width="100%"
                                height={300}
                            >
                                <BarChart data={monthlyReport}>

                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                    />

                                    <XAxis dataKey="month" />

                                    <YAxis />

                                    <Tooltip
                                        formatter={(value) =>
                                            formatAmount(value)
                                        }
                                    />

                                    <Legend />

                                    <Bar
                                        dataKey="income"
                                        fill="#16a34a"
                                        name="Income"
                                    />

                                    <Bar
                                        dataKey="expenses"
                                        fill="#dc2626"
                                        name="Expenses"
                                    />

                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <p>No monthly data available.</p>
                        )}
                    </div>

                    {/* EXPENSES BY CATEGORY */}

                    <div className="chart-card">
                        <h3>Expenses by Category</h3>

                        {categoryBreakdown.length > 0 ? (
                            <ResponsiveContainer
                                width="100%"
                                height={300}
                            >
                                <PieChart>

                                    <Pie
                                        data={categoryBreakdown}
                                        dataKey="total"
                                        nameKey="category"
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={100}
                                        label
                                    >
                                        {categoryBreakdown.map(
                                            (item, index) => (
                                                <Cell
                                                    key={`${item.category}-${index}`}
                                                    fill={
                                                        COLORS[
                                                            index % COLORS.length
                                                        ]
                                                    }
                                                />
                                            )
                                        )}
                                    </Pie>

                                    <Tooltip
                                        formatter={(value) =>
                                            formatAmount(value)
                                        }
                                    />

                                    <Legend />

                                </PieChart>
                            </ResponsiveContainer>
                        ) : (
                            <p>No expense categories available.</p>
                        )}
                    </div>

                </section>

                {/* RECENT TRANSACTIONS */}

                <section className="recent-card">

                    <h3>Recent Transactions</h3>

                    {recentTransactions.length > 0 ? (
                        <div className="table-wrapper">

                            <table>
                                <thead>
                                    <tr>
                                        <th>Description</th>
                                        <th>Category</th>
                                        <th>Type</th>
                                        <th>Amount</th>
                                        <th>Date</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {recentTransactions.map(
                                        (transaction) => (
                                            <tr key={transaction.id}>

                                                <td>
                                                    {transaction.description || '-'}
                                                </td>

                                                <td>
                                                    {transaction.category_name || '-'}
                                                </td>

                                                <td>
                                                    <span
                                                        className={
                                                            transaction.type === 'income'
                                                                ? 'income-label'
                                                                : 'expense-label'
                                                        }
                                                    >
                                                        {transaction.type}
                                                    </span>
                                                </td>

                                                <td>
                                                    {formatAmount(
                                                        transaction.amount
                                                    )}
                                                </td>

                                                <td>
                                                    {formatDate(
                                                        transaction.transaction_date
                                                    )}
                                                </td>

                                            </tr>
                                        )
                                    )}
                                </tbody>
                            </table>

                        </div>
                    ) : (
                        <p>
                            No transactions found. Add your first transaction!
                        </p>
                    )}

                    <button
                        className="save-button"
                        style={{ marginTop: '20px' }}
                        onClick={() => navigate('/transactions')}
                    >
                        View All Transactions
                    </button>

                </section>

            </main>

        </div>
    );
}

export default Dashboard;