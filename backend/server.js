const express = require('express');
const cors = require('cors');
const db = require('./database');
const authRoutes = require('./routes/auth');
const landRoutes = require('./routes/lands');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.static('public')); // Serve frontend/public
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/lands', landRoutes);
app.use('/api/admin', require('./routes/admin'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/upload', require('./routes/upload'));
app.use('/uploads', express.static('uploads', { maxAge: '1d' }));

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
