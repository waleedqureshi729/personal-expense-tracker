
const express = require('express');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const router = express.Router();

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            message: 'Please login first.'
        });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({
                message: 'Invalid or expired token.'
            });
        }

        req.user = user;
        next();
    });
};

router.use(authenticateToken);

// GET categories
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, user_id, name, type, created_at
             FROM categories
             WHERE user_id = $1 OR user_id IS NULL
             ORDER BY id DESC`,
            [req.user.id]
        );

        res.json({
            total: result.rows.length,
            categories: result.rows
        });
    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: 'Unable to fetch categories.'
        });
    }
});

// POST category
router.post('/', async (req, res) => {
    try {
        const { name, type } = req.body;

        const categoryName = name?.trim();

        if (!categoryName) {
            return res.status(400).json({
                message: 'Category name is required.'
            });
        }

        if (!['income', 'expense'].includes(type)) {
            return res.status(400).json({
                message: 'Category type must be income or expense.'
            });
        }

        const existing = await pool.query(
            `SELECT id FROM categories
             WHERE LOWER(name) = LOWER($1)
             AND type = $2
             AND user_id = $3`,
            [categoryName, type, req.user.id]
        );

        if (existing.rows.length > 0) {
            return res.status(409).json({
                message: 'This category already exists.'
            });
        }

        const result = await pool.query(
            `INSERT INTO categories (user_id, name, type)
             VALUES ($1, $2, $3)
             RETURNING id, user_id, name, type, created_at`,
            [req.user.id, categoryName, type]
        );

        res.status(201).json({
            message: 'Category created successfully.',
            category: result.rows[0]
        });
    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: 'Unable to create category.'
        });
    }
});

// PUT update category
router.put('/:id', async (req, res) => {
    try {
        const { name, type } = req.body;
        const categoryName = name?.trim();

        if (!categoryName) {
            return res.status(400).json({
                message: 'Category name is required.'
            });
        }

        if (!['income', 'expense'].includes(type)) {
            return res.status(400).json({
                message: 'Invalid category type.'
            });
        }

        const result = await pool.query(
            `UPDATE categories
             SET name = $1, type = $2
             WHERE id = $3 AND user_id = $4
             RETURNING id, user_id, name, type, created_at`,
            [categoryName, type, req.params.id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Category not found or cannot be edited.'
            });
        }

        res.json({
            message: 'Category updated successfully.',
            category: result.rows[0]
        });
    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: 'Unable to update category.'
        });
    }
});

// DELETE category
router.delete('/:id', async (req, res) => {
    try {
        const result = await pool.query(
            `DELETE FROM categories
             WHERE id = $1 AND user_id = $2
             RETURNING id`,
            [req.params.id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Category not found or cannot be deleted.'
            });
        }

        res.json({
            message: 'Category deleted successfully.'
        });
    } catch (error) {
        console.error(error.message);

        if (error.code === '23503') {
            return res.status(409).json({
                message: 'This category is being used by transactions or budgets. Remove those references first.'
            });
        }

        res.status(500).json({
            message: 'Unable to delete category.'
        });
    }
});

module.exports = router;
