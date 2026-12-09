# Ndola Land Registry — Blockchain-Powered Land Management

A full-stack, decentralized **Land Registry** platform built for transparent, tamper-resistant land record management, title verification, and ownership transfers.

---

## Architecture

| Layer | Stack | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Vue 3, TypeScript, Vite, Tailwind CSS, Ethers.js v6 | Interactive web portal for land registration, verification, and wallet-signed transactions |
| **Backend** | Node.js, Express, SQLite3, JWT, Multer, Helmet | REST API, document uploads, authentication, and off-chain indexing |
| **Blockchain** | Hardhat, Solidity, Ethers.js | Smart contracts for immutable land title records and ownership transfers |

---

## App Preview

<p align="center">
  <img src="Land%20images/Land%201.png" alt="Ndola Land Registry - View 1" width="48%" />
  <img src="Land%20images/Land%202.png" alt="Ndola Land Registry - View 2" width="48%" />
</p>
<p align="center">
  <img src="Land%20images/Land%203.png" alt="Ndola Land Registry - View 3" width="48%" />
  <img src="Land%20images/Land%204.png" alt="Ndola Land Registry - View 4" width="48%" />
</p>
<p align="center">
  <img src="Land%20images/Land%205.png" alt="Ndola Land Registry - View 5" width="48%" />
  <img src="Land%20images/Land%206.png" alt="Ndola Land Registry - View 6" width="48%" />
</p>
<p align="center">
  <img src="Land%20images/Land%207.png" alt="Ndola Land Registry - View 7" width="48%" />
  <img src="Land%20images/Land%208.png" alt="Ndola Land Registry - View 8" width="48%" />
</p>
<p align="center">
  <img src="Land%20images/Land%209.png" alt="Ndola Land Registry - View 9" width="60%" />
</p>

---

## Project Structure

```text
Land Reg/
├── frontend/       # Vue 3 + TypeScript + Vite + Tailwind CSS
├── backend/        # Express + SQLite3 API server
├── blockchain/     # Hardhat smart contracts & deployment scripts
├── Land images/    # Application screenshots & sample land assets
└── schema.sql      # SQLite database schema
```

---

## Quick Start

### 1. Blockchain (Hardhat)
```bash
cd blockchain
npm install
npx hardhat node
```

### 2. Backend API
```bash
cd backend
npm install
npm run dev
```

### 3. Frontend
```bash
cd frontend
npm install
npm run dev
```
