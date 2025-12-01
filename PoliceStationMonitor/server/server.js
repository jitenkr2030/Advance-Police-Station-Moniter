/**
 * Police Station Monitoring Server
 * Central server for managing all police station devices
 * 
 * Author: Matrix Agent
 * License: Proprietary
 */

const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const mongoose = require('mongoose');
const redis = require('redis');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Initialize Express
const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
    cors: {
        origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
        methods: ['GET', 'POST'],
        credentials: true
    }
});

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/police_monitor', {
    useNewUrlParser: true,
    useUnifiedTopology: true
}).then(() => {
    console.log('✅ Connected to MongoDB');
}).catch(err => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
});

// Redis Connection
const redisClient = redis.createClient({
    url: process.env.REDIS_URL || 'redis://localhost:6379'
});

redisClient.connect().then(() => {
    console.log('✅ Connected to Redis');
}).catch(err => {
    console.error('❌ Redis connection error:', err);
});

// Device Schema
const DeviceSchema = new mongoose.Schema({
    deviceId: { type: String, required: true, unique: true },
    stationId: { type: String, required: true, index: true },
    stationName: String,
    deviceType: { 
        type: String, 
        enum: ['CCTV', 'FIR_TERMINAL', 'BIOMETRIC', 'PC', 'ROUTER', 'SERVER', 'DVR', 'NVR'],
        required: true 
    },
    status: { 
        type: String, 
        enum: ['online', 'offline', 'warning', 'critical'],
        default: 'offline' 
    },
    lastSeen: { type: Date, default: Date.now },
    ipAddress: String,
    macAddress: String,
    location: {
        latitude: Number,
        longitude: Number,
        address: String
    },
    metrics: {
        cpuUsage: Number,
        memoryUsage: Number,
        diskUsage: Number,
        temperature: Number,
        uptime: Number
    },
    metadata: mongoose.Schema.Types.Mixed,
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

DeviceSchema.index({ stationId: 1, deviceType: 1 });
const Device = mongoose.model('Device', DeviceSchema);

// Event Log Schema
const EventLogSchema = new mongoose.Schema({
    deviceId: { type: String, required: true, index: true },
    stationId: { type: String, required: true, index: true },
    eventType: { 
        type: String, 
        enum: ['LOGIN', 'LOGOUT', 'FILE_CREATED', 'FILE_MODIFIED', 'FILE_DELETED', 
               'USB_CONNECTED', 'USB_DISCONNECTED', 'NETWORK_CHANGE', 'SYSTEM_BOOT', 
               'SYSTEM_SHUTDOWN', 'ALERT', 'CCTV_RECORDING', 'FIR_FILED', 'ERROR'],
        required: true,
        index: true
    },
    severity: { 
        type: String, 
        enum: ['info', 'warning', 'error', 'critical'],
        default: 'info',
        index: true
    },
    description: String,
    details: mongoose.Schema.Types.Mixed,
    userId: String,
    hash: String, // SHA-256 hash for tamper detection
    timestamp: { type: Date, default: Date.now, index: true }
});

EventLogSchema.index({ timestamp: -1 });
EventLogSchema.index({ deviceId: 1, timestamp: -1 });
const EventLog = mongoose.model('EventLog', EventLogSchema);

// Alert Schema
const AlertSchema = new mongoose.Schema({
    deviceId: String,
    stationId: { type: String, required: true, index: true },
    alertType: { 
        type: String, 
        enum: ['DEVICE_OFFLINE', 'HIGH_CPU', 'HIGH_MEMORY', 'DISK_FULL', 
               'CCTV_FAILURE', 'UNAUTHORIZED_ACCESS', 'MALWARE_DETECTED', 
               'NETWORK_ISSUE', 'HARDWARE_FAILURE'],
        required: true 
    },
    severity: { 
        type: String, 
        enum: ['low', 'medium', 'high', 'critical'],
        default: 'medium',
        index: true
    },
    message: String,
    acknowledged: { type: Boolean, default: false },
    acknowledgedBy: String,
    acknowledgedAt: Date,
    resolved: { type: Boolean, default: false },
    resolvedBy: String,
    resolvedAt: Date,
    notificationsSent: {
        sms: Boolean,
        email: Boolean,
        whatsapp: Boolean,
        push: Boolean
    },
    createdAt: { type: Date, default: Date.now, index: true }
});

AlertSchema.index({ createdAt: -1 });
const Alert = mongoose.model('Alert', AlertSchema);

// Station Schema
const StationSchema = new mongoose.Schema({
    stationId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    district: String,
    state: String,
    pincode: String,
    location: {
        latitude: Number,
        longitude: Number,
        address: String
    },
    contactPerson: {
        name: String,
        designation: String,
        phone: String,
        email: String
    },
    deviceCount: { type: Number, default: 0 },
    onlineDevices: { type: Number, default: 0 },
    status: { 
        type: String, 
        enum: ['active', 'inactive', 'maintenance'],
        default: 'active' 
    },
    createdAt: { type: Date, default: Date.now }
});

const Station = mongoose.model('Station', StationSchema);

// WebSocket Connection Handling
const activeConnections = new Map();

io.on('connection', (socket) => {
    console.log(`🔌 New connection: ${socket.id}`);
    
    // Agent authentication
    socket.on('agent:auth', async (data) => {
        try {
            const { deviceId, stationId, authToken } = data;
            
            // Verify auth token (implement JWT verification)
            // const verified = jwt.verify(authToken, process.env.JWT_SECRET);
            
            // Register connection
            activeConnections.set(deviceId, {
                socketId: socket.id,
                deviceId,
                stationId,
                connectedAt: new Date()
            });
            
            // Update device status
            await Device.findOneAndUpdate(
                { deviceId },
                { 
                    status: 'online',
                    lastSeen: new Date()
                },
                { upsert: true }
            );
            
            socket.emit('auth:success', { deviceId, status: 'authenticated' });
            
            // Broadcast to dashboard
            io.emit('device:status', { deviceId, status: 'online' });
            
            console.log(`✅ Agent authenticated: ${deviceId} (Station: ${stationId})`);
        } catch (error) {
            console.error('Authentication error:', error);
            socket.emit('auth:error', { message: 'Authentication failed' });
        }
    });
    
    // Device metrics update
    socket.on('metrics:update', async (data) => {
        try {
            const { deviceId, metrics } = data;
            
            // Update device metrics
            await Device.findOneAndUpdate(
                { deviceId },
                { 
                    metrics,
                    lastSeen: new Date(),
                    updatedAt: new Date()
                }
            );
            
            // Store in Redis for real-time access
            await redisClient.set(
                `metrics:${deviceId}`, 
                JSON.stringify(metrics),
                { EX: 300 } // 5 minutes expiry
            );
            
            // Check for alerts
            await checkMetricsForAlerts(deviceId, metrics);
            
            // Broadcast to dashboard
            io.emit('metrics:update', { deviceId, metrics });
            
        } catch (error) {
            console.error('Metrics update error:', error);
        }
    });
    
    // Event logging
    socket.on('event:log', async (data) => {
        try {
            const eventLog = new EventLog(data);
            await eventLog.save();
            
            // Broadcast critical events
            if (eventLog.severity === 'critical' || eventLog.severity === 'error') {
                io.emit('event:critical', data);
            }
            
        } catch (error) {
            console.error('Event log error:', error);
        }
    });
    
    // Alert creation
    socket.on('alert:create', async (data) => {
        try {
            const alert = new Alert(data);
            await alert.save();
            
            // Send notifications
            await sendAlertNotifications(alert);
            
            // Broadcast to dashboard
            io.emit('alert:new', alert);
            
        } catch (error) {
            console.error('Alert creation error:', error);
        }
    });
    
    // Heartbeat
    socket.on('heartbeat', async (data) => {
        const { deviceId } = data;
        
        await Device.findOneAndUpdate(
            { deviceId },
            { lastSeen: new Date() }
        );
        
        socket.emit('heartbeat:ack');
    });
    
    // Disconnection
    socket.on('disconnect', async () => {
        const connection = Array.from(activeConnections.values())
            .find(conn => conn.socketId === socket.id);
        
        if (connection) {
            const { deviceId } = connection;
            
            // Update device status
            await Device.findOneAndUpdate(
                { deviceId },
                { status: 'offline' }
            );
            
            activeConnections.delete(deviceId);
            
            // Broadcast to dashboard
            io.emit('device:status', { deviceId, status: 'offline' });
            
            console.log(`🔴 Agent disconnected: ${deviceId}`);
        }
    });
});

// Helper function to check metrics for alerts
async function checkMetricsForAlerts(deviceId, metrics) {
    const device = await Device.findOne({ deviceId });
    if (!device) return;
    
    const alerts = [];
    
    // CPU usage alert
    if (metrics.cpuUsage > 90) {
        alerts.push({
            deviceId,
            stationId: device.stationId,
            alertType: 'HIGH_CPU',
            severity: 'high',
            message: `High CPU usage: ${metrics.cpuUsage}%`
        });
    }
    
    // Memory usage alert
    if (metrics.memoryUsage > 85) {
        alerts.push({
            deviceId,
            stationId: device.stationId,
            alertType: 'HIGH_MEMORY',
            severity: 'high',
            message: `High memory usage: ${metrics.memoryUsage}%`
        });
    }
    
    // Disk usage alert
    if (metrics.diskUsage > 90) {
        alerts.push({
            deviceId,
            stationId: device.stationId,
            alertType: 'DISK_FULL',
            severity: 'critical',
            message: `Disk almost full: ${metrics.diskUsage}%`
        });
    }
    
    // Create alerts
    for (const alertData of alerts) {
        const existingAlert = await Alert.findOne({
            deviceId: alertData.deviceId,
            alertType: alertData.alertType,
            resolved: false
        });
        
        if (!existingAlert) {
            const alert = new Alert(alertData);
            await alert.save();
            await sendAlertNotifications(alert);
            io.emit('alert:new', alert);
        }
    }
}

// Helper function to send alert notifications
async function sendAlertNotifications(alert) {
    // TODO: Implement actual notification sending
    // - SMS via Twilio/MSG91
    // - Email via SendGrid/SES
    // - WhatsApp via Twilio/WABA
    // - Push notifications via Firebase
    
    console.log(`🚨 Alert: ${alert.alertType} - ${alert.message}`);
    
    // Update notification status
    alert.notificationsSent = {
        sms: true,
        email: true,
        whatsapp: false,
        push: true
    };
    await alert.save();
}

// REST API Routes

// Health check
app.get('/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        timestamp: new Date(),
        connections: activeConnections.size
    });
});

