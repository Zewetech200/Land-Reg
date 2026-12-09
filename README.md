# Ndola Land Registry — Blockchain-Powered Land Management

A full-stack, decentralized **Land Registry** platform built for transparent, tamper-resistant land record management, title verification, and ownership transfers in Ndola City.

---

## Architecture

| Layer | Stack | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Vue 3, TypeScript, Vite, Tailwind CSS, Ethers.js v6 | Interactive web portal for land registration, verification, and wallet-signed transactions |
| **Backend** | Node.js, Express, SQLite3, JWT, Multer, Helmet | REST API, document uploads, authentication, and off-chain indexing |
| **Blockchain** | Hardhat, Solidity, Ethers.js | Smart contracts for immutable land title records and ownership transfers |

---

## App Screenshots

### 1. Landing Portal & Value Proposition
<p align="center">
  <img src="docs/screenshots/01-landing-hero.jpg" alt="Ndola Land Registry - Landing Hero" width="48%" />
  <img src="docs/screenshots/02-features.jpg" alt="Why Choose Digital Registry" width="48%" />
</p>

### 2. Wallet-Linked Registration & Ministry Admin Approval
<p align="center">
  <img src="docs/screenshots/03-register.png" alt="Create Account with Wallet Address" width="48%" />
  <img src="docs/screenshots/04-admin-dashboard.png" alt="Ministry of Lands Admin Dashboard" width="48%" />
</p>

### 3. Buyer & Seller Dashboards
<p align="center">
  <img src="docs/screenshots/05-buyer-dashboard.png" alt="Buyer Dashboard" width="48%" />
  <img src="docs/screenshots/06-seller-dashboard.jpg" alt="Seller Dashboard" width="48%" />
</p>

### 4. Property Marketplace & MetaMask Checkout
<p align="center">
  <img src="docs/screenshots/07-marketplace-metamask.jpg" alt="Property Marketplace with MetaMask Confirmation" width="75%" />
</p>

---

## Project Structure

```text
Land Reg/
├── frontend/          # Vue 3 + TypeScript + Vite + Tailwind CSS
├── backend/           # Express + SQLite3 API server
├── blockchain/        # Hardhat smart contracts & deployment scripts
├── docs/screenshots/  # Application UI screenshots
├── Land images/       # Sample land & document assets
└── schema.sql         # SQLite database schema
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
