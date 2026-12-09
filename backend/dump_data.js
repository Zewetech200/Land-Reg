const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'land_registry.db');
const db = new sqlite3.Database(dbPath);

console.log("Dumping all data from SQLite database...");

const tables = ['users', 'lands', 'certification_requests'];

tables.forEach(table => {
    db.all(`SELECT * FROM ${table}`, (err, rows) => {
        if (err) {
            console.error(`Error reading ${table}:`, err.message);
        } else {
            console.log(`\n--- Table: ${table} (${rows.length} rows) ---`);
            if (rows.length > 0) {
                console.table(rows);
            }
        }
    });
});

db.close();
