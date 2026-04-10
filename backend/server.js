const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Database connection
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// ========== IMPORT AI ROUTES ==========
const aiRoutes = require('./ai-routes');
// ======================================

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Utility functions
const generateToken = (userId) => {
    return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
};

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid token' });
        }
        req.user = user;
        next();
    });
};

// Helper function to send SMS (using a mock service for demo)
const sendVerificationSMS = async (phone, code) => {
    console.log(`Sending verification code ${code} to ${phone}`);
    return { success: true, message: 'SMS sent successfully' };
};

// Routes

// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ========== MOUNT AI ROUTES ==========
// AI routes (no authentication needed for demo)
app.use('/api/ai', aiRoutes);
// ======================================

// Authentication Routes
app.post('/api/auth/send-verification', async (req, res) => {
    try {
        const { phone } = req.body;
        
        if (!phone) {
            return res.status(400).json({ error: 'Phone number required' });
        }

        const code = Math.floor(100000 + Math.random() * 900000).toString();
        
        await pool.query(
            'INSERT INTO phone_verifications (phone, code, expires_at) VALUES ($1, $2, NOW() + INTERVAL \'10 minutes\')',
            [phone, code]
        );

        await sendVerificationSMS(phone, code);

        res.json({ success: true, message: 'Verification code sent' });
    } catch (error) {
        console.error('Error sending verification:', error);
        res.status(500).json({ error: 'Failed to send verification code' });
    }
});

app.post('/api/auth/verify-phone', async (req, res) => {
    try {
        const { phone, code } = req.body;
        
        const result = await pool.query(
            'SELECT * FROM phone_verifications WHERE phone = $1 AND code = $2 AND is_used = FALSE AND expires_at > NOW()',
            [phone, code]
        );

        if (result.rows.length === 0) {
            return res.status(400).json({ error: 'Invalid or expired verification code' });
        }

        await pool.query(
            'UPDATE phone_verifications SET is_used = TRUE WHERE phone = $1 AND code = $2',
            [phone, code]
        );

        res.json({ success: true, message: 'Phone verified successfully' });
    } catch (error) {
        console.error('Error verifying phone:', error);
        res.status(500).json({ error: 'Failed to verify phone' });
    }
});

