const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

const db = new sqlite3.Database('./land_registry.db');

// Create admin user
const adminPassword = 'admin';
const salt = bcrypt.genSaltSync(10);
const hash = bcrypt.hashSync(adminPassword, salt);

db.run(`INSERT OR REPLACE INTO users (id, username, password, role, name, phone) 
        VALUES (1, 'admin', ?, 'admin', 'System Admin', '0000000000')`,
    [hash],
    (err) => {
        if (err) {
            console.error('Error creating admin:', err.message);
        } else {
            console.log('✅ Admin user created successfully!');
            console.log('   Username: admin');
            console.log('   Password: admin');
        }
        db.close();
    }
);
