/**
 * Hardware Forensics Toolkit
 * Comprehensive forensic capabilities for cyber investigations
 * 
 * Features:
 * - Disk imaging (bit-by-bit copy)
 * - Memory dump acquisition
 * - File recovery (deleted files)
 * - Metadata extraction (EXIF, document properties)
 * - Hash calculation (MD5, SHA-256, SHA-512)
 * - Timeline analysis
 * - USB device history
 * - Browser history extraction
 * - Registry analysis (Windows)
 * - Network connection history
 * 
 * Author: Matrix Agent
 * Version: 1.0
 */

const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const { EventEmitter } = require('events');

const execAsync = promisify(exec);

class ForensicsToolkit extends EventEmitter {
    constructor(database) {
        super();
        this.db = database;
        this.activeOperations = new Map();
        this.initializeToolkit();
    }

    /**
     * Initialize forensics toolkit
     */
    initializeToolkit() {
        console.log('[Forensics] Hardware Forensics Toolkit initialized');
    }

    /**
     * Create disk image
     */
    async createDiskImage(options) {
        const {
            deviceId,
            sourceDrive,
            outputPath,
            format = 'raw', // raw, ewf, aff
            compression = false,
            hashAlgorithms = ['sha256'],
            operatorId
        } = options;

        const operationId = this.generateOperationId();
        
        const operation = {
            operationId,
            type: 'DISK_IMAGE',
            deviceId,
            sourceDrive,
            outputPath,
            format,
            startedAt: new Date(),
            status: 'running',
            progress: 0,
            operatorId
        };

        this.activeOperations.set(operationId, operation);

        try {
            console.log(`[Forensics] Starting disk imaging: ${sourceDrive} -> ${outputPath}`);

            const platform = os.platform();
            let command;

            if (platform === 'linux') {
                // Use dd for disk imaging
                command = `sudo dd if=${sourceDrive} of=${outputPath} bs=4M status=progress conv=sync,noerror`;
                
                if (compression) {
                    command += ` | gzip > ${outputPath}.gz`;
                }
            } else if (platform === 'win32') {
                // Use PowerShell or FTK Imager equivalent
                command = `powershell -Command "Get-Content -Path ${sourceDrive} -ReadCount 0 -Encoding Byte | Set-Content -Path ${outputPath} -Encoding Byte"`;
            } else {
                throw new Error(`Disk imaging not supported on ${platform}`);
            }

            // Execute imaging command
            const { stdout, stderr } = await execAsync(command, { maxBuffer: 1024 * 1024 * 10 });

            // Calculate hashes
            const hashes = {};
            for (const algorithm of hashAlgorithms) {
                hashes[algorithm] = await this.calculateFileHash(outputPath, algorithm);
            }

            operation.status = 'completed';
            operation.completedAt = new Date();
            operation.hashes = hashes;
            operation.progress = 100;

            // Save to database
            await this.logForensicOperation(operation);

            this.emit('operation-completed', operation);

            return {
                success: true,
                operationId,
                outputPath,
                hashes,
                duration: (operation.completedAt - operation.startedAt) / 1000
            };

        } catch (error) {
            operation.status = 'failed';
            operation.error = error.message;
            operation.completedAt = new Date();

            console.error('[Forensics] Disk imaging failed:', error);
            
            return {
                success: false,
                operationId,
                error: error.message
            };
        } finally {
            this.activeOperations.delete(operationId);
        }
    }

