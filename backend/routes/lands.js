const express = require('express');
const db = require('../database');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure Multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = 'uploads/';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir);
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ storage: storage });

// Get all available lands (Marketplace)
router.get('/', (req, res) => {
    const sql = `SELECT lands.*, users.name as seller_name, users.phone as seller_phone, lands.seller_id FROM lands 
                 JOIN users ON lands.seller_id = users.id 
                 WHERE status = 'available'
                 ORDER BY created_at DESC`;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ lands: rows });
    });
});

// Get Pending Lands (Admin)
router.get('/admin/pending-lands', (req, res) => {
    const sql = `SELECT lands.*, users.name as seller_name, users.phone as seller_phone 
                 FROM lands 
                 LEFT JOIN users ON lands.seller_id = users.id 
                 WHERE status = 'pending'
                 ORDER BY created_at DESC`;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ lands: rows });
    });
});

// Approve Land (Admin)
router.post('/admin/approve-land/:id', (req, res) => {
    const sql = `UPDATE lands SET status = 'available' WHERE id = ?`;
    db.run(sql, [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Land approved and listed on marketplace' });
    });
});

// Reject Land (Admin)
router.post('/admin/reject-land/:id', (req, res) => {
    const sql = `UPDATE lands SET status = 'rejected' WHERE id = ?`; // Or delete
    db.run(sql, [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Land rejected' });
    });
});

// Get My Lands (Seller/Buyer) - MUST be before /:id route
router.get('/my-lands', (req, res) => {
    const { user_id, role } = req.query;
    let sql = '';

    if (role === 'seller') {
        sql = `SELECT lands.*, users.name as buyer_name FROM lands 
               LEFT JOIN users ON lands.buyer_id = users.id 
               WHERE seller_id = ?
               ORDER BY created_at DESC`;
    } else if (role === 'buyer') {
        sql = `SELECT lands.*, users.name as seller_name, users.phone as seller_phone FROM lands 
               JOIN users ON lands.seller_id = users.id 
               WHERE buyer_id = ?
               ORDER BY created_at DESC`;
    } else {
        return res.status(400).json({ error: 'Invalid role' });
    }

    db.all(sql, [user_id], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ lands: rows });
    });
});

// Get All Transactions (Admin) - MUST be before /:id route
router.get('/transactions', (req, res) => {
    const sql = `SELECT lands.*, seller.name as seller_name, buyer.name as buyer_name 
                 FROM lands 
                 LEFT JOIN users AS seller ON lands.seller_id = seller.id 
                 LEFT JOIN users AS buyer ON lands.buyer_id = buyer.id
                 ORDER BY created_at DESC`;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ transactions: rows });
    });
});


// Add Land (Seller)
router.post('/', upload.array('documents', 5), (req, res) => {
    const { location, price, price_eth, size, description, image_url, seller_id, tx_hash, document_hash } = req.body;
    
    // Handle multiple documents (store as comma-separated or JSON)
    const document_url = req.files && req.files.length > 0 
        ? req.files.map(f => f.path).join(',') 
        : null;

    console.log('Adding Land:', { location, price, seller_id, status: 'pending', document_hash });

    // Status is 'pending' by default now
    const sql = `INSERT INTO lands (location, price, price_eth, size, description, image_url, document_url, seller_id, tx_hash, document_hash, status) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`;

    db.run(sql, [location, price, price_eth, size, description, image_url, document_url, seller_id, tx_hash, document_hash || null], function (err) {
        if (err) return res.status(400).json({ error: err.message });
        res.json({ id: this.lastID, message: 'Property submitted for approval' });
    });
});

