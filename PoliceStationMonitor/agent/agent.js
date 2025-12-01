/**
 * Police Station Monitoring Agent
 * Runs on each device in the police station
 * Based on MeshAgent architecture
 * 
 * Author: Matrix Agent
 * License: Proprietary
 */

const os = require('os');
const fs = require('fs');
const crypto = require('crypto');
const { exec } = require('child_process');
const io = require('socket.io-client');
const chokidar = require('chokidar');
const si = require('systeminformation');

// Configuration
const CONFIG = {
    serverUrl: process.env.SERVER_URL || 'http://localhost:3000',
    deviceId: process.env.DEVICE_ID || generateDeviceId(),
    stationId: process.env.STATION_ID || 'UNKNOWN',
    deviceType: process.env.DEVICE_TYPE || 'PC',
    authToken: process.env.AUTH_TOKEN || '',
    heartbeatInterval: 30000, // 30 seconds
    metricsInterval: 60000,   // 1 minute
    reconnectInterval: 5000,   // 5 seconds
    logDir: '/var/log/police-monitor/',
    watchPaths: [
        '/var/fir/',           // FIR files
        '/var/cctv/',          // CCTV recordings
        '/var/evidence/',      // Evidence files
        '/var/biometric/'      // Biometric data
    ]
};

// Ensure log directory exists
if (!fs.existsSync(CONFIG.logDir)) {
    fs.mkdirSync(CONFIG.logDir, { recursive: true });
}

// Socket.io client
let socket = null;
let isConnected = false;
let reconnectAttempts = 0;

// Device ID generation
function generateDeviceId() {
    const interfaces = os.networkInterfaces();
    const macs = [];
    
    for (const iface of Object.values(interfaces)) {
        for (const addr of iface) {
            if (addr.mac && addr.mac !== '00:00:00:00:00:00') {
                macs.push(addr.mac);
            }
        }
    }
    
    const uniqueMac = macs.sort()[0] || crypto.randomBytes(6).toString('hex');
    return `${CONFIG.stationId}_${uniqueMac.replace(/:/g, '')}`;
}

// Hash function for tamper detection
function hashData(data) {
    return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
}

// Log to file
function logToFile(message, level = 'INFO') {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] [${level}] ${message}\n`;
    
    fs.appendFile(
        `${CONFIG.logDir}/agent.log`,
        logEntry,
        (err) => { if (err) console.error('Log write error:', err); }
    );
    
    console.log(logEntry.trim());
}

// Connect to server
function connectToServer() {
    socket = io(CONFIG.serverUrl, {
        transports: ['websocket'],
        reconnection: true,
        reconnectionDelay: CONFIG.reconnectInterval,
        reconnectionAttempts: Infinity
    });
    
    socket.on('connect', () => {
        isConnected = true;
        reconnectAttempts = 0;
        logToFile('Connected to server', 'INFO');
        
        // Authenticate
        socket.emit('agent:auth', {
            deviceId: CONFIG.deviceId,
            stationId: CONFIG.stationId,
            authToken: CONFIG.authToken,
            deviceType: CONFIG.deviceType,
            hostname: os.hostname(),
            platform: os.platform(),
            arch: os.arch()
        });
    });
    
    socket.on('auth:success', (data) => {
        logToFile(`Authentication successful: ${data.deviceId}`, 'INFO');
        startMonitoring();
    });
    
    socket.on('auth:error', (data) => {
        logToFile(`Authentication failed: ${data.message}`, 'ERROR');
    });
    
    socket.on('disconnect', () => {
        isConnected = false;
        logToFile('Disconnected from server', 'WARN');
        stopMonitoring();
    });
    
    socket.on('error', (error) => {
        logToFile(`Socket error: ${error}`, 'ERROR');
    });
    
    socket.on('reconnect_attempt', () => {
        reconnectAttempts++;
        logToFile(`Reconnection attempt #${reconnectAttempts}`, 'INFO');
    });
    
    // Remote command execution
    socket.on('command:execute', async (data) => {
        await executeCommand(data);
    });
    
    // Remote file request
    socket.on('file:request', async (data) => {
        await sendFile(data);
    });
    
    // Configuration update
    socket.on('config:update', (data) => {
        updateConfig(data);
    });
}

// Monitoring intervals
let heartbeatTimer = null;
let metricsTimer = null;

function startMonitoring() {
    // Heartbeat
    heartbeatTimer = setInterval(() => {
        if (isConnected) {
            socket.emit('heartbeat', { 
                deviceId: CONFIG.deviceId,
                timestamp: new Date()
            });
        }
    }, CONFIG.heartbeatInterval);
    
    // Metrics collection
    metricsTimer = setInterval(async () => {
        if (isConnected) {
            await collectAndSendMetrics();
        }
    }, CONFIG.metricsInterval);
    
    // Start file watchers
    startFileWatchers();
    
    // Start USB monitoring
    startUSBMonitoring();
    
    // Start network monitoring
    startNetworkMonitoring();
    
    logToFile('Monitoring started', 'INFO');
}