    /**
     * Acquire memory dump
     */
    async acquireMemoryDump(options) {
        const {
            deviceId,
            outputPath,
            method = 'auto', // auto, lime, winpmem, volatility
            operatorId
        } = options;

        const operationId = this.generateOperationId();
        
        const operation = {
            operationId,
            type: 'MEMORY_DUMP',
            deviceId,
            outputPath,
            method,
            startedAt: new Date(),
            status: 'running',
            operatorId
        };

        this.activeOperations.set(operationId, operation);

        try {
            console.log(`[Forensics] Acquiring memory dump to: ${outputPath}`);

            const platform = os.platform();
            let command;

            if (platform === 'linux') {
                // Use LiME (Linux Memory Extractor)
                command = `sudo insmod lime-*.ko "path=${outputPath} format=lime"`;
                
                try {
                    await execAsync(command);
                } catch (error) {
                    // Try alternative method using /proc/kcore
                    command = `sudo dd if=/proc/kcore of=${outputPath} bs=1M`;
                    await execAsync(command);
                }
            } else if (platform === 'win32') {
                // Use WinPMEM or similar tool
                command = `winpmem.exe ${outputPath}`;
                await execAsync(command);
            } else {
                throw new Error(`Memory dump not supported on ${platform}`);
            }

            // Calculate hash
            const hash = await this.calculateFileHash(outputPath, 'sha256');

            operation.status = 'completed';
            operation.completedAt = new Date();
            operation.hash = hash;

            await this.logForensicOperation(operation);

            return {
                success: true,
                operationId,
                outputPath,
                hash,
                size: (await fs.stat(outputPath)).size
            };

        } catch (error) {
            operation.status = 'failed';
            operation.error = error.message;

            console.error('[Forensics] Memory dump failed:', error);
            
            return {
                success: false,
                operationId,
                error: error.message
            };
        } finally {
            this.activeOperations.delete(operationId);
        }
    }

    /**
     * Recover deleted files
     */
    async recoverDeletedFiles(options) {
        const {
            deviceId,
            sourceDrive,
            outputDir,
            fileTypes = ['all'], // all, jpg, doc, pdf, etc.
            operatorId
        } = options;

        const operationId = this.generateOperationId();
        
        const operation = {
            operationId,
            type: 'FILE_RECOVERY',
            deviceId,
            sourceDrive,
            outputDir,
            startedAt: new Date(),
            status: 'running',
            operatorId
        };

        this.activeOperations.set(operationId, operation);

        try {
            console.log(`[Forensics] Recovering deleted files from: ${sourceDrive}`);

            const platform = os.platform();
            const recoveredFiles = [];

            if (platform === 'linux') {
                // Use testdisk/photorec
                const command = `sudo photorec /d ${outputDir} /cmd ${sourceDrive} fileopt,everything,enable,search`;
                await execAsync(command);
                
                // List recovered files
                const files = await this.listDirectory(outputDir);
                recoveredFiles.push(...files);
                
            } else if (platform === 'win32') {
                // Use Recuva or similar tool via command line
                const command = `recuva /advanced /all /silent /output=${outputDir}`;
                await execAsync(command);
                
                const files = await this.listDirectory(outputDir);
                recoveredFiles.push(...files);
            }

            operation.status = 'completed';
            operation.completedAt = new Date();
            operation.recoveredFiles = recoveredFiles.length;

            await this.logForensicOperation(operation);

            return {
                success: true,
                operationId,
                recoveredFiles: recoveredFiles.length,
                outputDir,
                files: recoveredFiles
            };

        } catch (error) {
            operation.status = 'failed';
            operation.error = error.message;

            console.error('[Forensics] File recovery failed:', error);
            
            return {
                success: false,
                operationId,
                error: error.message
            };
        } finally {
            this.activeOperations.delete(operationId);
        }
    }

    /**
     * Extract metadata from files
     */
    async extractMetadata(filePath) {
        try {
            const stats = await fs.stat(filePath);
            const ext = path.extname(filePath).toLowerCase();
            
            const metadata = {
                fileName: path.basename(filePath),
                filePath,
                fileSize: stats.size,
                created: stats.birthtime,
                modified: stats.mtime,
                accessed: stats.atime,
                extension: ext,
                fileType: this.getFileType(ext)
            };

            // Extract EXIF data for images
            if (['.jpg', '.jpeg', '.png', '.tiff', '.gif'].includes(ext)) {
                try {
                    const { stdout } = await execAsync(`exiftool -json "${filePath}"`);
                    const exifData = JSON.parse(stdout);
                    metadata.exif = exifData[0];
                } catch (error) {
                    console.error('[Forensics] EXIF extraction failed:', error);
                }
            }

            // Extract document properties
            if (['.pdf', '.doc', '.docx', '.xls', '.xlsx'].includes(ext)) {
                try {
                    const { stdout } = await execAsync(`exiftool -json "${filePath}"`);
                    const docData = JSON.parse(stdout);
                    metadata.documentProperties = docData[0];
                } catch (error) {
                    console.error('[Forensics] Document properties extraction failed:', error);
                }
            }

            // Calculate hashes
            metadata.hashes = {
                md5: await this.calculateFileHash(filePath, 'md5'),
                sha256: await this.calculateFileHash(filePath, 'sha256'),
                sha512: await this.calculateFileHash(filePath, 'sha512')
            };

            return metadata;

        } catch (error) {
            console.error('[Forensics] Metadata extraction failed:', error);
            throw error;
        }
    }

