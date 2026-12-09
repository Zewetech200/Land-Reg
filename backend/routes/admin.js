const express = require('express');
const db = require('../database');
const router = express.Router();

// Get all users (Admin only)
router.get('/users', (req, res) => {
    db.all('SELECT id, username, role, name, phone, wallet_address, nrc FROM users WHERE role != "admin"', [], (err, users) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ users });
    });
});

// Delete user (Admin only)
router.delete('/users/:id', (req, res) => {
    const { id } = req.params;

    db.run('DELETE FROM users WHERE id = ?', [id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, message: 'User deleted successfully' });
    });
});

module.exports = router;
