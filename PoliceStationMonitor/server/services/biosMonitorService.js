/**
 * BIOS/Firmware Monitoring Service
 * Monitors BIOS, UEFI, firmware versions, and boot configuration
 * For tamper detection and security monitoring
 * 
 * Features:
 * - BIOS version detection
 * - UEFI variables reading
 * - Secure Boot status
 * - Boot order monitoring
 * - TPM status
 * - Firmware update detection
 * - Hardware component firmware versions
 * 
 * Author: Matrix Agent
 * Version: 1.0
 */

const { exec } = require('child_process');
const { promisify } = require('util');
const os = require('os');
const crypto = require('crypto');

const execAsync = promisify(exec);

class BIOSMonitorService {
    constructor(database) {
        this.db = database;
        this.biosSnapshots = new Map();
        this.changeDetectionInterval = null;
        this.initializeService();
    }

    /**
     * Initialize BIOS monitoring service
     */
    initializeService() {
        console.log('[BIOSMonitor] Service initialized');
        
        // Start periodic BIOS change detection (every 12 hours)
        this.startChangeDetection(43200000); // 12 hours in milliseconds
    }

    /**
     * Start periodic BIOS change detection
     */
    startChangeDetection(intervalMs) {
        if (this.changeDetectionInterval) {
            clearInterval(this.changeDetectionInterval);
        }

        this.changeDetectionInterval = setInterval(async () => {
            await this.detectChanges();
        }, intervalMs);
    }

    /**
     * Get comprehensive BIOS information
     */
    async getBIOSInfo(deviceId) {
        const platform = os.platform();
        
        try {
            let biosInfo = {};

            if (platform === 'win32') {
                biosInfo = await this.getBIOSInfoWindows();
            } else if (platform === 'linux') {
                biosInfo = await this.getBIOSInfoLinux();
            } else if (platform === 'darwin') {
                biosInfo = await this.getBIOSInfoMacOS();
            } else {
                throw new Error(`Unsupported platform: ${platform}`);
            }

            // Add device ID and timestamp
            biosInfo.deviceId = deviceId;
            biosInfo.timestamp = new Date();
            biosInfo.platform = platform;

            // Calculate fingerprint
            biosInfo.fingerprint = this.calculateFingerprint(biosInfo);

            // Store snapshot
            this.biosSnapshots.set(deviceId, biosInfo);

            // Save to database
            await this.saveBIOSSnapshot(biosInfo);

            return biosInfo;
        } catch (error) {
            console.error('[BIOSMonitor] Failed to get BIOS info:', error);
            throw error;
        }
    }

    /**
     * Get BIOS information on Windows
     */
    async getBIOSInfoWindows() {
        const biosInfo = {};

        // Get BIOS information
        try {
            const { stdout: biosData } = await execAsync('wmic bios get Manufacturer,Name,SerialNumber,Version,ReleaseDate /format:list');
            const biosLines = biosData.split('\n').filter(line => line.trim());
            
            for (const line of biosLines) {
                const [key, value] = line.split('=');
                if (key && value) {
                    biosInfo[key.trim()] = value.trim();
                }
            }
        } catch (error) {
            console.error('[BIOSMonitor] BIOS query failed:', error);
        }

        // Get motherboard information
        try {
            const { stdout: boardData } = await execAsync('wmic baseboard get Manufacturer,Product,Version,SerialNumber /format:list');
            const boardLines = boardData.split('\n').filter(line => line.trim());
            
            biosInfo.motherboard = {};
            for (const line of boardLines) {
                const [key, value] = line.split('=');
                if (key && value) {
                    biosInfo.motherboard[key.trim()] = value.trim();
                }
            }
        } catch (error) {
            console.error('[BIOSMonitor] Motherboard query failed:', error);
        }

        // Get Secure Boot status
        try {
            const { stdout: secureBootData } = await execAsync('powershell -Command "Confirm-SecureBootUEFI"');
            biosInfo.secureBoot = secureBootData.trim() === 'True';
        } catch (error) {
            biosInfo.secureBoot = false;
        }

        // Get TPM information
        try {
            const { stdout: tpmData } = await execAsync('wmic /namespace:\\\\root\\CIMV2\\Security\\MicrosoftTpm path Win32_Tpm get IsActivated_InitialValue,IsEnabled_InitialValue,ManufacturerVersion,SpecVersion /format:list');
            const tpmLines = tpmData.split('\n').filter(line => line.trim());
            
            biosInfo.tpm = {};
            for (const line of tpmLines) {
                const [key, value] = line.split('=');
                if (key && value) {
                    biosInfo.tpm[key.trim()] = value.trim();
                }
            }
        } catch (error) {
            biosInfo.tpm = { available: false };
        }

        // Get boot order
        try {
            const { stdout: bootData } = await execAsync('bcdedit /enum {bootmgr}');
            biosInfo.bootConfig = this.parseBootConfig(bootData);
        } catch (error) {
            console.error('[BIOSMonitor] Boot config query failed:', error);
        }

        // Get firmware type
        try {
            const { stdout: firmwareData } = await execAsync('wmic path Win32_ComputerSystem get BootupState /format:list');
            biosInfo.firmwareType = firmwareData.includes('UEFI') ? 'UEFI' : 'BIOS';
        } catch (error) {
            biosInfo.firmwareType = 'Unknown';
        }

        return biosInfo;
    }

