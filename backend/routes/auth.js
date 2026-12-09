const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');
const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Register
router.post('/register', (req, res) => {
    const { username, password, role, name, phone, wallet_address, nrc } = req.body;

    // Check if user exists
    db.get('SELECT * FROM users WHERE username = ? OR LOWER(wallet_address) = LOWER(?)', [username, wallet_address], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (user) {
            if (user.username === username) return res.status(400).json({ error: 'Username already exists' });
            if (user.wallet_address && user.wallet_address.toLowerCase() === wallet_address.toLowerCase()) return res.status(400).json({ error: 'Wallet address already registered' });
        }

        // Hash password
        const salt = bcrypt.genSaltSync(10);
        const hash = bcrypt.hashSync(password, salt);
        const isVerified = role === 'admin' ? 1 : 0; // Only admin is auto-verified (or manual DB seed)

        // Insert user
        db.run('INSERT INTO users (username, password, role, name, phone, wallet_address, nrc, is_verified) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [username, hash, role, name, phone, (wallet_address || '').toLowerCase(), nrc, isVerified],
            function (err) {
                if (err) return res.status(500).json({ error: err.message });

                const userId = this.lastID;
                const token = jwt.sign({ id: userId, role }, JWT_SECRET, { expiresIn: '7d' });

                res.json({
                    token,
                    user: { id: userId, username, role, name, phone, wallet_address, nrc, is_verified: isVerified },
                    message: 'Registration successful. Please wait for admin approval.'
                });
            }
        );
    });
});

// Login
router.post('/login', (req, res) => {
    const { username, password } = req.body;

    db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(401).json({ error: 'Invalid credentials' });

        const isValid = bcrypt.compareSync(password, user.password);
        if (!isValid) return res.status(401).json({ error: 'Invalid credentials' });

        if (user.role !== 'admin' && !user.is_verified) {
            return res.status(403).json({ error: 'Account pending approval. Please contact admin.' });
        }

        const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

        delete user.password;
        res.json({ token, user });
    });
});

// Get Pending Users (Admin)
router.get('/admin/pending-users', (req, res) => {
    db.all("SELECT id, username, role, name, phone, wallet_address, nrc FROM users WHERE is_verified = 0", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ users: rows });
    });
});

// Approve User (Admin)
router.post('/admin/approve-user/:id', (req, res) => {
    db.run("UPDATE users SET is_verified = 1 WHERE id = ?", [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'User approved successfully' });
    });
});

// Reject/Delete User (Admin)
router.delete('/admin/reject-user/:id', (req, res) => {
    db.run("DELETE FROM users WHERE id = ?", [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'User rejected and deleted' });
    });
});

// Wallet Login
router.post('/wallet-login', (req, res) => {
    const { wallet_address } = req.body;

    if (!wallet_address) {
        return res.status(400).json({ error: 'Wallet address is required' });
    }

    // Case-insensitive search
    db.get('SELECT * FROM users WHERE LOWER(wallet_address) = LOWER(?)', [wallet_address], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });

        if (!user) {
            // User not found, return specific code so frontend knows to redirect to register
            return res.status(404).json({ error: 'User not found', code: 'USER_NOT_FOUND' });
        }

        if (user.role !== 'admin' && !user.is_verified) {
            return res.status(403).json({ error: 'Account pending approval. Please contact admin.' });
        }

        const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

        // Don't send password back
        delete user.password;

        res.json({ token, user });
    });
});

// Link Wallet
router.post('/link-wallet', (req, res) => {
    const { wallet_address, user_id } = req.body;

    if (!wallet_address || !user_id) {
        return res.status(400).json({ error: 'Wallet address and User ID are required' });
    }

    // Check if wallet is already used by another user (case-insensitive)
    db.get('SELECT * FROM users WHERE LOWER(wallet_address) = LOWER(?)', [wallet_address], (err, existingUser) => {
        if (err) return res.status(500).json({ error: err.message });
        if (existingUser && existingUser.id !== user_id) {
            return res.status(400).json({ error: 'Wallet address already linked to another account' });
        }

        // Store in lowercase
        db.run('UPDATE users SET wallet_address = ? WHERE id = ?', [wallet_address.toLowerCase(), user_id], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, message: 'Wallet linked successfully' });
        });
    });
});

// Update Encryption Public Key
router.post('/update-public-key', (req, res) => {
    const { user_id, public_key } = req.body;
    if (!user_id || !public_key) {
        return res.status(400).json({ error: 'User ID and Public Key are required' });
    }

    db.run('UPDATE users SET encryption_public_key = ? WHERE id = ?', [public_key, user_id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, message: 'Encryption public key updated' });
    });
});

module.exports = router;
