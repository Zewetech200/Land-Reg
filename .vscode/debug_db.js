const db = require('../backend/database');

console.log("--- Checking Users ---");
db.all("SELECT * FROM users", [], (err, rows) => {
    if (err) console.error(err);
    console.log(rows);

    console.log("\n--- Checking Lands ---");
    db.all("SELECT * FROM lands", [], (err, rows) => {
        if (err) console.error(err);
        console.log("Total Lands:", rows.length);
        rows.forEach(row => {
            console.log(`ID: ${row.id}, Location: ${row.location}, Status: ${row.status}, SellerID: ${row.seller_id}`);
        });
    });
});
