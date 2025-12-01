/**
 * Enhanced Police Station Monitoring Server
 * With Evidence Management, Auto-Healing, Multi-Channel Alerts, and Advanced Hardware Features
 * 
 * Author: Matrix Agent
 * Version: 3.0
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

// Import enhanced services
const EvidenceManager = require('./services/evidenceManager');
const AutoHealingEngine = require('./services/autoHealingEngine');
const MultiChannelAlertService = require('./services/multiChannelAlertService');

// Import advanced hardware services
const RemoteDesktopService = require('./services/remoteDesktopService');
const BIOSMonitorService = require('./services/biosMonitorService');
const AMTIntegrationService = require('./services/amtIntegrationService');
const ForensicsToolkit = require('./services/forensicsToolkit');

// Import routes
const enhancedRoutes = require('./routes/enhancedRoutes');
const hardwareRoutes = require('./routes/hardwareRoutes');

// Import enhanced models
const { 
    Evidence, 
    ChainOfCustody, 
    HealingLog, 
    AlertRecipient, 
    AlertLog,
    RemoteDesktopSession,
    RemoteDesktopLog,
    BIOSSnapshot,
    BIOSChangeLog,
    AMTDevice,
    AMTPowerLog,
    ForensicLog
} = require('./models/enhancedModels');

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
    windowMs: 15 * 60 * 1000,
    max: 100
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

// Make mongoose connection available to routes
app.set('db', mongoose.connection);

// Redis Connection
const redisClient = redis.createClient({
    url: process.env.REDIS_URL || 'redis://localhost:6379'
});

redisClient.connect().then(() => {
    console.log('✅ Connected to Redis');
}).catch(err => {
    console.error('⚠️  Redis connection error:', err);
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
    hostname: String,
    platform: String,
    arch: String,
    version: String,
    location: {
        latitude: Number,
        longitude: Number,
        address: String
    },
    metrics: {
        cpu: {
            usage: Number,
            cores: Number
        },
        memory: {
            total: Number,
            free: Number,
            used: Number,
            usagePercent: Number
        },
        disk: [{
            mount: String,
            total: Number,
            used: Number,
            available: Number,
            usagePercent: Number
        }],
        network: [{
            interface: String,
            rx: Number,
            tx: Number
        }],
        uptime: Number
    },
    health: {
        status: { type: String, enum: ['HEALTHY', 'DEGRADED', 'UNHEALTHY'], default: 'HEALTHY' },
        lastCheck: Date,
        issues: [String]
    },
    metadata: mongoose.Schema.Types.Mixed,
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

DeviceSchema.index({ stationId: 1, deviceType: 1 });
DeviceSchema.index({ status: 1 });
const Device = mongoose.model('Device', DeviceSchema);

// Station Schema
const StationSchema = new mongoose.Schema({
    stationId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    type: { 
        type: String, 
        enum: ['POLICE_STATION', 'CYBER_CELL', 'HEADQUARTERS', 'DISTRICT_OFFICE'],
        default: 'POLICE_STATION'
    },
    district: String,
    state: String,
    location: {
        latitude: Number,
        longitude: Number,
        address: String
    },
    contact: {
        phone: String,
        email: String,
        officer: String,
        rank: String
    },
    devices: [{ type: String }],
    active: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

StationSchema.index({ district: 1, state: 1 });
const Station = mongoose.model('Station', StationSchema);

// Initialize Enhanced Services
let evidenceManager;
let autoHealingEngine;
let alertService;

// Initialize Advanced Hardware Services
let remoteDesktopService;
let biosMonitorService;
let amtIntegrationService;
let forensicsToolkit;

// Initialize services after database connection
mongoose.connection.once('open', () => {
    console.log('🔧 Initializing enhanced services...');
    
    // Create temporary alert service for initialization
    const tempAlertService = {
        sendAlert: async (data) => {
            console.log('[TempAlertService] Alert:', data.type, data.message);
        }
    };
    
    // Initialize core services
    evidenceManager = new EvidenceManager(mongoose.connection, tempAlertService);
    autoHealingEngine = new AutoHealingEngine(mongoose.connection, tempAlertService);
    alertService = new MultiChannelAlertService(mongoose.connection);
    
    // Replace temp alert service with real one in evidence manager and auto-healing
    evidenceManager.alertService = alertService;
    autoHealingEngine.alertService = alertService;
    
    // Initialize advanced hardware services
    console.log('🔧 Initializing advanced hardware services...');
    remoteDesktopService = new RemoteDesktopService(mongoose.connection, io);
    biosMonitorService = new BIOSMonitorService(mongoose.connection, alertService);
    amtIntegrationService = new AMTIntegrationService(mongoose.connection, alertService);
    forensicsToolkit = new ForensicsToolkit(mongoose.connection, alertService);
    
    console.log('✅ All services initialized successfully');
    
    // Start auto-healing engine
    autoHealingEngine.start(5); // 5-minute interval
    
    console.log('✅ Enhanced services initialized');
    
    // Setup routes
    app.use('/api', enhancedRoutes(evidenceManager, autoHealingEngine, alertService));
    app.use('/api/hardware', hardwareRoutes(
        remoteDesktopService,
        biosMonitorService,
        amtIntegrationService,
        forensicsToolkit
    ));
    console.log('✅ All routes registered');
});

// ============================================
// WEBSOCKET HANDLERS
// ============================================

const connectedAgents = new Map();

io.on('connection', (socket) => {
    console.log(`🔌 Client connected: ${socket.id}`);
    
    // Agent registration
    socket.on('agent:register', async (data) => {
        try {
            const { deviceId, stationId, deviceType, hostname, platform, arch, version } = data;
            
            console.log(`📱 Agent registered: ${deviceId} (${deviceType})`);
            
            // Update or create device
            const device = await Device.findOneAndUpdate(
                { deviceId },
                {
                    $set: {
                        deviceId,
                        stationId,
                        deviceType,
                        hostname,
                        platform,
                        arch,
                        version,
                        status: 'online',
                        lastSeen: new Date(),
                        updatedAt: new Date()
                    }
                },
                { upsert: true, new: true }
            );
            
            connectedAgents.set(deviceId, {
                socketId: socket.id,
                device: device.toObject(),
                connectedAt: new Date()
            });
            
            socket.join(`station:${stationId}`);
            socket.join(`device:${deviceId}`);
            
            socket.emit('agent:registered', {
                success: true,
                device: device.toObject()
            });
            
            // Broadcast to dashboard
            io.emit('device:online', {
                deviceId,
                stationId,
                timestamp: new Date()
            });
            
        } catch (error) {
            console.error('Agent registration error:', error);
            socket.emit('agent:registered', {
                success: false,
                error: error.message
            });
        }
    });
    
    // Heartbeat
    socket.on('agent:heartbeat', async (data) => {
        try {
            const { deviceId, timestamp, uptime } = data;
            
            await Device.updateOne(
                { deviceId },
                {
                    $set: {
                        status: 'online',
                        lastSeen: new Date(),
                        'metrics.uptime': uptime
                    }
                }
            );
            
            const agent = connectedAgents.get(deviceId);
            if (agent) {
                agent.lastHeartbeat = new Date();
            }
            
        } catch (error) {
            console.error('Heartbeat error:', error);
        }
    });
    
    // Metrics update
    socket.on('agent:metrics', async (data) => {
        try {
            const { deviceId, stationId, cpu, memory, disk, network, processes, uptime } = data;
            
            await Device.updateOne(
                { deviceId },
                {
                    $set: {
                        metrics: {
                            cpu,
                            memory,
                            disk,
                            network,
                            uptime
                        },
                        lastSeen: new Date()
                    }
                }
            );
            
            // Broadcast to dashboard
            io.to(`station:${stationId}`).emit('device:metrics', data);
            
        } catch (error) {
            console.error('Metrics update error:', error);
        }
    });
    
    // Health check results
    socket.on('agent:health', async (data) => {
        try {
            const { deviceId, healthy, issues } = data;
            
            await Device.updateOne(
                { deviceId },
                {
                    $set: {
                        'health.status': healthy ? 'HEALTHY' : 'DEGRADED',
                        'health.lastCheck': new Date(),
                        'health.issues': issues.map(i => i.type)
                    }
                }
            );
            
            // If unhealthy, send alert
            if (!healthy) {
                await alertService.sendAlert({
                    type: 'DEVICE_UNHEALTHY',
                    severity: 'HIGH',
                    message: `Device ${deviceId} has ${issues.length} health issues`,
                    deviceId,
                    metadata: { issues }
                }, ['email', 'push']);
            }
            
        } catch (error) {
            console.error('Health check error:', error);
        }
    });
    
    // Auto-healing results
    socket.on('agent:healing', async (data) => {
        try {
            const { deviceId, issueType, severity, success, actions, duration } = data;
            
            console.log(`🔧 Auto-healing: ${deviceId} - ${issueType} - ${success ? 'SUCCESS' : 'FAILED'}`);
            
            // Save to database
            const healingLog = new HealingLog({
                issueType,
                severity,
                success,
                actions,
                duration,
                deviceId,
                timestamp: new Date()
            });
            await healingLog.save();
            
            // Broadcast to dashboard
            io.emit('healing:update', {
                deviceId,
                issueType,
                success,
                timestamp: new Date()
            });
            
        } catch (error) {
            console.error('Healing log error:', error);
        }
    });
    
    // Evidence registration from agent
    socket.on('agent:evidence', async (data, callback) => {
        try {
            console.log(`📁 Evidence auto-sync: ${data.fileName} (${data.type})`);
            
            const result = await evidenceManager.registerEvidence(data);
            
            // Broadcast to dashboard
            io.emit('evidence:new', {
                evidenceId: result.evidenceId,
                fileName: data.fileName,
                type: data.type,
                stationId: data.stationId,
                timestamp: new Date()
            });
            
            if (callback) callback({ success: true, result });
            
        } catch (error) {
            console.error('Evidence registration error:', error);
            if (callback) callback({ success: false, error: error.message });
        }
    });
    
    // Disconnect
    socket.on('disconnect', async () => {
        console.log(`🔌 Client disconnected: ${socket.id}`);
        
        // Find and update device status
        for (const [deviceId, agent] of connectedAgents.entries()) {
            if (agent.socketId === socket.id) {
                await Device.updateOne(
                    { deviceId },
                    { $set: { status: 'offline', lastSeen: new Date() } }
                );
                
                io.emit('device:offline', {
                    deviceId,
                    stationId: agent.device.stationId,
                    timestamp: new Date()
                });
                
                connectedAgents.delete(deviceId);
                break;
            }
        }
    });
});

// ============================================
// REST API ROUTES
// ============================================

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        status: 'healthy',
        version: '3.0',
        timestamp: new Date(),
        services: {
            mongodb: mongoose.connection.readyState === 1,
            redis: redisClient.isOpen,
            evidenceManager: !!evidenceManager,
            autoHealing: !!autoHealingEngine,
            alerts: !!alertService,
            remoteDesktop: !!remoteDesktopService,
            biosMonitor: !!biosMonitorService,
            amtIntegration: !!amtIntegrationService,
            forensicsToolkit: !!forensicsToolkit
        }
    });
});

// Get all devices
app.get('/api/devices', async (req, res) => {
    try {
        const { stationId, status, deviceType } = req.query;
        
        const query = {};
        if (stationId) query.stationId = stationId;
        if (status) query.status = status;
        if (deviceType) query.deviceType = deviceType;
        
        const devices = await Device.find(query).sort({ lastSeen: -1 });
        
        res.json({
            success: true,
            count: devices.length,
            devices
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get device by ID
app.get('/api/devices/:deviceId', async (req, res) => {
    try {
        const device = await Device.findOne({ deviceId: req.params.deviceId });
        
        if (!device) {
            return res.status(404).json({
                success: false,
                error: 'Device not found'
            });
        }
        
        res.json({
            success: true,
            device
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get all stations
app.get('/api/stations', async (req, res) => {
    try {
        const stations = await Station.find({ active: true });
        
        res.json({
            success: true,
            count: stations.length,
            stations
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Create station
app.post('/api/stations', async (req, res) => {
    try {
        const station = new Station(req.body);
        await station.save();
        
        res.json({
            success: true,
            station
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Dashboard statistics
app.get('/api/stats/dashboard', async (req, res) => {
    try {
        const [
            totalDevices,
            onlineDevices,
            totalStations,
            totalEvidence,
            recentHealing,
            criticalAlerts
        ] = await Promise.all([
            Device.countDocuments(),
            Device.countDocuments({ status: 'online' }),
            Station.countDocuments({ active: true }),
            Evidence.countDocuments(),
            HealingLog.countDocuments({
                timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
            }),
            AlertLog.countDocuments({
                severity: 'CRITICAL',
                timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
            })
        ]);
        
        res.json({
            success: true,
            stats: {
                devices: {
                    total: totalDevices,
                    online: onlineDevices,
                    offline: totalDevices - onlineDevices
                },
                stations: totalStations,
                evidence: totalEvidence,
                healing: {
                    last24h: recentHealing
                },
                alerts: {
                    critical: criticalAlerts
                }
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({
        success: false,
        error: err.message || 'Internal server error'
    });
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log('='.repeat(60));
    console.log('🚀 Enhanced Police Station Monitoring Server v3.0');
    console.log('='.repeat(60));
    console.log(`📡 Server running on port ${PORT}`);
    console.log(`🌐 API: http://localhost:${PORT}/api`);
    console.log(`🔌 WebSocket: ws://localhost:${PORT}`);
    console.log('='.repeat(60));
    console.log('✨ Core Features:');
    console.log('  ✓ Evidence Management (Blockchain-style)');
    console.log('  ✓ Auto-Healing System');
    console.log('  ✓ Multi-Channel Alerts (Email/SMS/WhatsApp/Push)');
    console.log('  ✓ Tamper-Proof Logging');
    console.log('  ✓ Real-time Monitoring');
    console.log('');
    console.log('🔧 Advanced Hardware Features:');
    console.log('  ✓ Remote Desktop (KVM Screen Sharing)');
    console.log('  ✓ BIOS/Firmware Monitoring');
    console.log('  ✓ Intel AMT Out-of-Band Management');
    console.log('  ✓ Hardware Forensics Toolkit');
    console.log('='.repeat(60));
});

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down server...');
    
    if (autoHealingEngine) {
        autoHealingEngine.stop();
    }
    
    await mongoose.connection.close();
    await redisClient.quit();
    
    server.close(() => {
        console.log('✅ Server shutdown complete');
        process.exit(0);
    });
});

module.exports = { app, server, io };
