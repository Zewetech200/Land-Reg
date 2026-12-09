import { ethers } from 'ethers';

const CONTRACT_ADDRESS = "0x763b865755BF6d508675AaDa0dB550493B3e6bf6";
const CONTRACT_ABI = [
    "function registerLand(string memory location, uint256 area, uint256 price) public",
    "function buyLand(uint256 id) public payable",
    "function resellLand(uint256 id, uint256 newPrice) public",
    "function verifyLand(uint256 id) public",
    "event LandRegistered(uint256 indexed id, string location, uint256 area, uint256 price, address indexed owner)",
    "event LandPurchased(uint256 indexed id, address indexed oldOwner, address indexed newOwner, uint256 price)",
    "event LandVerified(uint256 indexed id)",
    "function lands(uint256) view returns (uint256 id, string location, uint256 area, uint256 price, address owner, bool registered, bool verified)",
    "function landCount() view returns (uint256)"
];

const EXPECTED_CHAIN_ID = 1337; // Hardhat local node. For Ganache use 1337 or 5777.

export class Web3Service {
    provider: any;
    signer: any;
    contract: any;

    constructor() {
        this.provider = null;
        this.signer = null;
        this.contract = null;
    }

    async connectWallet(): Promise<string> {
        if (!(window as any).ethereum) {
            throw new Error("MetaMask is not installed!");
        }

        this.provider = new ethers.BrowserProvider((window as any).ethereum);

        try {
            // Check network
            const network = await this.provider.getNetwork();
            console.log("Connected to network:", network.name, network.chainId);

            // Note: In Ethers v6, chainId is a bigint
            if (Number(network.chainId) !== EXPECTED_CHAIN_ID && Number(network.chainId) !== 1337 && Number(network.chainId) !== 5777) {
                console.warn(`Warning: Connected to wrong network (Chain ID: ${network.chainId}). Expected ${EXPECTED_CHAIN_ID} (Hardhat) or 1337 (Ganache).`);
            }

            await this.provider.send("eth_requestAccounts", []);
            this.signer = await this.provider.getSigner();

            // Initialize contract
            this.contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, this.signer);

            return await this.signer.getAddress();
        } catch (error) {
            console.error("User denied account access or error occurred:", error);
            throw error;
        }
    }

    async getSignerAddress(): Promise<string> {
        if (!this.signer) {
            await this.connectWallet();
        }
        return await this.signer.getAddress();
    }

    async registerLand(location: string, area: number, price: string): Promise<any> {
        if (!this.contract) await this.connectWallet();

        console.log(`Web3Service: Attempting to register land at ${location} for ${price} ETH`);

        try {
            const priceInWei = ethers.parseEther(price);

            // Explicitly estimate gas first to catch errors early
            console.log("Estimating gas for registerLand...");
            const gasLimit = await this.contract.registerLand.estimateGas(location, area, priceInWei);
            console.log("Estimated gas:", gasLimit.toString());

            const tx = await this.contract.registerLand(location, area, priceInWei, {
                gasLimit: (gasLimit * 120n) / 100n // Add 20% buffer
            });

            console.log("Transaction sent:", tx.hash);
            return await tx.wait();
        } catch (error: any) {
            console.error("Blockchain registration failed:", error);
            if (error.code === 'ACTION_REJECTED') {
                throw new Error("Transaction was rejected in MetaMask.");
            }
            throw error;
        }
    }

    async buyLand(id: number, price: string): Promise<any> {
        if (!this.contract) await this.connectWallet();

        const priceInWei = ethers.parseEther(price);
        const tx = await this.contract.buyLand(id, { value: priceInWei });
        return await tx.wait();
    }

    async resellLand(id: number, price: string): Promise<any> {
        if (!this.contract) await this.connectWallet();

        const priceInWei = ethers.parseEther(price);
        const tx = await this.contract.resellLand(id, priceInWei);
        return await tx.wait();
    }

    async verifyLand(id: number): Promise<any> {
        if (!this.contract) await this.connectWallet();
        const tx = await this.contract.verifyLand(id);
        return await tx.wait();
    }

    async getLandDetails(id: number): Promise<any> {
        if (!this.contract) await this.connectWallet();
        return await this.contract.lands(id);
    }

    // --- Real-time Listeners ---

    async listenForEvents(callback: () => void) {
        if (!this.contract) {
            try {
                await this.connectWallet();
            } catch (e) {
                console.warn("Could not connect wallet for event listening:", e);
                return;
            }
        }
        
        console.log("Setting up blockchain event listeners...");
        
        // Listen for relevant events
        this.contract.on("LandVerified", (id: any) => {
            console.log("Real-time Event: LandVerified", id);
            setTimeout(callback, 1500); // 1.5s delay for DB sync
        });

        this.contract.on("LandPurchased", (id: any) => {
            console.log("Real-time Event: LandPurchased", id);
            setTimeout(callback, 1500);
        });

        this.contract.on("LandRegistered", (id: any) => {
            console.log("Real-time Event: LandRegistered", id);
            setTimeout(callback, 1500);
        });
    }

    // --- Encryption / Decryption Utilities ---

    async getEncryptionPublicKey(account: string): Promise<string> {
        if (!this.provider) await this.connectWallet();
        return await (window as any).ethereum.request({
            method: 'eth_getEncryptionPublicKey',
            params: [account],
        });
    }

    async encryptData(data: string, publicKey: string): Promise<string> {
        // Use dynamically imported sig-util to avoid issues if not fully polyfilled
        const { encrypt } = await import('@metamask/eth-sig-util');
        const { Buffer } = await import('buffer');

        const encrypted = encrypt({
            publicKey: publicKey,
            data: data,
            version: 'x25519-xsalsa20-poly1305',
        });

        // Convert to string to store/send
        return Buffer.from(JSON.stringify(encrypted)).toString('base64');
    }

    async decryptData(encryptedBase64: string, account: string): Promise<string> {
        if (!this.provider) await this.connectWallet();
        const { Buffer } = await import('buffer');

        const encryptedData = JSON.parse(Buffer.from(encryptedBase64, 'base64').toString());

        // MetaMask decrypt expects the JSON object as a hex string or the object itself depending on version
        // Actually, eth_decrypt expects a hex-encoded string of the JSON
        const hexData = '0x' + Buffer.from(JSON.stringify(encryptedData)).toString('hex');

        return await (window as any).ethereum.request({
            method: 'eth_decrypt',
            params: [hexData, account],
        });
    }
}

export const web3Service = new Web3Service();