function stopMonitoring() {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    if (metricsTimer) clearInterval(metricsTimer);
    logToFile('Monitoring stopped', 'INFO');
}

// Collect system metrics
async function collectAndSendMetrics() {
    try {
        const [cpu, mem, disk, temp] = await Promise.all([
            si.currentLoad(),
            si.mem(),
            si.fsSize(),
            si.cpuTemperature()
        ]);
        
        const metrics = {
            cpuUsage: cpu.currentLoad.toFixed(2),
            memoryUsage: ((mem.used / mem.total) * 100).toFixed(2),
            diskUsage: disk.length > 0 ? ((disk[0].used / disk[0].size) * 100).toFixed(2) : 0,
            temperature: temp.main || 0,
            uptime: os.uptime()
        };
        
        socket.emit('metrics:update', {
            deviceId: CONFIG.deviceId,
            metrics,
            timestamp: new Date()
        });
        
        logToFile(`Metrics sent: CPU=${metrics.cpuUsage}%, MEM=${metrics.memoryUsage}%, DISK=${metrics.diskUsage}%`, 'DEBUG');
    } catch (error) {
        logToFile(`Metrics collection error: ${error.message}`, 'ERROR');
    }
}

// File watchers
function startFileWatchers() {
    CONFIG.watchPaths.forEach(path => {
        if (!fs.existsSync(path)) {
            fs.mkdirSync(path, { recursive: true });
        }
        
        const watcher = chokidar.watch(path, {
            persistent: true,
            ignoreInitial: true
        });
        
        watcher.on('add', (filePath) => {
            handleFileEvent('FILE_CREATED', filePath);
        });
        
        watcher.on('change', (filePath) => {
            handleFileEvent('FILE_MODIFIED', filePath);
        });
        
        watcher.on('unlink', (filePath) => {
            handleFileEvent('FILE_DELETED', filePath);
        });
        
        logToFile(`Watching directory: ${path}`, 'INFO');
    });
}

// Handle file events
async function handleFileEvent(eventType, filePath) {
    try {
        const stats = fs.existsSync(filePath) ? fs.statSync(filePath) : null;
        const fileHash = stats ? await calculateFileHash(filePath) : null;
        
        const eventData = {
            deviceId: CONFIG.deviceId,
            stationId: CONFIG.stationId,
            eventType,
            severity: 'info',
            description: `File ${eventType.toLowerCase()}: ${filePath}`,
            details: {
                filePath,
                fileName: filePath.split('/').pop(),
                fileSize: stats ? stats.size : 0,
                fileHash,
                timestamp: new Date()
            },
            hash: null,
            timestamp: new Date()
        };
        
        // Generate tamper-proof hash
        eventData.hash = hashData(eventData);
        
        socket.emit('event:log', eventData);
        logToFile(`File event: ${eventType} - ${filePath}`, 'INFO');
        
        // Special handling for critical files
        if (filePath.includes('/fir/') || filePath.includes('/evidence/')) {
            // Create alert for evidence file creation
            socket.emit('alert:create', {
                deviceId: CONFIG.deviceId,
                stationId: CONFIG.stationId,
                alertType: 'FILE_CREATED',
                severity: 'high',
                message: `New evidence file created: ${filePath}`,
                createdAt: new Date()
            });
        }
    } catch (error) {
        logToFile(`File event handling error: ${error.message}`, 'ERROR');
    }
}

// Calculate file hash
function calculateFileHash(filePath) {
    return new Promise((resolve, reject) => {
        const hash = crypto.createHash('sha256');
        const stream = fs.createReadStream(filePath);
        
        stream.on('data', (data) => hash.update(data));
        stream.on('end', () => resolve(hash.digest('hex')));
        stream.on('error', reject);
    });
}

// USB monitoring
function startUSBMonitoring() {
    // Linux: Monitor /dev/disk/by-id for USB devices
    if (os.platform() === 'linux') {
        const usbWatcher = chokidar.watch('/dev/disk/by-id', {
            persistent: true,
            ignoreInitial: true
        });
        
        usbWatcher.on('add', (path) => {
            if (path.includes('usb')) {
                logEvent('USB_CONNECTED', 'warning', `USB device connected: ${path}`);
            }
        });
        
        usbWatcher.on('unlink', (path) => {
            if (path.includes('usb')) {
                logEvent('USB_DISCONNECTED', 'info', `USB device disconnected: ${path}`);
            }
        });
        
        logToFile('USB monitoring started', 'INFO');
    }
}