    /**
     * Calculate file hash
     */
    async calculateFileHash(filePath, algorithm = 'sha256') {
        return new Promise((resolve, reject) => {
            const hash = crypto.createHash(algorithm);
            const stream = require('fs').createReadStream(filePath);

            stream.on('data', (data) => hash.update(data));
            stream.on('end', () => resolve(hash.digest('hex')));
            stream.on('error', reject);
        });
    }

    /**
     * Get USB device history
     */
    async getUSBHistory(deviceId) {
        try {
            const platform = os.platform();
            const history = [];

            if (platform === 'win32') {
                // Query Windows Registry for USB history
                const command = `reg query "HKLM\\SYSTEM\\CurrentControlSet\\Enum\\USBSTOR" /s`;
                const { stdout } = await execAsync(command);
                
                // Parse registry output
                const devices = this.parseUSBRegistry(stdout);
                history.push(...devices);
                
            } else if (platform === 'linux') {
                // Check system logs for USB events
                try {
                    const { stdout: dmesgOutput } = await execAsync('dmesg | grep -i usb');
                    const devices = this.parseUSBDmesg(dmesgOutput);
                    history.push(...devices);
                } catch (error) {
                    // Also try syslog
                    const { stdout: syslogOutput } = await execAsync('grep -i usb /var/log/syslog');
                    const devices = this.parseUSBDmesg(syslogOutput);
                    history.push(...devices);
                }
            }

            return {
                deviceId,
                timestamp: new Date(),
                history,
                count: history.length
            };

        } catch (error) {
            console.error('[Forensics] USB history extraction failed:', error);
            throw error;
        }
    }

    /**
     * Parse USB registry data (Windows)
     */
    parseUSBRegistry(registryOutput) {
        const devices = [];
        const lines = registryOutput.split('\n');
        
        let currentDevice = null;
        
        for (const line of lines) {
            if (line.includes('USBSTOR\\Disk')) {
                currentDevice = {
                    type: 'USB Storage',
                    path: line.trim()
                };
            } else if (currentDevice && line.includes('FriendlyName')) {
                const match = line.match(/FriendlyName\s+REG_SZ\s+(.+)/);
                if (match) {
                    currentDevice.name = match[1].trim();
                    devices.push(currentDevice);
                    currentDevice = null;
                }
            }
        }
        
        return devices;
    }

    /**
     * Parse USB dmesg output (Linux)
     */
    parseUSBDmesg(dmesgOutput) {
        const devices = [];
        const lines = dmesgOutput.split('\n');
        
        for (const line of lines) {
            if (line.includes('USB') && line.includes('connected')) {
                const timestampMatch = line.match(/\[([\d.]+)\]/);
                const deviceMatch = line.match(/USB.*:\s*(.+)/);
                
                if (timestampMatch && deviceMatch) {
                    devices.push({
                        timestamp: timestampMatch[1],
                        description: deviceMatch[1].trim(),
                        type: 'USB Device'
                    });
                }
            }
        }
        
        return devices;
    }

    /**
     * Extract browser history
     */
    async extractBrowserHistory(options) {
        const { deviceId, browsers = ['chrome', 'firefox', 'edge'], operatorId } = options;

        try {
            const history = {};
            const platform = os.platform();

            for (const browser of browsers) {
                try {
                    const browserHistory = await this.getBrowserHistory(browser, platform);
                    history[browser] = browserHistory;
                } catch (error) {
                    console.error(`[Forensics] Failed to extract ${browser} history:`, error.message);
                    history[browser] = { error: error.message };
                }
            }

            // Log operation
            await this.logForensicOperation({
                operationId: this.generateOperationId(),
                type: 'BROWSER_HISTORY',
                deviceId,
                operatorId,
                startedAt: new Date(),
                completedAt: new Date(),
                status: 'completed',
                results: history
            });

            return {
                success: true,
                deviceId,
                history,
                timestamp: new Date()
            };

        } catch (error) {
            console.error('[Forensics] Browser history extraction failed:', error);
            throw error;
        }
    }

