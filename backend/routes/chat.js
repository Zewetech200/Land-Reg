const express = require('express');
const router = express.Router();

// Simple Knowledge Base for Layman Terms
const KNOWLEDGE_BASE = [
    {
        keywords: ['hello', 'hi', 'hey', 'start'],
        answer: "Hello! I'm your Land Registry assistant. Ask me anything about how the system works, how to buy land, or is it safe!"
    },
    {
        keywords: ['what', 'system', 'app', 'about'],
        answer: "This is the Ndola Land Registry. It's a digital system that uses 'blockchain' technology to make land records 100% secure. Think of it like a public digital ledger that cannot be tampered with, ensuring your property is truly yours."
    },
    {
        keywords: ['blockchain', 'block', 'chain', 'safe', 'secure', 'security', 'hack'],
        answer: "Blockchain is just a fancy word for a 'shared, unchangeable list'. Once a land record is put on the blockchain, no one can secretly change or delete it. This makes your ownership completely safe from fraud or corrupt practices."
    },
    {
        keywords: ['buy', 'purchase', 'buying', 'get land'],
        answer: "To buy land: 1. Go to the 'Marketplace' page. 2. Look for a property you like. 3. Click 'Buy'. You'll need a digital wallet (like MetaMask) with some Ethereum (ETH) to pay. The system handles the rest!"
    },
    {
        keywords: ['sell', 'listing', 'list', 'selling'],
        answer: "To sell land: 1. Register as a user. 2. Go to your Dashboard and click 'Add Land'. 3. Describe your property and set a price in Kwacha (ZMW). We automatically calculate the price in crypto (ETH) for international buyers."
    },
    {
        keywords: ['money', 'currency', 'pay', 'payment', 'zmw', 'kwacha', 'eth'],
        answer: "You can see prices in Zambian Kwacha (ZMW) for easy understanding, but the actual payment happens in Ethereum (ETH), a digital currency. This ensures the transaction is instant and recorded permanently on the network."
    },
    {
        keywords: ['register', 'sign up', 'account', 'create'],
        answer: "Click the 'Create Account' button on the homepage to get started. You can use your email and password, or connect a digital wallet for extra security."
    },
    {
        keywords: ['who', 'owner', 'verify', 'check'],
        answer: "You can verify any land's ownership instantly. Just check the Marketplace or the Land Details. If it's on our system, the owner listed there is the guaranteed real owner according to the blockchain records."
    }
];

// Helper to find best match
function findAnswer(message) {
    const lowerMsg = message.toLowerCase();
    
    // Check for exact matches first (optional, but good for simple logic)
    for (const item of KNOWLEDGE_BASE) {
        if (item.keywords.some(k => lowerMsg.includes(k))) {
            return item.answer;
        }
    }
    
    return "I'm still learning! I didn't quite catch that. Try asking about 'how to buy', 'is it safe', or 'what is blockchain'.";
}

router.post('/', async (req, res) => {
    try {
        const { message } = req.body;
        
        if (!message) {
            return res.status(400).json({ error: 'Message is required' });
        }

        // Simulate a slight delay to feel like "thinking"
        // setTimeout(() => {
            const reply = findAnswer(message);
            res.json({ reply });
        // }, 500);

    } catch (error) {
        console.error('Chat Error:', error);
        res.status(500).json({ error: 'Something went wrong' });
    }
});

module.exports = router;