    /**
     * Get BIOS information on Linux
     */
    async getBIOSInfoLinux() {
        const biosInfo = {};

        // Get BIOS information using dmidecode
        try {
            const { stdout: biosData } = await execAsync('sudo dmidecode -t bios');
            biosInfo.bios = this.parseDMIDecodeOutput(biosData);
        } catch (error) {
            console.error('[BIOSMonitor] dmidecode bios query failed:', error);
        }

        // Get motherboard information
        try {
            const { stdout: boardData } = await execAsync('sudo dmidecode -t baseboard');
            biosInfo.motherboard = this.parseDMIDecodeOutput(boardData);
        } catch (error) {
            console.error('[BIOSMonitor] dmidecode baseboard query failed:', error);
        }

        // Get system information
        try {
            const { stdout: sysData } = await execAsync('sudo dmidecode -t system');
            biosInfo.system = this.parseDMIDecodeOutput(sysData);
        } catch (error) {
            console.error('[BIOSMonitor] dmidecode system query failed:', error);
        }

        // Check for Secure Boot
        try {
            const { stdout: secureBootData } = await execAsync('mokutil --sb-state');
            biosInfo.secureBoot = secureBootData.includes('SecureBoot enabled');
        } catch (error) {
            biosInfo.secureBoot = false;
        }

        // Get TPM information
        try {
            const { stdout: tpmData } = await execAsync('cat /sys/class/tpm/tpm0/device/caps');
            biosInfo.tpm = { available: true, details: tpmData.trim() };
        } catch (error) {
            biosInfo.tpm = { available: false };
        }

        // Get firmware type
        try {
            const { stdout: firmwareData } = await execAsync('[ -d /sys/firmware/efi ] && echo "UEFI" || echo "BIOS"');
            biosInfo.firmwareType = firmwareData.trim();
        } catch (error) {
            biosInfo.firmwareType = 'Unknown';
        }

        // Get boot order
        try {
            const { stdout: bootData } = await execAsync('efibootmgr');
            biosInfo.bootOrder = this.parseEfiBootMgr(bootData);
        } catch (error) {
            console.error('[BIOSMonitor] efibootmgr query failed:', error);
        }

        // Get UEFI variables
        try {
            const { stdout: uefiVars } = await execAsync('sudo efivar -l');
            biosInfo.uefiVariables = uefiVars.split('\n').length - 1;
        } catch (error) {
            biosInfo.uefiVariables = 0;
        }

        return biosInfo;
    }

