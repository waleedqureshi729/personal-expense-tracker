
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
            message: 'Access denied. Please login.'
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

// Add income or expense
router.post('/', authenticateToken, async (req, res) => {
    try {
        const { category_id, type, amount, description, transaction_date } = req.body;

        if (!['income', 'expense'].includes(type)) {
            return res.status(400).json({
                message: 'Type must be income or expense'
            });
        }

        if (!amount || Number(amount) <= 0) {
            return res.status(400).json({
                message: 'Amount must be greater than zero'
            });
        }

        const result = await pool.query(
            `INSERT INTO transactions
            (user_id, category_id, type, amount, description, transaction_date)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *`,
            [
                req.user.id,
                category_id || null,
                type,
                amount,
                description || '',
                transaction_date || new Date().toISOString().split('T')[0]
            ]
        );

        res.status(201).json({
            message: 'Transaction added successfully',
            transaction: result.rows[0]
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: 'Failed to add transaction'
        });
    }
});

// Get logged-in user's transactions
router.get('/', authenticateToken, async (req, res) => {
    try {
        const { type, category_id, start_date, end_date } = req.query;

        let query = `
            SELECT t.*, c.name AS category_name
            FROM transactions t
            LEFT JOIN categories c ON t.category_id = c.id
            WHERE t.user_id = $1
        `;

        const values = [req.user.id];
        let index = 2;

        if (type && ['income', 'expense'].includes(type)) {
            query += ` AND t.type = $${index++}`;
            values.push(type);
        }

        if (category_id) {
            query += ` AND t.category_id = $${index++}`;
            values.push(category_id);
        }

        if (start_date) {
            query += ` AND t.transaction_date >= $${index++}`;
            values.push(start_date);
        }

        if (end_date) {
            query += ` AND t.transaction_date <= $${index++}`;
            values.push(end_date);
        }

        query += ' ORDER BY t.transaction_date DESC, t.id DESC';

        const result = await pool.query(query, values);

        res.json({
            total: result.rows.length,
            transactions: result.rows
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: 'Failed to fetch transactions'
        });
    }
});

// Update transaction
router.put('/:id', authenticateToken, async (req, res) => {
    try {
        const { category_id, type, amount, description, transaction_date } = req.body;

        if (type && !['income', 'expense'].includes(type)) {
            return res.status(400).json({
                message: 'Type must be income or expense'
            });
        }

        if (amount !== undefined && Number(amount) <= 0) {
            return res.status(400).json({
                message: 'Amount must be greater than zero'
            });
        }

        const result = await pool.query(
            `UPDATE transactions
             SET category_id = COALESCE($1, category_id),
                 type = COALESCE($2, type),
                 amount = COALESCE($3, amount),
                 description = COALESCE($4, description),
                 transaction_date = COALESCE($5, transaction_date)
             WHERE id = $6 AND user_id = $7
             RETURNING *`,
            [
                category_id ?? null,
                type ?? null,
                amount ?? null,
                description ?? null,
                transaction_date ?? null,
                req.params.id,
                req.user.id
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Transaction not found'
            });
        }

        res.json({
            message: 'Transaction updated successfully',
            transaction: result.rows[0]
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: 'Failed to update transaction'
        });
    }
});

// Delete transaction
router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            `DELETE FROM transactions
             WHERE id = $1 AND user_id = $2
             RETURNING *`,
            [req.params.id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Transaction not found'
            });
        }

        res.json({
            message: 'Transaction deleted successfully'
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: 'Failed to delete transaction'
        });
    }
});

module.exports = router;
