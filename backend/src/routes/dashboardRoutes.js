
const express = require('express');
const router = express.Router();

const pool = require('../config/db');
const jwt = require('jsonwebtoken');

// Authentication middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            message: 'Please login first'
        });
    }

    jwt.verify(token, process.env.JWT_SECRET, (error, user) => {
        if (error) {
            return res.status(403).json({
                message: 'Invalid or expired token'
            });
        }

        req.user = user;
        next();
    });
};

// DASHBOARD SUMMARY
router.get('/summary', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                COALESCE(SUM(
                    CASE WHEN type = 'income' THEN amount ELSE 0 END
                ), 0) AS total_income,

                COALESCE(SUM(
                    CASE WHEN type = 'expense' THEN amount ELSE 0 END
                ), 0) AS total_expenses

             FROM transactions
             WHERE user_id = $1`,
            [req.user.id]
        );

        const totalIncome = Number(result.rows[0].total_income);
        const totalExpenses = Number(result.rows[0].total_expenses);

        res.json({
            totalIncome,
            totalExpenses,
            balance: totalIncome - totalExpenses
        });

    } catch (error) {
        console.error('Dashboard summary error:', error.message);

        res.status(500).json({
            message: 'Failed to fetch dashboard summary'
        });
    }
});

// MONTHLY INCOME AND EXPENSE REPORT
router.get('/monthly', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                TO_CHAR(
                    DATE_TRUNC('month', transaction_date),
                    'YYYY-MM'
                ) AS month,

                COALESCE(SUM(
                    CASE WHEN type = 'income' THEN amount ELSE 0 END
                ), 0) AS income,

                COALESCE(SUM(
                    CASE WHEN type = 'expense' THEN amount ELSE 0 END
                ), 0) AS expenses

             FROM transactions
             WHERE user_id = $1

             GROUP BY DATE_TRUNC('month', transaction_date)
             ORDER BY DATE_TRUNC('month', transaction_date)`,
            [req.user.id]
        );

        const monthlyReport = result.rows.map((row) => ({
            month: row.month,
            income: Number(row.income),
            expenses: Number(row.expenses),
            balance: Number(row.income) - Number(row.expenses)
        }));

        res.json({
            monthlyReport
        });

    } catch (error) {
        console.error('Monthly report error:', error.message);

        res.status(500).json({
            message: 'Failed to fetch monthly report'
        });
    }
});

// EXPENSE BREAKDOWN BY CATEGORY
router.get('/category-breakdown', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                COALESCE(c.name, 'Uncategorized') AS category,
                SUM(t.amount) AS total

             FROM transactions t

             LEFT JOIN categories c
             ON t.category_id = c.id

             WHERE t.user_id = $1
             AND t.type = 'expense'

             GROUP BY c.name
             ORDER BY total DESC`,
            [req.user.id]
        );

        const breakdown = result.rows.map((row) => ({
            category: row.category,
            total: Number(row.total)
        }));

        res.json({
            breakdown
        });

    } catch (error) {
        console.error('Category breakdown error:', error.message);

        res.status(500).json({
            message: 'Failed to fetch category breakdown'
        });
    }
});

// RECENT TRANSACTIONS
router.get('/recent-transactions', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                t.*,
                c.name AS category_name

             FROM transactions t

             LEFT JOIN categories c
             ON t.category_id = c.id

             WHERE t.user_id = $1

             ORDER BY t.transaction_date DESC, t.id DESC

             LIMIT 5`,
            [req.user.id]
        );

        res.json({
            recentTransactions: result.rows
        });

    } catch (error) {
        console.error('Recent transactions error:', error.message);

        res.status(500).json({
            message: 'Failed to fetch recent transactions'
        });
    }
});

module.exports = router;
