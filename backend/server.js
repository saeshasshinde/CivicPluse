const express = require('express');
const mysql = require('mysql2/promise'); // Using promise version for async/await
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const desiredPort = parseInt(process.env.PORT, 10) || 3000;
let activePort = null;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files (including uploads and the frontend)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, 'frontend')));

// Setup Multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = path.join(__dirname, 'uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir);
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

// Database Connection and Setup
let pool;
async function initializeDatabase() {
    try {
        // First connect without database to create it if it doesn't exist
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: 'bappa'
        });

        await connection.query(`CREATE DATABASE IF NOT EXISTS civicpulse`);
        await connection.end();

        // Create the connection pool pointing to the civicpulse database
        pool = mysql.createPool({
            host: 'localhost',
            user: 'root',
            password: 'bappa',
            database: 'civicpulse',
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0
        });

        // Create complaints table if it doesn't exist
        await pool.query(`
            CREATE TABLE IF NOT EXISTS complaints (
                id INT AUTO_INCREMENT PRIMARY KEY,
                req_id VARCHAR(40) NOT NULL,
                name VARCHAR(255),
                contact VARCHAR(50),
                title VARCHAR(255),
                category VARCHAR(100),
                urgency VARCHAR(50),
                location VARCHAR(255),
                description TEXT,
                photo_path VARCHAR(255),
                voice_path VARCHAR(255),
                status VARCHAR(50) DEFAULT 'reported',
                step INT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Ensure columns exist (for upgrades from older schema)
        const [cname] = await pool.query("SHOW COLUMNS FROM complaints LIKE 'name'");
        if (!cname || cname.length === 0) await pool.query("ALTER TABLE complaints ADD COLUMN name VARCHAR(255)");
        const [ccontact] = await pool.query("SHOW COLUMNS FROM complaints LIKE 'contact'");
        if (!ccontact || ccontact.length === 0) await pool.query("ALTER TABLE complaints ADD COLUMN contact VARCHAR(50)");
        const [ccategory] = await pool.query("SHOW COLUMNS FROM complaints LIKE 'category'");
        if (!ccategory || ccategory.length === 0) await pool.query("ALTER TABLE complaints ADD COLUMN category VARCHAR(100)");
        const [curg] = await pool.query("SHOW COLUMNS FROM complaints LIKE 'urgency'");
        if (!curg || curg.length === 0) await pool.query("ALTER TABLE complaints ADD COLUMN urgency VARCHAR(50)");
        const [cvoice] = await pool.query("SHOW COLUMNS FROM complaints LIKE 'voice_path'");
        if (!cvoice || cvoice.length === 0) await pool.query("ALTER TABLE complaints ADD COLUMN voice_path VARCHAR(255)");
        console.log('Database initialized successfully.');
    } catch (error) {
        console.error('Failed to initialize database:', error);
    }
}

// Initialize database on startup
initializeDatabase();

// API Endpoints

// 1. Submit a complaint
app.post('/api/complaints', upload.single('photo'), async (req, res) => {
    try {
        const { name, contact, category, urgency, description, location } = req.body;
        const photoPath = req.file ? `/uploads/${req.file.filename}` : null;

        // Generate a complaint ID
        const reqId = 'CP-' + Math.floor(1000 + Math.random() * 900000);

        // Derive a short title
        const title = (category ? category : 'Complaint') + (description ? ' — ' + description.substring(0, 60) : '');

        const [result] = await pool.query(
            'INSERT INTO complaints (req_id, name, contact, title, category, urgency, location, description, photo_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [reqId, name || null, contact || null, title, category || null, urgency || null, (location !== undefined && location !== null) ? location : '', description || null, photoPath]
        );

        res.status(201).json({
            success: true,
            message: 'Complaint submitted successfully',
            data: {
                id: result.insertId,
                req_id: reqId,
                name,
                contact,
                title,
                category,
                urgency,
                location,
                photo_path: photoPath,
                status: 'reported',
                step: 0
            }
        });
    } catch (error) {
        console.error('Error submitting complaint:', error && error.stack ? error.stack : error);
        res.status(500).json({ success: false, message: 'Server error', error: (error && error.message) ? error.message : '' });
    }
});

// 2. Get all complaints for the feed
app.get('/api/complaints', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM complaints ORDER BY created_at DESC');

        // Transform data to match frontend expectations
        const transformedData = rows.map(row => ({
            id: row.req_id,
            name: row.name,
            contact: row.contact,
            title: row.title,
            category: row.category,
            urgency: row.urgency,
            location: row.location,
            description: row.description,
            time: new Date(row.created_at).toLocaleString(),
            status: row.status,
            step: row.step,
            photo: row.photo_path
        }));

        res.json({ success: true, data: transformedData });
    } catch (error) {
        console.error('Error fetching complaints:', error && error.stack ? error.stack : error);
        res.status(500).json({ success: false, message: 'Server error', error: (error && error.message) ? error.message : '' });
    }
});

// Health endpoint for quick checks
app.get('/__health', async (req, res) => {
    try {
        if (!pool) return res.json({ ok: false, db: 'pool-missing' });
        await pool.query('SELECT 1');
        res.json({ ok: true, db: 'ok', port: activePort || desiredPort });
    } catch (err) {
        console.error('Health check failed:', err && err.stack ? err.stack : err);
        res.json({ ok: false, db: 'error', error: err && err.message ? err.message : '' });
    }
});

function startServer(currentPort) {
    const server = app.listen(currentPort, () => {
        activePort = currentPort;
        console.log(`Server is running on http://localhost:${currentPort}`);
    });
    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.warn(`Port ${currentPort} in use. Trying ${currentPort + 1}...`);
            startServer(currentPort + 1);
            return;
        }
        console.error('Server failed to start:', err);
        process.exit(1);
    });
}
startServer(desiredPort);
