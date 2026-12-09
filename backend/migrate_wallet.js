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
        console.log('Starting wallet migration...');

        db.all("PRAGMA table_info(users)", [], (err, columns) => {
            if (err) {
                console.error('Error checking table structure:', err);
                return;
            }

            const columnNames = columns.map(col => col.name);

            if (!columnNames.includes('wallet_address')) {
                // Note: SQLite doesn't support adding UNIQUE column with ALTER TABLE easily if data exists
                // We will enforce uniqueness in the application layer
                db.run('ALTER TABLE users ADD COLUMN wallet_address TEXT', (err) => {
                    if (err) {
                        console.error('Error adding wallet_address column:', err.message);
                    } else {
                        console.log('✓ Added wallet_address column');
                    }
                });
            } else {
                console.log('✓ wallet_address column already exists');
            }

            setTimeout(() => {
                console.log('\nMigration complete!');
                db.close();
            }, 1000);
        });
    });
}