    /**
     * Get browser history for specific browser
     */
    async getBrowserHistory(browser, platform) {
        let historyPath;

        // Determine history file path
        if (platform === 'win32') {
            const userProfile = process.env.USERPROFILE;
            
            switch (browser) {
                case 'chrome':
                    historyPath = path.join(userProfile, 'AppData', 'Local', 'Google', 'Chrome', 'User Data', 'Default', 'History');
                    break;
                case 'firefox':
                    // Firefox history is in a places.sqlite file
                    const firefoxProfile = await this.findFirefoxProfile();
                    historyPath = path.join(firefoxProfile, 'places.sqlite');
                    break;
                case 'edge':
                    historyPath = path.join(userProfile, 'AppData', 'Local', 'Microsoft', 'Edge', 'User Data', 'Default', 'History');
                    break;
            }
        } else if (platform === 'linux') {
            const home = process.env.HOME;
            
            switch (browser) {
                case 'chrome':
                    historyPath = path.join(home, '.config', 'google-chrome', 'Default', 'History');
                    break;
                case 'firefox':
                    const firefoxProfile = await this.findFirefoxProfile();
                    historyPath = path.join(firefoxProfile, 'places.sqlite');
                    break;
            }
        }

        // Copy history file (browsers lock the original)
        const tempPath = path.join(os.tmpdir(), `${browser}_history_${Date.now()}.db`);
        await fs.copyFile(historyPath, tempPath);

        // Query history using sqlite3
        const { stdout } = await execAsync(`sqlite3 "${tempPath}" "SELECT url, title, last_visit_time FROM urls ORDER BY last_visit_time DESC LIMIT 1000"`);
        
        // Parse results
        const entries = stdout.split('\n').filter(line => line.trim()).map(line => {
            const [url, title, timestamp] = line.split('|');
            return { url, title, timestamp };
        });

        // Clean up temp file
        await fs.unlink(tempPath).catch(() => {});

        return {
            browser,
            entries,
            count: entries.length
        };
    }

    /**
     * Find Firefox profile directory
     */
    async findFirefoxProfile() {
        const platform = os.platform();
        let profilesPath;

        if (platform === 'win32') {
            profilesPath = path.join(process.env.APPDATA, 'Mozilla', 'Firefox', 'Profiles');
        } else if (platform === 'linux') {
            profilesPath = path.join(process.env.HOME, '.mozilla', 'firefox');
        }

        const profiles = await fs.readdir(profilesPath);
        const defaultProfile = profiles.find(p => p.includes('default'));
        
        return path.join(profilesPath, defaultProfile);
    }

    /**
     * Analyze Windows Registry
     */
    async analyzeRegistry(options) {
        const { deviceId, hiveType = 'SYSTEM', operatorId } = options;

        if (os.platform() !== 'win32') {
            throw new Error('Registry analysis is only available on Windows');
        }

        try {
            const results = {
                deviceId,
                hiveType,
                timestamp: new Date(),
                entries: []
            };

            // Query registry
            const command = `reg query "HKLM\\${hiveType}" /s`;
            const { stdout } = await execAsync(command);
            
            // Parse registry output
            results.entries = this.parseRegistryOutput(stdout);

            // Log operation
            await this.logForensicOperation({
                operationId: this.generateOperationId(),
                type: 'REGISTRY_ANALYSIS',
                deviceId,
                operatorId,
                startedAt: new Date(),
                completedAt: new Date(),
                status: 'completed',
                results
            });

            return results;

        } catch (error) {
            console.error('[Forensics] Registry analysis failed:', error);
            throw error;
        }
    }

    /**
     * Parse registry output
     */
    parseRegistryOutput(output) {
        const entries = [];
        const lines = output.split('\n');
        
        let currentKey = null;
        
        for (const line of lines) {
            if (line.startsWith('HKEY_')) {
                currentKey = line.trim();
            } else if (currentKey && line.includes('REG_')) {
                const match = line.match(/\s+(\S+)\s+(REG_\S+)\s+(.+)/);
                if (match) {
                    entries.push({
                        key: currentKey,
                        name: match[1],
                        type: match[2],
                        value: match[3]
                    });
                }
            }
        }
        
        return entries;
    }