// Network monitoring
function startNetworkMonitoring() {
    setInterval(async () => {
        try {
            const networkStats = await si.networkStats();
            const activeConnections = await si.networkConnections();
            
            // Check for suspicious connections
            const suspiciousConnections = activeConnections.filter(conn => 
                conn.state === 'ESTABLISHED' && 
                !isWhitelistedIP(conn.peerAddress)
            );
            
            if (suspiciousConnections.length > 0) {
                logEvent(
                    'NETWORK_CHANGE',
                    'warning',
                    `Suspicious network connections detected: ${suspiciousConnections.length}`,
                    { connections: suspiciousConnections }
                );
            }
        } catch (error) {
            logToFile(`Network monitoring error: ${error.message}`, 'ERROR');
        }
    }, 60000); // Every minute
}

// Whitelist check (should be configurable)
function isWhitelistedIP(ip) {
    const whitelist = [
        CONFIG.serverUrl.match(/https?:\/\/([^:\/]+)/)?.[1],
        '127.0.0.1',
        'localhost'
    ];
    return whitelist.includes(ip);
}

// Log event to server
function logEvent(eventType, severity, description, details = {}) {
    const eventData = {
        deviceId: CONFIG.deviceId,
        stationId: CONFIG.stationId,
        eventType,
        severity,
        description,
        details,
        timestamp: new Date()
    };
    
    eventData.hash = hashData(eventData);
    
    if (isConnected) {
        socket.emit('event:log', eventData);
    }
    
    logToFile(`Event: ${eventType} - ${description}`, severity.toUpperCase());
}

// Execute remote command
async function executeCommand(data) {
    const { command, args, requestId } = data;
    
    logToFile(`Executing command: ${command}`, 'INFO');
    
    // Whitelist allowed commands for security
    const allowedCommands = [
        'systemctl restart',
        'systemctl status',
        'df -h',
        'free -m',
        'top -bn1',
        'netstat -tulpn',
        'ps aux'
    ];
    
    const fullCommand = args ? `${command} ${args}` : command;
    const isAllowed = allowedCommands.some(cmd => fullCommand.startsWith(cmd));
    
    if (!isAllowed) {
        socket.emit('command:result', {
            requestId,
            success: false,
            error: 'Command not allowed'
        });
        return;
    }
    
    exec(fullCommand, (error, stdout, stderr) => {
        socket.emit('command:result', {
            requestId,
            success: !error,
            output: stdout,
            error: stderr || (error ? error.message : null)
        });
    });
}

// Send file to server
async function sendFile(data) {
    const { filePath, requestId } = data;
    
    try {
        if (!fs.existsSync(filePath)) {
            socket.emit('file:result', {
                requestId,
                success: false,
                error: 'File not found'
            });
            return;
        }
        
        const fileContent = fs.readFileSync(filePath, 'base64');
        const fileHash = await calculateFileHash(filePath);
        const stats = fs.statSync(filePath);
        
        socket.emit('file:result', {
            requestId,
            success: true,
            fileName: filePath.split('/').pop(),
            fileSize: stats.size,
            fileHash,
            content: fileContent
        });
        
        logToFile(`File sent: ${filePath}`, 'INFO');
    } catch (error) {
        socket.emit('file:result', {
            requestId,
            success: false,
            error: error.message
        });
    }
}

// Update configuration
function updateConfig(newConfig) {
    Object.assign(CONFIG, newConfig);
    logToFile('Configuration updated', 'INFO');
    
    // Restart monitoring with new config
    stopMonitoring();
    if (isConnected) {
        startMonitoring();
    }
}

// Initialize agent
function init() {
    logToFile(`Police Station Monitoring Agent v1.0.0`, 'INFO');
    logToFile(`Device ID: ${CONFIG.deviceId}`, 'INFO');
    logToFile(`Station ID: ${CONFIG.stationId}`, 'INFO');
    logToFile(`Device Type: ${CONFIG.deviceType}`, 'INFO');
    logToFile(`Server URL: ${CONFIG.serverUrl}`, 'INFO');
    
    // Log system boot event
    logEvent('SYSTEM_BOOT', 'info', 'Agent started', {
        hostname: os.hostname(),
        platform: os.platform(),
        arch: os.arch(),
        uptime: os.uptime()
    });
    
    // Connect to server
    connectToServer();
}

// Graceful shutdown
process.on('SIGTERM', () => {
    logToFile('Received SIGTERM, shutting down gracefully...', 'INFO');
    logEvent('SYSTEM_SHUTDOWN', 'info', 'Agent stopping');
    
    if (socket) {
        socket.disconnect();
    }
    
    setTimeout(() => {
        process.exit(0);
    }, 1000);
});

process.on('SIGINT', () => {
    logToFile('Received SIGINT, shutting down gracefully...', 'INFO');
    logEvent('SYSTEM_SHUTDOWN', 'info', 'Agent stopping');
    
    if (socket) {
        socket.disconnect();
    }
    
    setTimeout(() => {
        process.exit(0);
    }, 1000);
});

// Uncaught exception handler
process.on('uncaughtException', (error) => {
    logToFile(`Uncaught exception: ${error.message}`, 'CRITICAL');
    logToFile(error.stack, 'CRITICAL');
});

// Start the agent
init();

module.exports = { CONFIG, logEvent, logToFile };
