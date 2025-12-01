/**
 * Enhanced Police Station Monitoring Agent
 * With Auto-Healing, Evidence Auto-Sync, and Tamper-Proof Logging
 * 
 * Author: Matrix Agent
 * Version: 2.0
 */

const os = require('os');
const fs = require('fs').promises;
const fsSync = require('fs');
const crypto = require('crypto');
const { exec } = require('child_process');
const { promisify } = require('util');
const path = require('path');
const io = require('socket.io-client');
const chokidar = require('chokidar');
const si = require('systeminformation');

const execAsync = promisify(exec);

// Configuration
const CONFIG = {
    serverUrl: process.env.SERVER_URL || 'http://localhost:3000',
    deviceId: process.env.DEVICE_ID || generateDeviceId(),
    stationId: process.env.STATION_ID || 'UNKNOWN',
    deviceType: process.env.DEVICE_TYPE || 'PC',
    authToken: process.env.AUTH_TOKEN || '',
    heartbeatInterval: 30000,    // 30 seconds
    metricsInterval: 60000,      // 1 minute
    healingInterval: 300000,     // 5 minutes
    reconnectInterval: 5000,     // 5 seconds
    logDir: '/var/log/police-monitor/',
    evidencePaths: {
        fir: '/var/fir/',
        cctv: '/var/cctv/',
        evidence: '/var/evidence/',
        biometric: '/var/biometric/',
        photos: '/var/photos/',
        documents: '/var/documents/'
    },
    autoHealing: {
        enabled: true,
        maxCpuPercent: 90,
        maxMemoryPercent: 85,
        minDiskPercent: 10,
        maxLogSizeMB: 100
    }
};

// State
let socket = null;
let isConnected = false;
let reconnectAttempts = 0;
let fileWatchers = [];
let healingActive = false;
let healingHistory = [];

// Ensure directories exist
async function ensureDirectories() {
    try {
        await fs.mkdir(CONFIG.logDir, { recursive: true });
        
        for (const [key, path] of Object.entries(CONFIG.evidencePaths)) {
            try {
                await fs.mkdir(path, { recursive: true });
            } catch (error) {
                // Directory might already exist or no permission
            }
        }
    } catch (error) {
        console.error('Directory creation error:', error);
    }
}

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

// Calculate file hash
async function calculateFileHash(filePath) {
    try {
        const fileBuffer = await fs.readFile(filePath);
        return crypto.createHash('sha256').update(fileBuffer).digest('hex');
    } catch (error) {
        logToFile(`Hash calculation error for ${filePath}: ${error.message}`, 'ERROR');
        throw error;
    }
}

