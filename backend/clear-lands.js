const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./land_registry.db');

db.serialize(() => {
    // Delete all land records
    db.run('DELETE FROM lands', [], function (err) {
        if (err) {
            console.error('❌ Error clearing lands:', err.message);
        } else {
            console.log(`✅ Successfully cleared ${this.changes} land records`);
        }
    });

    // Reset the auto-increment counter for lands table
    db.run('DELETE FROM sqlite_sequence WHERE name="lands"', [], function (err) {
        if (err) {
            console.error('Note: Could not reset ID counter:', err.message);
        } else {
            console.log('✅ Reset land ID counter');
        }

        console.log('\n📊 Database cleanup complete!');
        console.log('   - All land records removed');
        console.log('   - User accounts preserved');
        console.log('   - Admin account still active\n');

        db.close();
    });
});
