const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'backend/land_registry.db');
console.log("Connecting to DB at:", dbPath);

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error("Error opening database " + dbPath + ": " + err.message);
        process.exit(1);
    }
});

db.serialize(() => {
    console.log("\n====== USERS TABLE ======");
    db.all("SELECT id, username, role, name, is_verified FROM users", (err, rows) => {
        if (err) console.error(err);
        else console.table(rows);
    });

    console.log("\n====== LANDS TABLE ======");
    db.all("SELECT id, location, price, status, seller_id, created_at FROM lands", (err, rows) => {
        if (err) console.error(err);
        else {
            console.table(rows);
            if (rows.length === 0) {
                console.log("⚠️  NO LANDS FOUND IN DATABASE ⚠️");
            }
        }

        console.log("\n====== CHECKING IF PENDING LANDS ARE FETCHABLE ======");
        const sql = `SELECT lands.id, lands.location, lands.status, users.username as seller_username 
                     FROM lands 
                     LEFT JOIN users ON lands.seller_id = users.id 
                     WHERE status = 'pending'`;

        db.all(sql, [], (err, rows) => {
            if (err) console.error(err);
            else {
                console.log("Pending Lands Fetch Result:");
                console.table(rows);
            }
        });

    });
});