    /**
     * Get BIOS information on macOS
     */
    async getBIOSInfoMacOS() {
        const biosInfo = {};

        // Get system information
        try {
            const { stdout: sysData } = await execAsync('system_profiler SPHardwareDataType');
            biosInfo.hardware = this.parseSystemProfiler(sysData);
        } catch (error) {
            console.error('[BIOSMonitor] system_profiler query failed:', error);
        }

        // Get boot ROM version
        try {
            const { stdout: bootRomData } = await execAsync('system_profiler SPHardwareDataType | grep "Boot ROM Version"');
            const match = bootRomData.match(/Boot ROM Version:\s*(.+)/);
            if (match) {
                biosInfo.bootROMVersion = match[1].trim();
            }
        } catch (error) {
            console.error('[BIOSMonitor] Boot ROM query failed:', error);
        }

        // Get SMC version
        try {
            const { stdout: smcData } = await execAsync('system_profiler SPHardwareDataType | grep "SMC Version"');
            const match = smcData.match(/SMC Version.*:\s*(.+)/);
            if (match) {
                biosInfo.smcVersion = match[1].trim();
            }
        } catch (error) {
            console.error('[BIOSMonitor] SMC version query failed:', error);
        }

        // macOS always uses EFI
        biosInfo.firmwareType = 'EFI';

        // Get T2 chip status (for newer Macs)
        try {
            const { stdout: t2Data } = await execAsync('system_profiler SPiBridgeDataType');
            biosInfo.t2Chip = t2Data.length > 100; // Has substantial data if T2 exists
        } catch (error) {
            biosInfo.t2Chip = false;
        }

        return biosInfo;
    }

    /**
     * Parse dmidecode output
     */
    parseDMIDecodeOutput(output) {
        const result = {};
        const lines = output.split('\n');
        
        for (const line of lines) {
            if (line.includes(':')) {
                const [key, value] = line.split(':');
                if (key && value) {
                    const cleanKey = key.trim().replace(/\s+/g, '_').toLowerCase();
                    result[cleanKey] = value.trim();
                }
            }
        }
        
        return result;
    }

    /**
     * Parse efibootmgr output
     */
    parseEfiBootMgr(output) {
        const bootOrder = {};
        const lines = output.split('\n');
        
        for (const line of lines) {
            if (line.startsWith('BootOrder:')) {
                bootOrder.order = line.replace('BootOrder:', '').trim().split(',');
            } else if (line.match(/^Boot\d{4}/)) {
                const match = line.match(/^Boot(\d{4})\*?\s+(.+)/);
                if (match) {
                    if (!bootOrder.entries) bootOrder.entries = {};
                    bootOrder.entries[match[1]] = match[2];
                }
            }
        }
        
        return bootOrder;
    }

    /**
     * Parse system_profiler output (macOS)
     */
    parseSystemProfiler(output) {
        const result = {};
        const lines = output.split('\n');
        
        for (const line of lines) {
            if (line.includes(':')) {
                const [key, value] = line.split(':');
                if (key && value) {
                    const cleanKey = key.trim().replace(/\s+/g, '_').toLowerCase();
                    result[cleanKey] = value.trim();
                }
            }
        }
        
        return result;
    }

