const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'land_registry.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    console.log("Deleting all records from 'lands' table...");
    db.run("DELETE FROM lands", function (err) {
        if (err) {
            console.error("Error clearing lands:", err.message);
        } else {
            console.log(`Deleted ${this.changes} rows from lands table.`);
        }
    });

    // reset sequence if needed (optional)
    db.run("DELETE FROM sqlite_sequence WHERE name='lands'");
});

db.close();