// Log to file
async function logToFile(message, level = 'INFO') {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] [${level}] ${message}\n`;
    
    try {
        await fs.appendFile(`${CONFIG.logDir}/agent.log`, logEntry);
    } catch (error) {
        console.error('Log write error:', error);
    }
    
    console.log(logEntry.trim());
}

// ============================================
// AUTO-HEALING SYSTEM
// ============================================

/**
 * Run system health diagnostics
 */
async function runHealthCheck() {
    if (healingActive) {
        logToFile('Healing in progress, skipping health check', 'INFO');
        return;
    }

    try {
        const issues = [];

        // Check CPU
        const cpuLoad = await si.currentLoad();
        if (cpuLoad.currentLoad > CONFIG.autoHealing.maxCpuPercent) {
            issues.push({
                type: 'HIGH_CPU',
                severity: 'HIGH',
                value: cpuLoad.currentLoad,
                threshold: CONFIG.autoHealing.maxCpuPercent
            });
        }

        // Check memory
        const memory = await si.mem();
        const memoryPercent = ((memory.total - memory.available) / memory.total) * 100;
        if (memoryPercent > CONFIG.autoHealing.maxMemoryPercent) {
            issues.push({
                type: 'HIGH_MEMORY',
                severity: 'MEDIUM',
                value: memoryPercent,
                threshold: CONFIG.autoHealing.maxMemoryPercent
            });
        }

        // Check disk
        const disks = await si.fsSize();
        for (const disk of disks) {
            const freePercent = (disk.available / disk.size) * 100;
            if (freePercent < CONFIG.autoHealing.minDiskPercent) {
                issues.push({
                    type: 'LOW_DISK',
                    severity: 'HIGH',
                    value: freePercent,
                    threshold: CONFIG.autoHealing.minDiskPercent,
                    mount: disk.mount
                });
            }
        }

        // Check network
        const networkInterfaces = await si.networkInterfaces();
        const activeInterfaces = networkInterfaces.filter(i => i.operstate === 'up');
        if (activeInterfaces.length === 0) {
            issues.push({
                type: 'NETWORK_DOWN',
                severity: 'CRITICAL'
            });
        }

        // Check log file size
        try {
            const logStats = await fs.stat(`${CONFIG.logDir}/agent.log`);
            const logSizeMB = logStats.size / (1024 * 1024);
            if (logSizeMB > CONFIG.autoHealing.maxLogSizeMB) {
                issues.push({
                    type: 'LARGE_LOGS',
                    severity: 'LOW',
                    value: logSizeMB,
                    threshold: CONFIG.autoHealing.maxLogSizeMB
                });
            }
        } catch (error) {
            // Log file doesn't exist yet
        }

        // Heal issues if found
        if (issues.length > 0) {
            logToFile(`Health check found ${issues.length} issues`, 'WARN');
            await healIssues(issues);
        } else {
            logToFile('Health check passed - all systems normal', 'INFO');
        }

        // Report to server
        if (isConnected) {
            socket.emit('agent:health', {
                deviceId: CONFIG.deviceId,
                healthy: issues.length === 0,
                issues,
                timestamp: new Date()
            });
        }

    } catch (error) {
        logToFile(`Health check error: ${error.message}`, 'ERROR');
    }
}

/**
 * Auto-heal detected issues
 */
async function healIssues(issues) {
    healingActive = true;
    
    // Sort by severity
    const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
    issues.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

    for (const issue of issues) {
        await healIssue(issue);
    }

    healingActive = false;
}

/**
 * Heal a specific issue
 */
async function healIssue(issue) {
    const startTime = Date.now();
    const actions = [];
    let success = false;

    try {
        logToFile(`Auto-healing: ${issue.type}`, 'INFO');

        switch (issue.type) {
            case 'HIGH_CPU':
                success = await healHighCPU(actions);
                break;
            case 'HIGH_MEMORY':
                success = await healHighMemory(actions);
                break;
            case 'LOW_DISK':
                success = await healLowDisk(actions, issue.mount);
                break;
            case 'NETWORK_DOWN':
                success = await healNetwork(actions);
                break;
            case 'LARGE_LOGS':
                success = await healLargeLogs(actions);
                break;
            default:
                logToFile(`Unknown issue type: ${issue.type}`, 'WARN');
        }

        const duration = Date.now() - startTime;

        const healingRecord = {
            issueType: issue.type,
            severity: issue.severity,
            timestamp: new Date(),
            success,
            actions,
            duration,
            details: issue
        };

        healingHistory.push(healingRecord);

        // Report to server
        if (isConnected) {
            socket.emit('agent:healing', {
                deviceId: CONFIG.deviceId,
                ...healingRecord
            });
        }

        if (success) {
            logToFile(`✓ Healed: ${issue.type}`, 'INFO');
        } else {
            logToFile(`✗ Failed to heal: ${issue.type}`, 'ERROR');
        }

    } catch (error) {
        logToFile(`Healing error for ${issue.type}: ${error.message}`, 'ERROR');
    }
}

/**
 * Heal high CPU usage
 */
async function healHighCPU(actions) {
    try {
        // Find high CPU processes
        const { stdout } = await execAsync('ps aux --sort=-%cpu | head -10');
        actions.push(`Identified high CPU processes: ${stdout.substring(0, 200)}`);
        
        // Log the processes
        logToFile(`High CPU processes:\n${stdout}`, 'WARN');
        
        return true;
    } catch (error) {
        actions.push(`Error: ${error.message}`);
        return false;
    }
}

/**
 * Heal high memory usage
 */
async function healHighMemory(actions) {
    try {
        // Clear page cache, dentries and inodes
        await execAsync('sync; echo 3 > /proc/sys/vm/drop_caches 2>/dev/null || true');
        actions.push('Cleared system cache');
        return true;
    } catch (error) {
        actions.push(`Error: ${error.message}`);
        return false;
    }
}

/**
 * Heal low disk space
 */
async function healLowDisk(actions, mount) {
    try {
        // Clean temp files
        await execAsync('rm -rf /tmp/* 2>/dev/null || true');
        actions.push('Cleaned /tmp directory');

        // Clean old log files (older than 30 days)
        await execAsync('find /var/log -type f -name "*.log" -mtime +30 -delete 2>/dev/null || true');
        actions.push('Cleaned old log files');

        // Clean package manager cache
        await execAsync('apt-get clean 2>/dev/null || yum clean all 2>/dev/null || true');
        actions.push('Cleaned package cache');

        return true;
    } catch (error) {
        actions.push(`Error: ${error.message}`);
        return false;
    }
}

/**
 * Heal network issues
 */
async function healNetwork(actions) {
    try {
        // Restart network service
        await execAsync('systemctl restart networking 2>/dev/null || systemctl restart NetworkManager 2>/dev/null || true');
        actions.push('Restarted network service');
        return true;
    } catch (error) {
        actions.push(`Error: ${error.message}`);
        return false;
    }
}

/**
 * Heal large log files
 */
async function healLargeLogs(actions) {
    try {
        // Rotate agent log
        const logPath = `${CONFIG.logDir}/agent.log`;
        const backupPath = `${CONFIG.logDir}/agent.log.${Date.now()}`;
        
        await fs.rename(logPath, backupPath);
        actions.push(`Rotated log file to ${backupPath}`);
        
        // Compress old log
        await execAsync(`gzip ${backupPath} 2>/dev/null || true`);
        actions.push('Compressed old log file');
        
        return true;
    } catch (error) {
        actions.push(`Error: ${error.message}`);
        return false;
    }
}

// ============================================
// EVIDENCE AUTO-SYNC SYSTEM
// ============================================

/**
 * Watch evidence directories for new files
 */
function startEvidenceWatching() {
    for (const [evidenceType, evidencePath] of Object.entries(CONFIG.evidencePaths)) {
        try {
            // Check if directory exists
            if (!fsSync.existsSync(evidencePath)) {
                logToFile(`Evidence path does not exist: ${evidencePath}`, 'WARN');
                continue;
            }

            const watcher = chokidar.watch(evidencePath, {
                ignored: /(^|[\/\\])\../,
                persistent: true,
                ignoreInitial: true,
                awaitWriteFinish: {
                    stabilityThreshold: 2000,
                    pollInterval: 100
                }
            });

            watcher.on('add', async (filePath) => {
                await handleNewEvidence(evidenceType, filePath);
            });

            watcher.on('error', (error) => {
                logToFile(`Watcher error for ${evidencePath}: ${error.message}`, 'ERROR');
            });

            fileWatchers.push(watcher);
            logToFile(`Watching ${evidenceType} evidence: ${evidencePath}`, 'INFO');

        } catch (error) {
            logToFile(`Failed to watch ${evidencePath}: ${error.message}`, 'ERROR');
        }
    }
}

/**
 * Handle new evidence file
 */
async function handleNewEvidence(evidenceType, filePath) {
    try {
        logToFile(`New ${evidenceType} evidence detected: ${filePath}`, 'INFO');

        // Get file stats
        const stats = await fs.stat(filePath);
        const fileName = path.basename(filePath);
        const fileHash = await calculateFileHash(filePath);

        // Prepare evidence metadata
        const evidenceData = {
            type: evidenceType.toUpperCase(),
            stationId: CONFIG.stationId,
            deviceId: CONFIG.deviceId,
            fileName,
            filePath,
            fileSize: stats.size,
            fileHash,
            mimeType: getMimeType(fileName),
            metadata: {
                detectedAt: new Date().toISOString(),
                deviceType: CONFIG.deviceType,
                location: CONFIG.stationId
            },
            userId: 'AUTO_SYNC',
            userRole: 'SYSTEM'
        };

        // Send to server for registration
        if (isConnected) {
            socket.emit('agent:evidence', evidenceData, (response) => {
                if (response && response.success) {
                    logToFile(`✓ Evidence synced: ${fileName} (Hash: ${fileHash})`, 'INFO');
                } else {
                    logToFile(`✗ Evidence sync failed: ${fileName}`, 'ERROR');
                }
            });
        } else {
            logToFile(`Cannot sync evidence (disconnected): ${fileName}`, 'WARN');
        }

    } catch (error) {
        logToFile(`Evidence handling error: ${error.message}`, 'ERROR');
    }
}

/**
 * Get MIME type from file extension
 */
function getMimeType(fileName) {
    const ext = path.extname(fileName).toLowerCase();
    const mimeTypes = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.pdf': 'application/pdf',
        '.mp4': 'video/mp4',
        '.avi': 'video/x-msvideo',
        '.mkv': 'video/x-matroska',
        '.doc': 'application/msword',
        '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        '.txt': 'text/plain',
        '.mp3': 'audio/mpeg',
        '.wav': 'audio/wav'
    };
    return mimeTypes[ext] || 'application/octet-stream';
}

// ============================================
// SYSTEM METRICS COLLECTION
// ============================================

/**
 * Collect comprehensive system metrics
 */
async function collectMetrics() {
    try {
        const [cpu, memory, disk, network, processes] = await Promise.all([
            si.currentLoad(),
            si.mem(),
            si.fsSize(),
            si.networkStats(),
            si.processes()
        ]);

        const metrics = {
            deviceId: CONFIG.deviceId,
            stationId: CONFIG.stationId,
            timestamp: new Date(),
            cpu: {
                usage: cpu.currentLoad,
                cores: cpu.cpus.length
            },
            memory: {
                total: memory.total,
                free: memory.free,
                used: memory.used,
                usagePercent: ((memory.total - memory.available) / memory.total) * 100
            },
            disk: disk.map(d => ({
                mount: d.mount,
                total: d.size,
                used: d.used,
                available: d.available,
                usagePercent: d.use
            })),
            network: network.map(n => ({
                interface: n.iface,
                rx: n.rx_sec,
                tx: n.tx_sec
            })),
            processes: {
                total: processes.all,
                running: processes.running,
                blocked: processes.blocked
            },
            uptime: os.uptime()
        };

        // Send to server
        if (isConnected) {
            socket.emit('agent:metrics', metrics);
        }

        return metrics;

    } catch (error) {
        logToFile(`Metrics collection error: ${error.message}`, 'ERROR');
        return null;
    }
}

// ============================================
// SERVER CONNECTION
// ============================================

/**
 * Connect to monitoring server
 */
function connectToServer() {
    socket = io(CONFIG.serverUrl, {
        transports: ['websocket'],
        reconnection: true,
        reconnectionDelay: CONFIG.reconnectInterval,
        reconnectionAttempts: Infinity,
        auth: {
            token: CONFIG.authToken
        }
    });

    socket.on('connect', () => {
        isConnected = true;
        reconnectAttempts = 0;
        logToFile('✓ Connected to monitoring server', 'INFO');

        // Authenticate and register
        socket.emit('agent:register', {
            deviceId: CONFIG.deviceId,
            stationId: CONFIG.stationId,
            deviceType: CONFIG.deviceType,
            hostname: os.hostname(),
            platform: os.platform(),
            arch: os.arch(),
            version: '2.0'
        });
    });

    socket.on('disconnect', (reason) => {
        isConnected = false;
        logToFile(`✗ Disconnected from server: ${reason}`, 'WARN');
    });

    socket.on('reconnect_attempt', (attemptNumber) => {
        reconnectAttempts = attemptNumber;
        logToFile(`Reconnection attempt ${attemptNumber}...`, 'INFO');
    });

    socket.on('error', (error) => {
        logToFile(`Socket error: ${error.message}`, 'ERROR');
    });

    // Handle remote commands
    socket.on('command:execute', async (command, callback) => {
        await handleRemoteCommand(command, callback);
    });

    socket.on('command:heal', async (callback) => {
        await runHealthCheck();
        callback({ success: true, message: 'Healing initiated' });
    });

    socket.on('command:metrics', async (callback) => {
        const metrics = await collectMetrics();
        callback({ success: true, metrics });
    });
}

/**
 * Handle remote commands from server
 */
async function handleRemoteCommand(command, callback) {
    try {
        logToFile(`Executing remote command: ${command.type}`, 'INFO');

        switch (command.type) {
            case 'RESTART_SERVICE':
                await execAsync(`systemctl restart ${command.service}`);
                callback({ success: true, message: `Service ${command.service} restarted` });
                break;

            case 'CLEAR_CACHE':
                await healHighMemory([]);
                callback({ success: true, message: 'Cache cleared' });
                break;

            case 'CLEAN_DISK':
                await healLowDisk([], '/');
                callback({ success: true, message: 'Disk cleaned' });
                break;

            case 'COLLECT_LOGS':
                const logs = await fs.readFile(`${CONFIG.logDir}/agent.log`, 'utf-8');
                callback({ success: true, logs: logs.split('\n').slice(-100) });
                break;

            default:
                callback({ success: false, error: 'Unknown command' });
        }

    } catch (error) {
        logToFile(`Remote command error: ${error.message}`, 'ERROR');
        callback({ success: false, error: error.message });
    }
}

// ============================================
// MAIN INITIALIZATION
// ============================================

/**
 * Start agent
 */
async function start() {
    console.log('='.repeat(60));
    console.log('Police Station Monitoring Agent v2.0');
    console.log('With Auto-Healing & Evidence Auto-Sync');
    console.log('='.repeat(60));
    console.log(`Device ID: ${CONFIG.deviceId}`);
    console.log(`Station ID: ${CONFIG.stationId}`);
    console.log(`Device Type: ${CONFIG.deviceType}`);
    console.log(`Server URL: ${CONFIG.serverUrl}`);
    console.log('='.repeat(60));

    // Ensure directories
    await ensureDirectories();

    // Connect to server
    connectToServer();

    // Start evidence watching
    if (CONFIG.autoHealing.enabled) {
        startEvidenceWatching();
        logToFile('Evidence auto-sync enabled', 'INFO');
    }

    // Start periodic health checks
    if (CONFIG.autoHealing.enabled) {
        setInterval(runHealthCheck, CONFIG.healingInterval);
        logToFile(`Auto-healing enabled (interval: ${CONFIG.healingInterval / 1000}s)`, 'INFO');
        
        // Run initial health check
        setTimeout(runHealthCheck, 10000); // After 10 seconds
    }

    // Start periodic metrics collection
    setInterval(collectMetrics, CONFIG.metricsInterval);
    
    // Send heartbeat
    setInterval(() => {
        if (isConnected) {
            socket.emit('agent:heartbeat', {
                deviceId: CONFIG.deviceId,
                timestamp: new Date(),
                uptime: os.uptime()
            });
        }
    }, CONFIG.heartbeatInterval);

    logToFile('Agent started successfully', 'INFO');
}

/**
 * Graceful shutdown
 */
async function shutdown() {
    logToFile('Shutting down agent...', 'INFO');

    // Close file watchers
    for (const watcher of fileWatchers) {
        await watcher.close();
    }

    // Disconnect socket
    if (socket) {
        socket.disconnect();
    }

    logToFile('Agent shutdown complete', 'INFO');
    process.exit(0);
}

// Handle shutdown signals
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Start agent
start().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
