const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'land_registry.db');
console.log("Opening DB at:", dbPath);

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error("Error opening database " + dbPath + ": " + err.message);
        process.exit(1);
    }
});

db.serialize(() => {
    console.log("\n--- Users ---");
    db.all("SELECT id, username, role, is_verified FROM users", (err, rows) => {
        if (err) console.error(err);
        else console.table(rows);
    });

    console.log("\n--- Lands ---");
    db.all("SELECT id, location, status, seller_id FROM lands", (err, rows) => {
        if (err) console.error(err);
        else console.table(rows);
    });
});

db.close();