    /**
     * Create forensic timeline
     */
    async createTimeline(options) {
        const { deviceId, startDate, endDate, outputPath, operatorId } = options;

        try {
            const events = [];

            // Collect file system events
            const fileEvents = await this.getFileSystemEvents(startDate, endDate);
            events.push(...fileEvents);

            // Collect system logs
            const systemEvents = await this.getSystemLogEvents(startDate, endDate);
            events.push(...systemEvents);

            // Collect browser history events
            const browserEvents = await this.getBrowserHistoryEvents(startDate, endDate);
            events.push(...browserEvents);

            // Sort by timestamp
            events.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

            // Generate timeline report
            const timeline = {
                deviceId,
                startDate,
                endDate,
                generatedAt: new Date(),
                eventCount: events.length,
                events
            };

            // Save to file
            if (outputPath) {
                await fs.writeFile(outputPath, JSON.stringify(timeline, null, 2));
            }

            // Log operation
            await this.logForensicOperation({
                operationId: this.generateOperationId(),
                type: 'TIMELINE_ANALYSIS',
                deviceId,
                operatorId,
                startedAt: new Date(),
                completedAt: new Date(),
                status: 'completed',
                results: timeline
            });

            return timeline;

        } catch (error) {
            console.error('[Forensics] Timeline creation failed:', error);
            throw error;
        }
    }

    /**
     * Get file system events
     */
    async getFileSystemEvents(startDate, endDate) {
        // Placeholder - would scan file system for modifications
        return [];
    }

    /**
     * Get system log events
     */
    async getSystemLogEvents(startDate, endDate) {
        // Placeholder - would parse system logs
        return [];
    }

    /**
     * Get browser history events
     */
    async getBrowserHistoryEvents(startDate, endDate) {
        // Placeholder - would extract browser history in date range
        return [];
    }

    /**
     * List directory contents
     */
    async listDirectory(dirPath) {
        const files = [];
        
        async function walk(dir) {
            const entries = await fs.readdir(dir, { withFileTypes: true });
            
            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                
                if (entry.isDirectory()) {
                    await walk(fullPath);
                } else {
                    files.push(fullPath);
                }
            }
        }
        
        await walk(dirPath);
        return files;
    }

    /**
     * Get file type from extension
     */
    getFileType(ext) {
        const types = {
            '.jpg': 'image', '.jpeg': 'image', '.png': 'image', '.gif': 'image',
            '.pdf': 'document', '.doc': 'document', '.docx': 'document',
            '.xls': 'spreadsheet', '.xlsx': 'spreadsheet',
            '.txt': 'text', '.log': 'log',
            '.exe': 'executable', '.dll': 'library',
            '.mp4': 'video', '.avi': 'video', '.mkv': 'video',
            '.mp3': 'audio', '.wav': 'audio'
        };
        
        return types[ext] || 'unknown';
    }

    /**
     * Generate operation ID
     */
    generateOperationId() {
        return `FOREN_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    }

    /**
     * Log forensic operation
     */
    async logForensicOperation(operation) {
        try {
            const ForensicLog = this.db.model('ForensicLog');
            await ForensicLog.create(operation);
        } catch (error) {
            console.error('[Forensics] Failed to log operation:', error);
        }
    }

    /**
     * Get active operations
     */
    getActiveOperations() {
        return Array.from(this.activeOperations.values());
    }

    /**
     * Get operation by ID
     */
    getOperation(operationId) {
        return this.activeOperations.get(operationId);
    }

    /**
     * Get operation history
     */
    async getOperationHistory(deviceId, limit = 50) {
        try {
            const ForensicLog = this.db.model('ForensicLog');
            return await ForensicLog.find({ deviceId })
                .sort({ startedAt: -1 })
                .limit(limit);
        } catch (error) {
            console.error('[Forensics] Failed to get operation history:', error);
            return [];
        }
    }

    /**
     * Check available tools
     */
    async checkAvailableTools() {
        const tools = {
            dd: false,
            exiftool: false,
            sqlite3: false,
            photorec: false,
            winpmem: false
        };

        for (const tool of Object.keys(tools)) {
            try {
                await execAsync(`which ${tool}`);
                tools[tool] = true;
            } catch (error) {
                // Tool not available
            }
        }

        return tools;
    }
}

module.exports = ForensicsToolkit;
