# The Land Registry System: A Simple Guide

Imagine this system as a **Digital Real Estate Agency** that is impossible to cheat. Here is how the different parts of the code work together, explained in simple terms.

## 1. The Big Picture
The system is made of three main "departments":

1.  **The Frontend (The Storefront)**: This is what you see on your screen. It's like the lobby of the agency where you fill out forms or look at pictures of houses.
2.  **The Backend (The Office Manager)**: This is the computer that organizes the files, remembers who you are, and keeps the photos safe.
3.  **The Blockchain (The Unbreakable Vault)**: This is a special public ledger that records who *officially* owns the land. Once something is written here, it cannot be erased or changed by anyone—not even the admin.

---

## 2. The "Storefront" (Frontend)
*Located in:* `frontend/src/views`

This is the website you interact with.
-   **`Login.vue` & `Register.vue`**: The **Reception Desk**. It checks your ID (username/password) or your digital badge (MetaMask Wallet) to let you in.
-   **`AddLand.vue`**: The **Listing Form**. Sellers come here to write down details about their land (Location, Price, Size).
    -   *Magic Trick*: When you type the price in ZMW, it automatically calculates the price in ETH (cryptocurrency) so the Vault understands it.
-   **`Marketplace.vue`**: The **Display Window**. It shows all the houses for sale. It pulls the pretty pictures and descriptions from the Office Manager (Backend).
-   **`AdminDashboard.vue`**: The **Security Room**. Only the boss (Admin) can enter. They can see a list of every sale and kick out bad users.

---

## 3. The "Office Manager" (Backend)
*Located in:* `backend/`

This part runs behind the scenes.
-   **`database.js`**: The **Filing Cabinet**. It stores the "heavy" stuff that is too expensive to put in the Vault:
    -   User profiles (Names, Phone numbers)
    -   Property descriptions ("Beautiful 3-bedroom house...")
    -   Image links
-   **`routes/lands.js`**: The **Clerk**. When you click "Add Land" on the website, this clerk takes your form and files it in the Filing Cabinet. When you open the Marketplace, this clerk runs to the cabinet and brings you the files to look at.

---

## 4. The "Vault" (Blockchain)
*Located in:* `blockchain/contracts/LandRegistry.sol`

This is the **Smart Contract**. Think of it as a robot judge that lives on the internet.
-   **The Rulebook**: The code here defines the rules of the game.
    -   *Rule 1*: Only the owner of a land can sell it.
    -   *Rule 2*: To buy land, you must pay the exact price tag.
-   **The Transaction**: When a buyer clicks "Buy", they aren't just sending an email. They are sending real digital money (ETH) to this robot. The robot checks if the amount is correct, gives the money to the seller, and *instantly* writes the buyer's name as the new owner in the Vault.

---

## 5. How a Sale Happens (The Journey)

1.  **Listing**:
    -   Seller fills out the form (`AddLand.vue`).
    -   The **Clerk** (`backend`) saves the photo and description in the **Filing Cabinet**.
    -   The **Robot** (`blockchain`) records that "Seller owns Land #1" and "Price is 0.5 ETH".

2.  **Buying**:
    -   Buyer sees the house in the **Storefront** (`Marketplace.vue`).
    -   Buyer clicks "Buy".
    -   Buyer's digital wallet (**MetaMask**) asks for permission to send money.
    -   The **Robot** receives the money, gives it to the Seller, and updates the record: "Buyer now owns Land #1".
    -   The **Clerk** sees this happened and puts a "SOLD" sticker on the file in the cabinet.

## Why do we need both?
-   **Why not just the Vault?** Storing photos and text on the blockchain is incredibly expensive (like paying $100 to save a single paragraph). So we keep the heavy stuff in the Office (Backend).
-   **Why not just the Office?** A corrupt office manager could change the files to steal your land. The Vault (Blockchain) prevents this because no one can change the ownership records once they are written.
