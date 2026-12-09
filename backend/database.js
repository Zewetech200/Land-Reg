const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

const db = new sqlite3.Database('./land_registry.db', (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        initDb();
    }
});

function initDb() {
    db.serialize(() => {
        // Users Table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE,
            password TEXT,
            role TEXT,
            name TEXT,
            phone TEXT,
            wallet_address TEXT,
            nrc TEXT,
            is_verified INTEGER DEFAULT 0
        )`, (err) => {
            if (!err) {
                db.all("PRAGMA table_info(users)", (err, rows) => {
                    if (!err) {
                        const hasIsVerified = rows.some(row => row.name === 'is_verified');
                        if (!hasIsVerified) {
                            console.log("Migrating: Adding is_verified to users table...");
                            db.run("ALTER TABLE users ADD COLUMN is_verified INTEGER DEFAULT 0", () => {
                                // Make existing users verified (optional, but good for dev)
                                db.run("UPDATE users SET is_verified = 1");
                            });
                        }
                        const hasWalletAddress = rows.some(row => row.name === 'wallet_address');
                        if (!hasWalletAddress) {
                            console.log("Migrating: Adding wallet_address to users table...");
                            db.run("ALTER TABLE users ADD COLUMN wallet_address TEXT");
                        }
                        const hasNrc = rows.some(row => row.name === 'nrc');
                        if (!hasNrc) {
                            console.log("Migrating: Adding nrc to users table...");
                            db.run("ALTER TABLE users ADD COLUMN nrc TEXT");
                        }
                        const hasEncryptionKey = rows.some(row => row.name === 'encryption_public_key');
                        if (!hasEncryptionKey) {
                            console.log("Migrating: Adding encryption_public_key to users table...");
                            db.run("ALTER TABLE users ADD COLUMN encryption_public_key TEXT");
                        }
                    }
                });
            }
        });

        // Lands Table
        db.run(`CREATE TABLE IF NOT EXISTS lands (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            location TEXT,
            price REAL,
            price_eth REAL,
            size TEXT,
            description TEXT,
            image_url TEXT,
            document_url TEXT,
            seller_id INTEGER,
            status TEXT DEFAULT 'available',
            buyer_id INTEGER,
            tx_hash TEXT,
            buyer_tx_hash TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(seller_id) REFERENCES users(id),
            FOREIGN KEY(buyer_id) REFERENCES users(id)
        )`, (err) => {
            if (!err) {
                // Migration: Check for missing columns in existing databases
                db.all("PRAGMA table_info(lands)", (err, rows) => {
                    if (!err) {
                        const hasTxHash = rows.some(row => row.name === 'tx_hash');
                        if (!hasTxHash) {
                            console.log("Migrating: Adding tx_hash to lands table...");
                            db.run("ALTER TABLE lands ADD COLUMN tx_hash TEXT");
                        }

                        const hasBuyerTxHash = rows.some(row => row.name === 'buyer_tx_hash');
                        if (!hasBuyerTxHash) {
                            console.log("Migrating: Adding buyer_tx_hash to lands table...");
                            db.run("ALTER TABLE lands ADD COLUMN buyer_tx_hash TEXT");
                        }

                        const hasPriceEth = rows.some(row => row.name === 'price_eth');
                        if (!hasPriceEth) {
                            console.log("Migrating: Adding price_eth to lands table...");
                            db.run("ALTER TABLE lands ADD COLUMN price_eth REAL");
                        }

                        const hasDocumentUrl = rows.some(row => row.name === 'document_url');
                        if (!hasDocumentUrl) {
                            console.log("Migrating: Adding document_url to lands table...");
                            db.run("ALTER TABLE lands ADD COLUMN document_url TEXT");
                        }

                        const hasDocumentHash = rows.some(row => row.name === 'document_hash');
                        if (!hasDocumentHash) {
                            console.log("Migrating: Adding document_hash to lands table...");
                            db.run("ALTER TABLE lands ADD COLUMN document_hash TEXT");
                        }

                        const hasAlteredFlag = rows.some(row => row.name === 'is_altered');
                        if (!hasAlteredFlag) {
                            console.log("Migrating: Adding is_altered to lands table...");
                            db.run("ALTER TABLE lands ADD COLUMN is_altered INTEGER DEFAULT 0");
                        }
                    }
                });
            }
        });

        // Certification Requests Table
        db.run(`CREATE TABLE IF NOT EXISTS certification_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            land_id INTEGER,
            buyer_id INTEGER,
            status TEXT DEFAULT 'pending',
            encrypted_deed_url TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(land_id) REFERENCES lands(id),
            FOREIGN KEY(buyer_id) REFERENCES users(id)
        )`);

        // Tampering Reports Table
        db.run(`CREATE TABLE IF NOT EXISTS tampering_reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            land_id INTEGER NOT NULL,
            reported_by_id INTEGER NOT NULL,
            reported_by_role TEXT NOT NULL,
            message TEXT,
            is_read INTEGER DEFAULT 0,
            status TEXT DEFAULT 'open',
            admin_note TEXT,
            resolved_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(land_id) REFERENCES lands(id),
            FOREIGN KEY(reported_by_id) REFERENCES users(id)
        )`, (err) => {
            if (err) { console.error('Error creating tampering_reports table:', err.message); return; }
            console.log('tampering_reports table ready.');
            // Migrate existing tables to add new columns if missing
            db.all("PRAGMA table_info(tampering_reports)", (err, rows) => {
                if (err) return;
                const cols = rows.map(r => r.name);
                if (!cols.includes('status')) {
                    db.run("ALTER TABLE tampering_reports ADD COLUMN status TEXT DEFAULT 'open'");
                    console.log('Migrating: Added status to tampering_reports.');
                }
                if (!cols.includes('admin_note')) {
                    db.run("ALTER TABLE tampering_reports ADD COLUMN admin_note TEXT");
                    console.log('Migrating: Added admin_note to tampering_reports.');
                }
                if (!cols.includes('resolved_at')) {
                    db.run("ALTER TABLE tampering_reports ADD COLUMN resolved_at DATETIME");
                    console.log('Migrating: Added resolved_at to tampering_reports.');
                }
            });
        });

        // Create Admin if not exists
        const adminPassword = 'admin';
        const salt = bcrypt.genSaltSync(10);
        const hash = bcrypt.hashSync(adminPassword, salt);
        db.run(`INSERT OR IGNORE INTO users (username, password, role, name, phone, is_verified) 
                VALUES ('admin', ?, 'admin', 'System Admin', '0000000000', 1)`, [hash]);
    });
}

module.exports = db;
