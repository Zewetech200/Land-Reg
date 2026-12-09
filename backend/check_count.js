const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'land_registry.db');
const db = new sqlite3.Database(dbPath);

db.get("SELECT COUNT(*) as count FROM lands", (err, row) => {
    if (err) console.error(err);
    else console.log('Land count:', row.count);
    db.close();
});