// Update Land (Seller)
router.put('/:id', (req, res) => {
    const { location, price, price_eth, size, description, image_url, seller_id } = req.body;
    const landId = req.params.id;

    // First verify the seller owns this land
    db.get('SELECT * FROM lands WHERE id = ? AND seller_id = ?', [landId, seller_id], (err, land) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!land) return res.status(403).json({ error: 'Unauthorized or land not found' });
        if (land.status === 'sold') return res.status(400).json({ error: 'Cannot edit sold land' });

        const sql = `UPDATE lands SET location = ?, price = ?, price_eth = ?, size = ?, description = ?, image_url = ? 
                     WHERE id = ? AND seller_id = ?`;
        db.run(sql, [location, price, price_eth, size, description, image_url, landId, seller_id], function (err) {
            if (err) return res.status(400).json({ error: err.message });
            res.json({ message: 'Land updated successfully' });
        });
    });
});

// Delete Land (Seller - only if not sold, or Admin)
router.delete('/:id', (req, res) => {
    const { seller_id, role } = req.body;
    const landId = req.params.id;

    // If admin, can delete any land
    if (role === 'admin') {
        const sql = `DELETE FROM lands WHERE id = ?`;
        db.run(sql, [landId], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            if (this.changes === 0) return res.status(400).json({ error: 'Land not found' });
            res.json({ message: 'Land deleted successfully by admin' });
        });
    } else {
        // Seller can only delete their own available land
        const sql = `DELETE FROM lands WHERE id = ? AND seller_id = ? AND status = 'available'`;
        db.run(sql, [landId, seller_id], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            if (this.changes === 0) return res.status(400).json({ error: 'Cannot delete: land not found, not yours, or already sold' });
            res.json({ message: 'Land deleted successfully' });
        });
    }
});

// =============================================
// INTEGRITY DEMONSTRATION ENDPOINTS
// =============================================

// Simulate Admin Alteration (Demo) - Flags land as tampered
router.post('/simulate-alter/:id', (req, res) => {
    const landId = req.params.id;
    
    // Fetch the original hash to show the comparison in the demo
    db.get('SELECT document_hash FROM lands WHERE id = ?', [landId], (err, land) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!land) return res.status(404).json({ error: 'Land not found' });

        const originalHash = land.document_hash || '0x742d...f32b (Sample Hash)';
        // Generate a fake "altered" hash by changing the end of the original hash
        const alteredHash = originalHash.length > 10 
            ? originalHash.substring(0, originalHash.length - 8) + 'deadbeef'
            : '0x742d...beef (Altered Hash)';

        const sql = `UPDATE lands SET is_altered = 1 WHERE id = ?`;
        db.run(sql, [landId], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            if (this.changes === 0) return res.status(404).json({ error: 'Land not found' });
            
            console.log(`[DEMO] Land #${landId} has been marked as ALTERED (tampered).`);
            res.json({ 
                message: 'Alteration simulated: land record marked as tampered.',
                originalHash: originalHash,
                alteredHash: alteredHash
            });
        });
    });
});

// Reset Alteration (Demo) - Clears the tampered flag so the demo can be repeated
router.post('/reset-alter/:id', (req, res) => {
    const landId = req.params.id;
    const sql = `UPDATE lands SET is_altered = 0 WHERE id = ?`;
    db.run(sql, [landId], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'Land not found' });
        console.log(`[DEMO] Land #${landId} integrity flag has been RESET to clean.`);
        res.json({ message: 'Integrity flag reset: land record restored to clean state.' });
    });
});

// File a Tampering Report (Buyer or Seller)
router.post('/report-tampering/:id', (req, res) => {
    const landId = req.params.id;
    const { user_id, role, message } = req.body;

    if (!user_id || !role) {
        return res.status(400).json({ error: 'user_id and role are required' });
    }

    // Prevent duplicate reports from the same user for the same land
    db.get(`SELECT id FROM tampering_reports WHERE land_id = ? AND reported_by_id = ?`, [landId, user_id], (err, existing) => {
        if (err) return res.status(500).json({ error: err.message });
        if (existing) {
            return res.status(409).json({ alreadyFiled: true, message: 'You have already filed a report for this land.' });
        }

        const reportMessage = message || `Blockchain hash mismatch detected on Land #${landId}. Filed by ${role}.`;
        db.run(
            `INSERT INTO tampering_reports (land_id, reported_by_id, reported_by_role, message) VALUES (?, ?, ?, ?)`,
            [landId, user_id, role, reportMessage],
            function (err) {
                if (err) return res.status(500).json({ error: err.message });
                console.log(`[REPORT] Tampering report filed for Land #${landId} by user #${user_id} (${role})`);
                res.json({ message: 'Tampering report filed successfully. The admin has been notified.' });
            }
        );
    });
});

