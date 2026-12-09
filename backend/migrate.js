const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./land_registry.db', (err) => {
    if (err) {
        console.error('Error opening database', err.message);
        process.exit(1);
    } else {
        console.log('Connected to the SQLite database.');
        migrateDatabase();
    }
});

function migrateDatabase() {
    db.serialize(() => {
        console.log('Starting database migration...');

        // Check if columns exist and add them if they don't
        db.all("PRAGMA table_info(lands)", [], (err, columns) => {
            if (err) {
                console.error('Error checking table structure:', err);
                return;
            }

            const columnNames = columns.map(col => col.name);
            console.log('Existing columns:', columnNames);

            // Add description column if it doesn't exist
            if (!columnNames.includes('description')) {
                db.run('ALTER TABLE lands ADD COLUMN description TEXT', (err) => {
                    if (err) {
                        console.error('Error adding description column:', err.message);
                    } else {
                        console.log('✓ Added description column');
                    }
                });
            } else {
                console.log('✓ description column already exists');
            }

            // Add image_url column if it doesn't exist
            if (!columnNames.includes('image_url')) {
                db.run('ALTER TABLE lands ADD COLUMN image_url TEXT', (err) => {
                    if (err) {
                        console.error('Error adding image_url column:', err.message);
                    } else {
                        console.log('✓ Added image_url column');
                    }
                });
            } else {
                console.log('✓ image_url column already exists');
            }

            // Add created_at column if it doesn't exist
            if (!columnNames.includes('created_at')) {
                db.run('ALTER TABLE lands ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP', (err) => {
                    if (err) {
                        console.error('Error adding created_at column:', err.message);
                    } else {
                        console.log('✓ Added created_at column');
                    }
                });
            } else {
                console.log('✓ created_at column already exists');
            }

            // Add tx_hash column if it doesn't exist
            if (!columnNames.includes('tx_hash')) {
                db.run('ALTER TABLE lands ADD COLUMN tx_hash TEXT', (err) => {
                    if (err) {
                        console.error('Error adding tx_hash column:', err.message);
                    } else {
                        console.log('✓ Added tx_hash column');
                    }
                });
            } else {
                console.log('✓ tx_hash column already exists');
            }

            // Add buyer_tx_hash column if it doesn't exist
            if (!columnNames.includes('buyer_tx_hash')) {
                db.run('ALTER TABLE lands ADD COLUMN buyer_tx_hash TEXT', (err) => {
                    if (err) {
                        console.error('Error adding buyer_tx_hash column:', err.message);
                    } else {
                        console.log('✓ Added buyer_tx_hash column');
                    }
                });
            } else {
                console.log('✓ buyer_tx_hash column already exists');
            }

            setTimeout(() => {
                console.log('\nMigration complete!');
                console.log('You can now restart the server.');
                db.close();
                process.exit(0);
            }, 1000);
        });
    });
}