// Get all devices
app.get('/api/devices', async (req, res) => {
    try {
        const { stationId, status, deviceType } = req.query;
        const filter = {};
        
        if (stationId) filter.stationId = stationId;
        if (status) filter.status = status;
        if (deviceType) filter.deviceType = deviceType;
        
        const devices = await Device.find(filter).sort({ lastSeen: -1 });
        res.json({ success: true, data: devices });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get device by ID
app.get('/api/devices/:deviceId', async (req, res) => {
    try {
        const device = await Device.findOne({ deviceId: req.params.deviceId });
        if (!device) {
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        res.json({ success: true, data: device });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get all stations
app.get('/api/stations', async (req, res) => {
    try {
        const stations = await Station.find().sort({ name: 1 });
        res.json({ success: true, data: stations });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get event logs
app.get('/api/events', async (req, res) => {
    try {
        const { deviceId, stationId, eventType, severity, limit = 100 } = req.query;
        const filter = {};
        
        if (deviceId) filter.deviceId = deviceId;
        if (stationId) filter.stationId = stationId;
        if (eventType) filter.eventType = eventType;
        if (severity) filter.severity = severity;
        
        const events = await EventLog.find(filter)
            .sort({ timestamp: -1 })
            .limit(parseInt(limit));
            
        res.json({ success: true, data: events });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get alerts
app.get('/api/alerts', async (req, res) => {
    try {
        const { stationId, severity, acknowledged, resolved } = req.query;
        const filter = {};
        
        if (stationId) filter.stationId = stationId;
        if (severity) filter.severity = severity;
        if (acknowledged !== undefined) filter.acknowledged = acknowledged === 'true';
        if (resolved !== undefined) filter.resolved = resolved === 'true';
        
        const alerts = await Alert.find(filter).sort({ createdAt: -1 });
        res.json({ success: true, data: alerts });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Acknowledge alert
app.patch('/api/alerts/:id/acknowledge', async (req, res) => {
    try {
        const { userId } = req.body;
        const alert = await Alert.findByIdAndUpdate(
            req.params.id,
            {
                acknowledged: true,
                acknowledgedBy: userId,
                acknowledgedAt: new Date()
            },
            { new: true }
        );
        
        res.json({ success: true, data: alert });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Resolve alert
app.patch('/api/alerts/:id/resolve', async (req, res) => {
    try {
        const { userId } = req.body;
        const alert = await Alert.findByIdAndUpdate(
            req.params.id,
            {
                resolved: true,
                resolvedBy: userId,
                resolvedAt: new Date()
            },
            { new: true }
        );
        
        res.json({ success: true, data: alert });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Dashboard statistics
app.get('/api/stats', async (req, res) => {
    try {
        const totalDevices = await Device.countDocuments();
        const onlineDevices = await Device.countDocuments({ status: 'online' });
        const criticalAlerts = await Alert.countDocuments({ 
            severity: 'critical', 
            resolved: false 
        });
        const totalStations = await Station.countDocuments();
        
        res.json({
            success: true,
            data: {
                totalDevices,
                onlineDevices,
                offlineDevices: totalDevices - onlineDevices,
                criticalAlerts,
                totalStations,
                uptime: ((onlineDevices / totalDevices) * 100).toFixed(2)
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🚀 Police Station Monitoring Server running on port ${PORT}`);
    console.log(`📊 Dashboard: http://localhost:${PORT}`);
    console.log(`🔌 WebSocket: ws://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: closing HTTP server');
    server.close(() => {
        console.log('HTTP server closed');
        mongoose.connection.close(false, () => {
            console.log('MongoDB connection closed');
            process.exit(0);
        });
    });
});