app.post('/api/auth/register/customer', async (req, res) => {
    try {
        const { name, phone, nid, password } = req.body;

        const existingUser = await pool.query('SELECT id FROM users WHERE phone = $1', [phone]);
        if (existingUser.rows.length > 0) {
            return res.status(400).json({ error: 'User with this phone number already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const userResult = await pool.query(
            'INSERT INTO users (name, phone, password, nid, user_type, is_verified) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
            [name, phone, hashedPassword, nid, 'customer', true]
        );

        const userId = userResult.rows[0].id;
        const token = generateToken(userId);

        res.json({ success: true, token, userId, userType: 'customer' });
    } catch (error) {
        console.error('Error registering customer:', error);
        res.status(500).json({ error: 'Failed to register customer' });
    }
});

app.post('/api/auth/register/distributor', async (req, res) => {
    try {
        const { 
            name, phone, nid, password, shopName, shopAddress, 
            tradeLicense, tinNumber, bercLicense 
        } = req.body;

        const existingUser = await pool.query('SELECT id FROM users WHERE phone = $1', [phone]);
        if (existingUser.rows.length > 0) {
            return res.status(400).json({ error: 'User with this phone number already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const userResult = await client.query(
                'INSERT INTO users (name, phone, password, nid, user_type, is_verified) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
                [name, phone, hashedPassword, nid, 'distributor', true]
            );

            const userId = userResult.rows[0].id;

            await client.query(
                'INSERT INTO distributors (user_id, shop_name, shop_address, trade_license, tin_number, berc_license) VALUES ($1, $2, $3, $4, $5, $6)',
                [userId, shopName, shopAddress, tradeLicense, tinNumber, bercLicense]
            );

            await client.query('COMMIT');

            const token = generateToken(userId);
            res.json({ success: true, token, userId, userType: 'distributor' });
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    } catch (error) {
        console.error('Error registering distributor:', error);
        res.status(500).json({ error: 'Failed to register distributor' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { phone, password } = req.body;

        const userResult = await pool.query('SELECT * FROM users WHERE phone = $1', [phone]);
        if (userResult.rows.length === 0) {
            return res.status(400).json({ error: 'Invalid phone number or password' });
        }

        const user = userResult.rows[0];
        const isValidPassword = await bcrypt.compare(password, user.password);

        if (!isValidPassword) {
            return res.status(400).json({ error: 'Invalid phone number or password' });
        }

        const token = generateToken(user.id);
        
        res.json({ 
            success: true, 
            token, 
            userId: user.id, 
            userType: user.user_type,
            name: user.name
        });
    } catch (error) {
        console.error('Error logging in:', error);
        res.status(500).json({ error: 'Failed to login' });
    }
});

// User Routes
app.get('/api/user/profile', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        
        const userResult = await pool.query('SELECT id, name, phone, user_type FROM users WHERE id = $1', [userId]);
        
        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        const user = userResult.rows[0];

        let distributorInfo = null;
        if (user.user_type === 'distributor') {
            const distributorResult = await pool.query('SELECT * FROM distributors WHERE user_id = $1', [userId]);
            if (distributorResult.rows.length > 0) {
                distributorInfo = distributorResult.rows[0];
            }
        }

        res.json({ success: true, user, distributorInfo });
    } catch (error) {
        console.error('Error getting user profile:', error);
        res.status(500).json({ error: 'Failed to get user profile' });
    }
});

// Gas Request Routes
app.post('/api/gas-requests', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { company, weight, deliveryAddress, latitude, longitude, notificationRange } = req.body;

        const result = await pool.query(
            'INSERT INTO gas_requests (customer_id, company, weight, delivery_address, delivery_latitude, delivery_longitude, notification_range_km) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
            [userId, company, weight, deliveryAddress, latitude, longitude, notificationRange]
        );

        const request = result.rows[0];

        await sendNotificationsToNearbyDistributors(request);

        res.json({ success: true, request });
    } catch (error) {
        console.error('Error creating gas request:', error);
        res.status(500).json({ error: 'Failed to create gas request' });
    }
});

async function sendNotificationsToNearbyDistributors(request) {
    try {
        const distributors = await pool.query(`
            SELECT d.*, users.phone 
            FROM distributors d 
            JOIN users ON d.user_id = users.id 
            WHERE users.is_active = TRUE
        `);

        for (const distributor of distributors.rows) {
            await pool.query(
                'INSERT INTO notifications (user_id, title, message, notification_type, related_id) VALUES ($1, $2, $3, $4, $5)',
                [
                    distributor.user_id,
                    'New Gas Request',
                    `New request for ${request.company} ${request.weight} cylinder`,
                    'gas_request',
                    request.id
                ]
            );
        }
    } catch (error) {
        console.error('Error sending notifications:', error);
    }
}

app.get('/api/gas-requests/customer', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        
        const result = await pool.query(
            'SELECT * FROM gas_requests WHERE customer_id = $1 ORDER BY created_at DESC',
            [userId]
        );

        res.json({ success: true, requests: result.rows });
    } catch (error) {
        console.error('Error getting customer requests:', error);
        res.status(500).json({ error: 'Failed to get requests' });
    }
});

