
const express = require('express');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const router = express.Router();

// ======================================
// JWT AUTHENTICATION
// ======================================
function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            message: 'Authentication token required'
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
}

function validMonth(month) {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

// ======================================
// GET ALL BUDGETS
// ======================================
router.get('/', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                b.id,
                b.user_id,
                b.category_id,
                b.amount,
                TO_CHAR(b.month, 'YYYY-MM') AS month,
                COALESCE(c.name, 'General Budget') AS category_name
             FROM budgets b
             LEFT JOIN categories c ON c.id = b.category_id
             WHERE b.user_id = $1
             ORDER BY b.month DESC, b.id DESC`,
            [req.user.id]
        );

        res.json({
            total: result.rows.length,
            budgets: result.rows
        });
    } catch (error) {
        console.error('Get budgets error:', error);
        res.status(500).json({
            message: 'Failed to fetch budgets'
        });
    }
});

// ======================================
// GET BUDGETS FOR A MONTH
// ======================================
router.get('/month/:month', authenticateToken, async (req, res) => {
    try {
        const { month } = req.params;

        if (!validMonth(month)) {
            return res.status(400).json({
                message: 'Invalid month format. Use YYYY-MM.'
            });
        }

        const result = await pool.query(
            `SELECT
                b.id,
                b.category_id,
                b.amount,
                TO_CHAR(b.month, 'YYYY-MM') AS month,
                COALESCE(c.name, 'General Budget') AS category_name
             FROM budgets b
             LEFT JOIN categories c ON c.id = b.category_id
             WHERE b.user_id = $1
             AND b.month = $2::date
             ORDER BY b.id DESC`,
            [req.user.id, `${month}-01`]
        );

        res.json({
            total: result.rows.length,
            budgets: result.rows
        });
    } catch (error) {
        console.error('Monthly budgets error:', error);
        res.status(500).json({
            message: 'Failed to fetch monthly budgets'
        });
    }
});

// ======================================
// BUDGET VS ACTUAL EXPENSES
// ======================================
router.get('/comparison/:month', authenticateToken, async (req, res) => {
    try {
        const { month } = req.params;

        if (!validMonth(month)) {
            return res.status(400).json({
                message: 'Invalid month format. Use YYYY-MM.'
            });
        }

        const result = await pool.query(
            `SELECT
                b.id AS budget_id,
                b.category_id,
                COALESCE(c.name, 'General Budget') AS category_name,
                b.amount AS budget_amount,
                COALESCE(SUM(t.amount), 0) AS actual_expenses
             FROM budgets b
             LEFT JOIN categories c
                ON c.id = b.category_id
             LEFT JOIN transactions t
                ON t.category_id = b.category_id
                AND t.user_id = b.user_id
                AND t.type = 'expense'
                AND t.transaction_date >= $2::date
                AND t.transaction_date < ($2::date + INTERVAL '1 month')
             WHERE b.user_id = $1
                AND b.month = $2::date
             GROUP BY b.id, b.category_id, c.name, b.amount
             ORDER BY category_name`,
            [req.user.id, `${month}-01`]
        );

        const budgets = result.rows.map((item) => {
            const budget = Number(item.budget_amount);
            const spent = Number(item.actual_expenses);

            return {
                ...item,
                budget_amount: budget,
                actual_expenses: spent,
                remaining: budget - spent,
                percentage: budget > 0
                    ? Math.round((spent / budget) * 100)
                    : 0,
                exceeded: spent > budget
            };
        });

        const totalBudget = budgets.reduce(
            (sum, item) => sum + item.budget_amount,
            0
        );

        const totalSpent = budgets.reduce(
            (sum, item) => sum + item.actual_expenses,
            0
        );

        res.json({
            month,
            totalBudget,
            totalSpent,
            remaining: totalBudget - totalSpent,
            budgets
        });
    } catch (error) {
        console.error('Budget comparison error:', error);
        res.status(500).json({
            message: 'Failed to compare budgets and expenses'
        });
    }
});

// ======================================
// ADD NEW BUDGET
// ======================================
router.post('/', authenticateToken, async (req, res) => {
    try {
        const { category_id, amount, month } = req.body;

        const budgetAmount = Number(amount);

        if (!Number.isFinite(budgetAmount) || budgetAmount <= 0) {
            return res.status(400).json({
                message: 'Enter a valid budget amount greater than zero'
            });
        }

        if (!month || !validMonth(month)) {
            return res.status(400).json({
                message: 'Enter a valid month in YYYY-MM format'
            });
        }

        let categoryId = null;

        if (category_id !== undefined && category_id !== null && category_id !== '') {
            categoryId = Number(category_id);

            if (!Number.isInteger(categoryId) || categoryId <= 0) {
                return res.status(400).json({
                    message: 'Invalid category'
                });
            }

            const category = await pool.query(
                `SELECT id FROM categories
                 WHERE id = $1
                 AND type = 'expense'
                 AND (user_id = $2 OR user_id IS NULL)`,
                [categoryId, req.user.id]
            );

            if (category.rows.length === 0) {
                return res.status(400).json({
                    message: 'Invalid expense category'
                });
            }
        }

        const result = await pool.query(
            `INSERT INTO budgets (user_id, category_id, amount, month)
             VALUES ($1, $2, $3, $4::date)
             RETURNING id, user_id, category_id, amount,
             TO_CHAR(month, 'YYYY-MM') AS month`,
            [req.user.id, categoryId, budgetAmount, `${month}-01`]
        );

        res.status(201).json({
            message: 'Budget added successfully',
            budget: result.rows[0]
        });
    } catch (error) {
        console.error('Add budget error:', error);
        res.status(500).json({
            message: 'Failed to add budget'
        });
    }
});

// ======================================
// UPDATE BUDGET
// ======================================
router.put('/:id', authenticateToken, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { category_id, amount, month } = req.body;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Invalid budget ID'
            });
        }

        const budgetAmount = Number(amount);

        if (!Number.isFinite(budgetAmount) || budgetAmount <= 0) {
            return res.status(400).json({
                message: 'Enter a valid budget amount'
            });
        }

        if (!month || !validMonth(month)) {
            return res.status(400).json({
                message: 'Enter a valid month in YYYY-MM format'
            });
        }

        let categoryId = null;

        if (category_id !== undefined && category_id !== null && category_id !== '') {
            categoryId = Number(category_id);

            if (!Number.isInteger(categoryId) || categoryId <= 0) {
                return res.status(400).json({
                    message: 'Invalid category'
                });
            }

            const category = await pool.query(
                `SELECT id FROM categories
                 WHERE id = $1
                 AND type = 'expense'
                 AND (user_id = $2 OR user_id IS NULL)`,
                [categoryId, req.user.id]
            );

            if (category.rows.length === 0) {
                return res.status(400).json({
                    message: 'Invalid expense category'
                });
            }
        }

        const result = await pool.query(
            `UPDATE budgets
             SET category_id = $1, amount = $2, month = $3::date
             WHERE id = $4 AND user_id = $5
             RETURNING id, user_id, category_id, amount,
             TO_CHAR(month, 'YYYY-MM') AS month`,
            [categoryId, budgetAmount, `${month}-01`, id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Budget not found'
            });
        }

        res.json({
            message: 'Budget updated successfully',
            budget: result.rows[0]
        });
    } catch (error) {
        console.error('Update budget error:', error);
        res.status(500).json({
            message: 'Failed to update budget'
        });
    }
});

// ======================================
// DELETE BUDGET
// ======================================
router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Invalid budget ID'
            });
        }

        const result = await pool.query(
            `DELETE FROM budgets
             WHERE id = $1 AND user_id = $2
             RETURNING id`,
            [id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Budget not found'
            });
        }

        res.json({
            message: 'Budget deleted successfully'
        });
    } catch (error) {
        console.error('Delete budget error:', error);
        res.status(500).json({
            message: 'Failed to delete budget'
        });
    }
});

module.exports = router;
