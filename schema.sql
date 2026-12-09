-- Land Registry System Database Schema (SQLite)

-- 1. Users Table
-- Stores credentials, roles, and identity info (NRC/Wallet)
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    role TEXT, -- 'admin', 'seller', 'buyer'
    name TEXT,
    phone TEXT,
    wallet_address TEXT,
    nrc TEXT,
    is_verified INTEGER DEFAULT 0,
    encryption_public_key TEXT
);

-- 2. Lands Table
-- Stores property metadata and ownership links
CREATE TABLE IF NOT EXISTS lands (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    location TEXT,
    price REAL, -- Price in ZMW
    price_eth REAL, -- Price in ETH (cached from listing time)
    size TEXT,
    description TEXT,
    image_url TEXT,
    document_url TEXT,
    seller_id INTEGER,
    status TEXT DEFAULT 'available', -- 'pending', 'available', 'sold', 'rejected'
    buyer_id INTEGER,
    tx_hash TEXT, -- Blockchain transaction hash for registration
    buyer_tx_hash TEXT, -- Blockchain transaction hash for purchase
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(seller_id) REFERENCES users(id),
    FOREIGN KEY(buyer_id) REFERENCES users(id)
);

-- 3. Certification Requests Table
-- Stores requests for title deeds and encrypted document paths
CREATE TABLE IF NOT EXISTS certification_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    land_id INTEGER,
    buyer_id INTEGER,
    status TEXT DEFAULT 'pending', -- 'pending', 'approved'
    encrypted_deed_url TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(land_id) REFERENCES lands(id),
    FOREIGN KEY(buyer_id) REFERENCES users(id)
);

-- Note: Default admin account creation is handled by the backend logic on first run.
-- Default password for 'admin' user is 'admin'.