app.get('/api/gas-requests/distributor', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        
        const distributorResult = await pool.query('SELECT id FROM distributors WHERE user_id = $1', [userId]);
        if (distributorResult.rows.length === 0) {
            return res.status(404).json({ error: 'Distributor not found' });
        }

        const distributorId = distributorResult.rows[0].id;

        const result = await pool.query(`
            SELECT gr.*, u.name as customer_name, u.phone as customer_phone 
            FROM gas_requests gr 
            JOIN users u ON gr.customer_id = u.id 
            WHERE gr.status = 'pending'
            ORDER BY gr.created_at DESC
        `);

        res.json({ success: true, requests: result.rows });
    } catch (error) {
        console.error('Error getting distributor requests:', error);
        res.status(500).json({ error: 'Failed to get requests' });
    }
});

// Product Routes
app.get('/api/products/distributor', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        
        const distributorResult = await pool.query('SELECT id FROM distributors WHERE user_id = $1', [userId]);
        if (distributorResult.rows.length === 0) {
            return res.status(404).json({ error: 'Distributor not found' });
        }

        const distributorId = distributorResult.rows[0].id;

        const result = await pool.query(
            'SELECT * FROM gas_products WHERE distributor_id = $1 ORDER BY created_at DESC',
            [distributorId]
        );

        res.json({ success: true, products: result.rows });
    } catch (error) {
        console.error('Error getting distributor products:', error);
        res.status(500).json({ error: 'Failed to get products' });
    }
});

app.post('/api/products', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { company, weight, price, stockQuantity } = req.body;

        const distributorResult = await pool.query('SELECT id FROM distributors WHERE user_id = $1', [userId]);
        if (distributorResult.rows.length === 0) {
            return res.status(404).json({ error: 'Distributor not found' });
        }

        const distributorId = distributorResult.rows[0].id;

        const result = await pool.query(
            'INSERT INTO gas_products (distributor_id, company, weight, price, stock_quantity) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [distributorId, company, weight, price, stockQuantity]
        );

        res.json({ success: true, product: result.rows[0] });
    } catch (error) {
        console.error('Error adding product:', error);
        res.status(500).json({ error: 'Failed to add product' });
    }
});

app.put('/api/products/:id', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        const productId = req.params.id;
        const { stockQuantity, isAvailable } = req.body;

        const productResult = await pool.query(`
            SELECT gp.* FROM gas_products gp 
            JOIN distributors d ON gp.distributor_id = d.id 
            WHERE gp.id = $1 AND d.user_id = $2
        `, [productId, userId]);

        if (productResult.rows.length === 0) {
            return res.status(404).json({ error: 'Product not found or unauthorized' });
        }

        const result = await pool.query(
            'UPDATE gas_products SET stock_quantity = $1, is_available = $2 WHERE id = $3 RETURNING *',
            [stockQuantity, isAvailable, productId]
        );

        res.json({ success: true, product: result.rows[0] });
    } catch (error) {
        console.error('Error updating product:', error);
        res.status(500).json({ error: 'Failed to update product' });
    }
});

// Notification Routes
app.get('/api/notifications', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        
        const result = await pool.query(
            'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC',
            [userId]
        );

        res.json({ success: true, notifications: result.rows });
    } catch (error) {
        console.error('Error getting notifications:', error);
        res.status(500).json({ error: 'Failed to get notifications' });
    }
});

app.put('/api/notifications/:id/read', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        const notificationId = req.params.id;

        await pool.query(
            'UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2',
            [notificationId, userId]
        );

        res.json({ success: true, message: 'Notification marked as read' });
    } catch (error) {
        console.error('Error marking notification as read:', error);
        res.status(500).json({ error: 'Failed to update notification' });
    }
});

// Government Gas Prices (for AI integration)
app.get('/api/government-prices', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM government_gas_prices ORDER BY effective_date DESC'
        );

        res.json({ success: true, prices: result.rows });
    } catch (error) {
        console.error('Error getting government prices:', error);
        res.status(500).json({ error: 'Failed to get government prices' });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`GasLink server running on port ${PORT}`);
    console.log(`Frontend available at http://localhost:${PORT}`);
    console.log(`AI Routes available at http://localhost:${PORT}/api/ai`);
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong!' });
});

module.exports = app;