// Get All Tampering Reports (Admin)
router.get('/admin/tampering-reports', (req, res) => {
    const sql = `
        SELECT tr.id, tr.land_id, tr.reported_by_role, tr.message, tr.is_read,
               tr.status, tr.admin_note, tr.resolved_at, tr.created_at,
               l.location, l.size, l.status AS land_status,
               u.name AS reported_by_name, u.phone AS reported_by_phone
        FROM tampering_reports tr
        JOIN lands l ON tr.land_id = l.id
        JOIN users u ON tr.reported_by_id = u.id
        ORDER BY tr.created_at DESC
    `;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ reports: rows });
    });
});

// Mark Tampering Report as Read (Admin)
router.post('/admin/tampering-reports/:id/read', (req, res) => {
    db.run(`UPDATE tampering_reports SET is_read = 1 WHERE id = ?`, [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Report marked as read.' });
    });
});

// Resolve Tampering Report (Admin) - resets is_altered on the land and marks report resolved
router.post('/admin/tampering-reports/:id/resolve', (req, res) => {
    const reportId = req.params.id;
    const { admin_note } = req.body;

    if (!admin_note || !admin_note.trim()) {
        return res.status(400).json({ error: 'A resolution note is required.' });
    }

    // Get the land_id for this report first
    db.get(`SELECT land_id FROM tampering_reports WHERE id = ?`, [reportId], (err, report) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!report) return res.status(404).json({ error: 'Report not found' });

        const landId = report.land_id;

        // Mark all reports for this land as resolved (buyer + seller may both have filed)
        db.run(
            `UPDATE tampering_reports SET status = 'resolved', admin_note = ?, resolved_at = CURRENT_TIMESTAMP, is_read = 1 WHERE land_id = ?`,
            [admin_note.trim(), landId],
            function (err) {
                if (err) return res.status(500).json({ error: err.message });

                // Reset is_altered on the land so dashboards clear automatically
                db.run(`UPDATE lands SET is_altered = 0 WHERE id = ?`, [landId], function (err) {
                    if (err) return res.status(500).json({ error: err.message });
                    console.log(`[RESOLVED] Tampering report for Land #${landId} resolved by admin.`);
                    res.json({ message: `Tampering on Land #${landId} marked as resolved. Both buyer and seller dashboards will update automatically.` });
                });
            }
        );
    });
});


// Get Integrity Check Data - Returns stored hash & current altered state + resolution info
router.get('/integrity-check/:id', (req, res) => {
    const landId = req.params.id;
    const sql = `
        SELECT l.id, l.location, l.document_hash, l.image_url, l.is_altered,
               tr.status AS report_status, tr.admin_note, tr.resolved_at
        FROM lands l
        LEFT JOIN tampering_reports tr ON tr.land_id = l.id
            AND tr.status = 'resolved'
        WHERE l.id = ?
        ORDER BY tr.resolved_at DESC
        LIMIT 1
    `;
    db.get(sql, [landId], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Land not found' });
        res.json({
            id: row.id,
            location: row.location,
            storedHash: row.document_hash,
            image_url: row.image_url,
            isAltered: row.is_altered === 1,
            isResolved: row.report_status === 'resolved',
            resolutionNote: row.admin_note || null,
            resolvedAt: row.resolved_at || null
        });
    });
});