    /**
     * Parse boot config (Windows)
     */
    parseBootConfig(output) {
        const config = {};
        const lines = output.split('\n');
        
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.includes(':')) {
                const parts = trimmed.split(/\s+/, 2);
                if (parts.length === 2) {
                    const key = parts[0].replace(':', '');
                    const value = parts[1];
                    config[key] = value;
                }
            }
        }
        
        return config;
    }

    /**
     * Calculate BIOS fingerprint for change detection
     */
    calculateFingerprint(biosInfo) {
        // Create a deterministic string from critical BIOS fields
        const criticalFields = {
            biosVersion: biosInfo.Version || biosInfo.bios?.version || '',
            biosDate: biosInfo.ReleaseDate || biosInfo.bios?.release_date || '',
            manufacturer: biosInfo.Manufacturer || biosInfo.bios?.vendor || '',
            motherboard: biosInfo.motherboard?.Product || biosInfo.motherboard?.product_name || '',
            secureBoot: biosInfo.secureBoot ? 'enabled' : 'disabled',
            firmwareType: biosInfo.firmwareType || '',
            bootROM: biosInfo.bootROMVersion || ''
        };

        const fingerprintString = JSON.stringify(criticalFields);
        return crypto.createHash('sha256').update(fingerprintString).digest('hex');
    }

    /**
     * Detect BIOS changes
     */
    async detectChanges() {
        console.log('[BIOSMonitor] Running BIOS change detection...');
        
        for (const [deviceId, previousSnapshot] of this.biosSnapshots.entries()) {
            try {
                const currentBIOS = await this.getBIOSInfo(deviceId);
                
                if (currentBIOS.fingerprint !== previousSnapshot.fingerprint) {
                    console.log(`[BIOSMonitor] BIOS change detected on device ${deviceId}`);
                    
                    // Log the change
                    await this.logBIOSChange(deviceId, previousSnapshot, currentBIOS);
                    
                    // Emit alert
                    this.emit('bios-changed', {
                        deviceId,
                        previousFingerprint: previousSnapshot.fingerprint,
                        currentFingerprint: currentBIOS.fingerprint,
                        timestamp: new Date()
                    });
                }
            } catch (error) {
                console.error(`[BIOSMonitor] Change detection failed for ${deviceId}:`, error);
            }
        }
    }

    /**
     * Log BIOS change to database
     */
    async logBIOSChange(deviceId, previousBIOS, currentBIOS) {
        try {
            const BIOSChangeLog = this.db.model('BIOSChangeLog');
            
            // Find differences
            const changes = this.findDifferences(previousBIOS, currentBIOS);
            
            await BIOSChangeLog.create({
                deviceId,
                previousFingerprint: previousBIOS.fingerprint,
                currentFingerprint: currentBIOS.fingerprint,
                changes,
                detectedAt: new Date(),
                severity: this.calculateSeverity(changes),
                previousSnapshot: previousBIOS,
                currentSnapshot: currentBIOS
            });
            
            console.log(`[BIOSMonitor] BIOS change logged for device ${deviceId}`);
        } catch (error) {
            console.error('[BIOSMonitor] Failed to log BIOS change:', error);
        }
    }

    /**
     * Find differences between two BIOS snapshots
     */
    findDifferences(previous, current) {
        const differences = [];
        
        const compareFields = [
            'Version', 'ReleaseDate', 'Manufacturer', 'secureBoot',
            'firmwareType', 'bootROMVersion', 'smcVersion'
        ];
        
        for (const field of compareFields) {
            const prevValue = this.getNestedValue(previous, field);
            const currValue = this.getNestedValue(current, field);
            
            if (prevValue !== currValue) {
                differences.push({
                    field,
                    previousValue: prevValue,
                    currentValue: currValue
                });
            }
        }
        
        return differences;
    }

    /**
     * Get nested value from object
     */
    getNestedValue(obj, path) {
        const keys = path.split('.');
        let value = obj;
        
        for (const key of keys) {
            if (value && typeof value === 'object') {
                value = value[key];
            } else {
                return undefined;
            }
        }
        
        return value;
    }

    /**
     * Calculate change severity
     */
    calculateSeverity(changes) {
        const criticalFields = ['Version', 'secureBoot', 'firmwareType'];
        const hasCriticalChange = changes.some(change => 
            criticalFields.includes(change.field)
        );
        
        if (hasCriticalChange) {
            return 'CRITICAL';
        } else if (changes.length > 0) {
            return 'MEDIUM';
        } else {
            return 'LOW';
        }
    }

    /**
     * Save BIOS snapshot to database
     */
    async saveBIOSSnapshot(biosInfo) {
        try {
            const BIOSSnapshot = this.db.model('BIOSSnapshot');
            
            await BIOSSnapshot.create({
                deviceId: biosInfo.deviceId,
                fingerprint: biosInfo.fingerprint,
                timestamp: biosInfo.timestamp,
                platform: biosInfo.platform,
                biosData: biosInfo,
                version: biosInfo.Version || biosInfo.bios?.version,
                manufacturer: biosInfo.Manufacturer || biosInfo.bios?.vendor,
                secureBoot: biosInfo.secureBoot,
                firmwareType: biosInfo.firmwareType
            });
        } catch (error) {
            console.error('[BIOSMonitor] Failed to save BIOS snapshot:', error);
        }
    }

    /**
     * Get BIOS history for a device
     */
    async getBIOSHistory(deviceId, limit = 50) {
        try {
            const BIOSSnapshot = this.db.model('BIOSSnapshot');
            return await BIOSSnapshot.find({ deviceId })
                .sort({ timestamp: -1 })
                .limit(limit);
        } catch (error) {
            console.error('[BIOSMonitor] Failed to get BIOS history:', error);
            return [];
        }
    }

    /**
     * Get BIOS change logs for a device
     */
    async getChangeHistory(deviceId, limit = 50) {
        try {
            const BIOSChangeLog = this.db.model('BIOSChangeLog');
            return await BIOSChangeLog.find({ deviceId })
                .sort({ detectedAt: -1 })
                .limit(limit);
        } catch (error) {
            console.error('[BIOSMonitor] Failed to get change history:', error);
            return [];
        }
    }

    /**
     * Verify BIOS integrity
     */
    async verifyIntegrity(deviceId) {
        const currentBIOS = await this.getBIOSInfo(deviceId);
        const history = await this.getBIOSHistory(deviceId, 1);
        
        if (history.length === 0) {
            return {
                status: 'unknown',
                message: 'No previous BIOS snapshot available'
            };
        }
        
        const previousBIOS = history[0];
        
        if (currentBIOS.fingerprint === previousBIOS.fingerprint) {
            return {
                status: 'verified',
                message: 'BIOS integrity verified - no changes detected',
                fingerprint: currentBIOS.fingerprint
            };
        } else {
            return {
                status: 'modified',
                message: 'BIOS has been modified',
                previousFingerprint: previousBIOS.fingerprint,
                currentFingerprint: currentBIOS.fingerprint,
                changes: this.findDifferences(previousBIOS.biosData, currentBIOS)
            };
        }
    }

    /**
     * Get firmware update recommendations
     */
    async getFirmwareRecommendations(deviceId) {
        const biosInfo = await this.getBIOSInfo(deviceId);
        const recommendations = [];
        
        // Check Secure Boot
        if (biosInfo.secureBoot === false) {
            recommendations.push({
                type: 'SECURITY',
                priority: 'HIGH',
                message: 'Secure Boot is disabled. Enable it for better security.',
                action: 'Enable Secure Boot in BIOS settings'
            });
        }
        
        // Check TPM
        if (!biosInfo.tpm || !biosInfo.tpm.available) {
            recommendations.push({
                type: 'SECURITY',
                priority: 'MEDIUM',
                message: 'TPM is not available or not enabled.',
                action: 'Enable TPM in BIOS settings if available'
            });
        }
        
        // Check firmware type
        if (biosInfo.firmwareType === 'BIOS') {
            recommendations.push({
                type: 'UPGRADE',
                priority: 'MEDIUM',
                message: 'Legacy BIOS detected. Consider upgrading to UEFI.',
                action: 'Check with manufacturer for UEFI firmware update'
            });
        }
        
        return recommendations;
    }

    /**
     * Export BIOS report
     */
    async exportBIOSReport(deviceId) {
        const biosInfo = await this.getBIOSInfo(deviceId);
        const history = await this.getBIOSHistory(deviceId, 10);
        const changes = await this.getChangeHistory(deviceId, 10);
        const recommendations = await this.getFirmwareRecommendations(deviceId);
        const integrity = await this.verifyIntegrity(deviceId);
        
        return {
            deviceId,
            generatedAt: new Date(),
            currentBIOS: biosInfo,
            history: history.length,
            changes: changes.length,
            integrity,
            recommendations,
            fullHistory: history,
            changeLog: changes
        };
    }
}

module.exports = BIOSMonitorService;
