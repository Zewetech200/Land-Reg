# Deployment Guide

## Before Deploying

1. **Start Ganache**:
   - Open Ganache GUI
   - Create/Open a workspace
   - Ensure it's running on `http://127.0.0.1:7545`
   - Verify your account `0x52Bd926CE5a41CEd2d8d14D68ae331c09f614e21` is listed

2. **Deploy Contract**:
   ```bash
   cd blockchain
   npx hardhat run scripts/deploy.js --network ganache
   ```

3. **Copy Contract Address**:
   - After deployment, copy the contract address from the output
   - Update `frontend/src/services/Web3Service.ts` with the contract address

## Troubleshooting

- If deployment hangs, check that Ganache is running
- Verify the RPC URL matches (default: http://127.0.0.1:7545)
- Ensure the private key in `hardhat.config.js` matches a Ganache account