// Resell Land (Buyer becomes Seller)
router.post('/resell/:id', (req, res) => {
    const { seller_id, price, price_eth, tx_hash } = req.body;
    const landId = req.params.id;

    // Verify ownership and update
    db.get('SELECT * FROM lands WHERE id = ? AND buyer_id = ?', [landId, seller_id], (err, land) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!land) return res.status(403).json({ error: 'Unauthorized or land not found' });

        // Update land: switch seller_id to current owner (buyer_id), clear buyer_id, set status available
        const sql = `UPDATE lands SET 
                     seller_id = ?, 
                     buyer_id = NULL, 
                     buyer_tx_hash = NULL,
                     price = ?, 
                     price_eth = ?, 
                     status = 'available',
                     tx_hash = ? 
                     WHERE id = ?`;

        db.run(sql, [seller_id, price, price_eth, tx_hash, landId], function (err) {
            if (err) return res.status(400).json({ error: err.message });
            res.json({ message: 'Land relisted successfully' });
        });
    });
});

// Buy Land (Buyer)
router.post('/buy/:id', (req, res) => {
    const { buyer_id, buyer_tx_hash } = req.body;
    const landId = req.params.id;

    const sql = `UPDATE lands SET status = 'sold', buyer_id = ?, buyer_tx_hash = ? WHERE id = ? AND status = 'available'`;
    db.run(sql, [buyer_id, buyer_tx_hash, landId], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(400).json({ error: 'Land not available or already sold' });

        // Auto-create certification request
        const certSql = `INSERT INTO certification_requests (land_id, buyer_id, status) VALUES (?, ?, 'pending')`;
        db.run(certSql, [landId, buyer_id], (certErr) => {
            if (certErr) console.error('Error creating certification request:', certErr.message);
            res.json({ message: 'Land purchased successfully and certification request submitted' });
        });
    });
});

// GET Pending Certifications (Admin)
router.get('/admin/pending-certifications', (req, res) => {
    const sql = `SELECT cr.*, l.location, l.size, u.name as buyer_name, u.encryption_public_key 
                 FROM certification_requests cr
                 JOIN lands l ON cr.land_id = l.id
                 JOIN users u ON cr.buyer_id = u.id
                 WHERE cr.status = 'pending'
                 ORDER BY cr.created_at DESC`;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ certifications: rows });
    });
});

// Approve Certification (Admin) - Stores encrypted deed
// Re-using 'upload' middleware. Using .single('deed') for the encrypted file.
router.post('/admin/approve-certification/:id', upload.single('deed'), (req, res) => {
    const certId = req.params.id;
    const encrypted_deed_url = req.file ? req.file.path : null;

    if (!encrypted_deed_url) {
        return res.status(400).json({ error: 'Encrypted deed file is required' });
    }

    const sql = `UPDATE certification_requests SET status = 'approved', encrypted_deed_url = ? WHERE id = ?`;
    db.run(sql, [encrypted_deed_url, certId], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Certification approved and encrypted deed delivered' });
    });
});

// Get My Certifications (Buyer)
router.get('/my-certifications/:buyerId', (req, res) => {
    const sql = `SELECT cr.*, l.location, l.size 
                 FROM certification_requests cr
                 JOIN lands l ON cr.land_id = l.id
                 WHERE cr.buyer_id = ?
                 ORDER BY cr.created_at DESC`;
    db.all(sql, [req.params.buyerId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ certifications: rows });
    });
});

// ⚠️ MUST be LAST — wildcard route matches any GET /:id
// All specific GET routes must be defined above this line
router.get('/:id', (req, res) => {
    const sql = `SELECT lands.*, users.name as seller_name, users.phone as seller_phone FROM lands 
                 JOIN users ON lands.seller_id = users.id 
                 WHERE lands.id = ?`;
    db.get(sql, [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Land not found' });
        res.json({ land: row });
    });
});

module.exports = router;

