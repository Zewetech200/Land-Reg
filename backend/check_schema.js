const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./land_registry.db', (err) => {
    if (err) console.error(err);
    else checkSchema();
});

function checkSchema() {
    db.all("PRAGMA table_info(users)", [], (err, columns) => {
        if (err) console.error(err);
        else {
            console.log('Users table columns:', JSON.stringify(columns.map(c => c.name)));
            db.close();
        }
    });
}
