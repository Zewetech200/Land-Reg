# Land Registry System Overview

## 1. System Architecture
This application is a **Hybrid Decentralized Application (dApp)** that combines traditional web technologies with blockchain for secure land ownership.

- **Frontend**: Vue.js 3 + Tailwind CSS (User Interface)
- **Backend**: Node.js + Express (API & Business Logic)
- **Database**: SQLite (Off-chain data: User profiles, land details, images)
- **Blockchain**: Hardhat / Ethereum (On-chain data: Ownership records, immutable transactions)
- **Authentication**: JWT (JSON Web Tokens) + MetaMask (Wallet Signature)

## 2. Key Features & Workflows

### A. Authentication
The system supports two methods of login:
1.  **Wallet Login (Recommended)**: Users connect their MetaMask wallet. The system verifies the wallet address against the database (case-insensitive).
2.  **Standard Login**: Username/Password login (primarily for the initial Admin account).

### B. User Roles
- **Admin**: Manages users, views all transactions, and can remove listings from the marketplace.
- **Seller**: Can list properties for sale and manage their listings.
- **Buyer**: Can view the marketplace and purchase properties using ETH.

### C. Land Registration (Seller)
1.  **Input**: Seller enters property details (Location, Size, Image URL) and Price in **ZMW (Zambian Kwacha)**.
2.  **Conversion**: The system automatically converts the ZMW price to **ETH** (using a configured exchange rate).
3.  **Blockchain**: A smart contract transaction (`registerLand`) is executed on the blockchain, recording the ownership and price in ETH.
4.  **Database**: The property details, ZMW price, ETH price, and transaction hash are stored in the SQLite database.

### D. Marketplace & Buying (Buyer)
1.  **View**: Buyers see properties listed with prices in **ZMW** and **ETH**.
2.  **Purchase**:
    - Buyer clicks "Buy".
    - System triggers a MetaMask transaction to pay the **ETH** amount to the smart contract.
    - Upon success, the ownership is transferred on the blockchain.
    - The backend updates the database status to 'sold' and records the buyer.

### E. Admin Dashboard
- **User Management**: View and delete users.
- **Transaction History**: View all land listings and sales, including **Buyer** and **Seller** information and transaction hashes.

## 3. Technical Details

### Currency Logic
- **Display**: The application displays prices in both ZMW (for local context) and ETH (for payment).
- **Payment**: All actual payments are processed in **ETH** via the Ethereum blockchain.
- **Exchange Rate**: Currently set to a fixed rate (e.g., 1 ETH = 100,000 ZMW) for demonstration.

### Data Storage Strategy
- **On-Chain (Blockchain)**: Critical ownership data (Land ID, Owner Address, Price in Wei).
- **Off-Chain (Database)**: Metadata (Images, Descriptions, Location text, User contact info).
- **Link**: The `id` in the database corresponds to the `landId` in the smart contract.

## 4. Running the System
1.  **Blockchain**: `npx hardhat node` (starts local blockchain).
2.  **Deploy Contract**: `npx hardhat run scripts/deploy.js --network localhost`.
3.  **Backend**: `cd backend && npm run dev` (Runs on port 3000).
4.  **Frontend**: `cd frontend && npm run dev` (Runs on port 5173).
