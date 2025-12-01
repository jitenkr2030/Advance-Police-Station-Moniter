/**
 * Auto-Healing System
 * Self-diagnosis, auto-repair, and predictive maintenance
 * Implements autonomous healing for police station devices
 */

const { exec } = require('child_process');
const { promisify } = require('util');
const os = require('os');
const fs = require('fs').promises;
const { EventEmitter } = require('events');

const execAsync = promisify(exec);

class AutoHealingEngine extends EventEmitter {
    constructor(database, alertService) {
        super();
        this.db = database;
        this.alertService = alertService;
        this.healingRules = this.initializeHealingRules();
        this.healingHistory = [];
        this.diagnosticInterval = null;
        this.isHealing = false;
    }

    /**
     * Initialize healing rules
     */
    initializeHealingRules() {
        return {
            // High CPU usage
            HIGH_CPU: {
                threshold: 90,
                diagnose: async () => await this.diagnoseCPU(),
                heal: async (context) => await this.healHighCPU(context),
                severity: 'HIGH'
            },
            
            // Low disk space
            LOW_DISK: {
                threshold: 90, // 90% full
                diagnose: async () => await this.diagnoseDisk(),
                heal: async (context) => await this.healLowDisk(context),
                severity: 'HIGH'
            },
            
            // High memory usage
            HIGH_MEMORY: {
                threshold: 85,
                diagnose: async () => await this.diagnoseMemory(),
                heal: async (context) => await this.healHighMemory(context),
                severity: 'MEDIUM'
            },
            
            // Service down
            SERVICE_DOWN: {
                diagnose: async () => await this.diagnoseServices(),
                heal: async (context) => await this.healService(context),
                severity: 'CRITICAL'
            },
            
            // Network issues
            NETWORK_ISSUE: {
                diagnose: async () => await this.diagnoseNetwork(),
                heal: async (context) => await this.healNetwork(context),
                severity: 'HIGH'
            },
            
            // Database corruption
            DB_CORRUPTION: {
                diagnose: async () => await this.diagnoseDatabase(),
                heal: async (context) => await this.healDatabase(context),
                severity: 'CRITICAL'
            },
            
            // Log files too large
            LARGE_LOGS: {
                threshold: 1024 * 1024 * 100, // 100MB
                diagnose: async () => await this.diagnoseLogs(),
                heal: async (context) => await this.healLogs(context),
                severity: 'LOW'
            },
            
            // Zombie processes
            ZOMBIE_PROCESSES: {
                diagnose: async () => await this.diagnoseZombies(),
                heal: async (context) => await this.healZombies(context),
                severity: 'MEDIUM'
            }
        };
    }

    /**
     * Start auto-healing monitoring
     */
    start(intervalMinutes = 5) {
        console.log(`[AutoHealing] Starting auto-healing engine (interval: ${intervalMinutes} min)`);
        
        this.diagnosticInterval = setInterval(async () => {
            await this.runDiagnostics();
        }, intervalMinutes * 60 * 1000);

        // Run initial diagnostics
        this.runDiagnostics();
    }

    /**
     * Stop auto-healing monitoring
     */
    stop() {
        if (this.diagnosticInterval) {
            clearInterval(this.diagnosticInterval);
            this.diagnosticInterval = null;
            console.log('[AutoHealing] Auto-healing engine stopped');
        }
    }

    /**
     * Run comprehensive diagnostics
     */
    async runDiagnostics() {
        if (this.isHealing) {
            console.log('[AutoHealing] Healing in progress, skipping diagnostics');
            return;
        }

        console.log('[AutoHealing] Running system diagnostics...');

        try {
            const issues = [];

            // Run all diagnostic rules
            for (const [issueType, rule] of Object.entries(this.healingRules)) {
                try {
                    const diagnosis = await rule.diagnose();
                    
                    if (diagnosis.hasIssue) {
                        issues.push({
                            type: issueType,
                            severity: rule.severity,
                            details: diagnosis,
                            timestamp: new Date()
                        });
                    }
                } catch (error) {
                    console.error(`[AutoHealing] Error diagnosing ${issueType}:`, error);
                }
            }

            if (issues.length > 0) {
                console.log(`[AutoHealing] Found ${issues.length} issues`);
                await this.processIssues(issues);
            } else {
                console.log('[AutoHealing] All systems healthy');
            }

            this.emit('diagnosticsComplete', { issues });

        } catch (error) {
            console.error('[AutoHealing] Diagnostics error:', error);
        }
    }

    /**
     * Process and heal issues
     */
    async processIssues(issues) {
        // Sort by severity
        const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
        issues.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

        for (const issue of issues) {
            await this.healIssue(issue);
        }
    }

    /**
     * Heal a specific issue
     */
    async healIssue(issue) {
        this.isHealing = true;

        try {
            console.log(`[AutoHealing] Attempting to heal: ${issue.type} (${issue.severity})`);

            const rule = this.healingRules[issue.type];
            const healResult = await rule.heal(issue.details);

            const healingRecord = {
                issueType: issue.type,
                severity: issue.severity,
                timestamp: new Date(),
                success: healResult.success,
                actions: healResult.actions,
                details: issue.details,
                result: healResult
            };

            this.healingHistory.push(healingRecord);

            // Save to database
            await this.saveHealingRecord(healingRecord);

            // Send alert
            await this.alertService.sendAlert({
                type: 'AUTO_HEALING',
                severity: issue.severity,
                message: `Auto-healing ${healResult.success ? 'succeeded' : 'failed'}: ${issue.type}`,
                metadata: healingRecord
            });

            if (healResult.success) {
                console.log(`[AutoHealing] ✓ Healed: ${issue.type}`);
            } else {
                console.log(`[AutoHealing] ✗ Failed to heal: ${issue.type}`);
            }

            this.emit('healingComplete', healingRecord);

        } catch (error) {
            console.error(`[AutoHealing] Error healing ${issue.type}:`, error);
        } finally {
            this.isHealing = false;
        }
    }

    /**
     * Diagnose CPU usage
     */
    async diagnoseCPU() {
        const cpus = os.cpus();
        let totalIdle = 0;
        let totalTick = 0;

        cpus.forEach(cpu => {
            for (const type in cpu.times) {
                totalTick += cpu.times[type];
            }
            totalIdle += cpu.times.idle;
        });

        const idle = totalIdle / cpus.length;
        const total = totalTick / cpus.length;
        const usage = 100 - ~~(100 * idle / total);

        return {
            hasIssue: usage > this.healingRules.HIGH_CPU.threshold,
            usage,
            threshold: this.healingRules.HIGH_CPU.threshold,
            cpuCount: cpus.length
        };
    }

    /**
     * Heal high CPU usage
     */
    async healHighCPU(context) {
        const actions = [];

        try {
            // Find high CPU processes
            const { stdout } = await execAsync('ps aux --sort=-%cpu | head -10');
            actions.push(`Identified high CPU processes: ${stdout.substring(0, 200)}`);

            // Kill non-essential high CPU processes (if needed)
            // For now, just log and alert
            
            return {
                success: true,
                actions,
                message: 'High CPU usage detected and logged'
            };

        } catch (error) {
            return {
                success: false,
                actions,
                error: error.message
            };
        }
    }

    /**
     * Diagnose disk space
     */
    async diagnoseDisk() {
        try {
            const { stdout } = await execAsync('df -h / | tail -1');
            const parts = stdout.split(/\s+/);
            const usagePercent = parseInt(parts[4]);

            return {
                hasIssue: usagePercent > this.healingRules.LOW_DISK.threshold,
                usage: usagePercent,
                threshold: this.healingRules.LOW_DISK.threshold,
                available: parts[3]
            };

        } catch (error) {
            return { hasIssue: false, error: error.message };
        }
    }

    /**
     * Heal low disk space
     */
    async healLowDisk(context) {
        const actions = [];

        try {
            // Clean temporary files
            await execAsync('rm -rf /tmp/* 2>/dev/null || true');
            actions.push('Cleaned /tmp directory');

            // Clean old log files
            await execAsync('find /var/log -type f -name "*.log" -mtime +30 -delete 2>/dev/null || true');
            actions.push('Cleaned old log files');

            // Clean package manager cache
            await execAsync('apt-get clean 2>/dev/null || yum clean all 2>/dev/null || true');
            actions.push('Cleaned package manager cache');

            return {
                success: true,
                actions,
                message: 'Disk space cleanup completed'
            };

        } catch (error) {
            return {
                success: false,
                actions,
                error: error.message
            };
        }
    }

    /**
     * Diagnose memory usage
     */
    async diagnoseMemory() {
        const totalMem = os.totalmem();
        const freeMem = os.freemem();
        const usagePercent = ((totalMem - freeMem) / totalMem) * 100;

        return {
            hasIssue: usagePercent > this.healingRules.HIGH_MEMORY.threshold,
            usage: usagePercent,
            threshold: this.healingRules.HIGH_MEMORY.threshold,
            total: totalMem,
            free: freeMem
        };
    }

    /**
     * Heal high memory usage
     */
    async healHighMemory(context) {
        const actions = [];

        try {
            // Clear cache
            await execAsync('sync; echo 3 > /proc/sys/vm/drop_caches 2>/dev/null || true');
            actions.push('Cleared system cache');

            return {
                success: true,
                actions,
                message: 'Memory optimized'
            };

        } catch (error) {
            return {
                success: false,
                actions,
                error: error.message
            };
        }
    }

    /**
     * Diagnose services
     */
    async diagnoseServices() {
        const services = ['mongodb', 'redis', 'nginx'];
        const downServices = [];

        for (const service of services) {
            try {
                await execAsync(`systemctl is-active ${service}`);
            } catch (error) {
                downServices.push(service);
            }
        }

        return {
            hasIssue: downServices.length > 0,
            downServices
        };
    }

    /**
     * Heal service
     */
    async healService(context) {
        const actions = [];

        try {
            for (const service of context.downServices) {
                try {
                    await execAsync(`systemctl restart ${service}`);
                    actions.push(`Restarted ${service}`);
                } catch (error) {
                    actions.push(`Failed to restart ${service}: ${error.message}`);
                }
            }

            return {
                success: true,
                actions,
                message: 'Services restarted'
            };

        } catch (error) {
            return {
                success: false,
                actions,
                error: error.message
            };
        }
    }

    /**
     * Diagnose network
     */
    async diagnoseNetwork() {
        try {
            await execAsync('ping -c 1 8.8.8.8');
            return { hasIssue: false };
        } catch (error) {
            return {
                hasIssue: true,
                error: 'Network connectivity issue'
            };
        }
    }

    /**
     * Heal network
     */
    async healNetwork(context) {
        const actions = [];

        try {
            // Restart network service
            await execAsync('systemctl restart networking 2>/dev/null || systemctl restart NetworkManager 2>/dev/null || true');
            actions.push('Restarted network service');

            return {
                success: true,
                actions,
                message: 'Network service restarted'
            };

        } catch (error) {
            return {
                success: false,
                actions,
                error: error.message
            };
        }
    }

    /**
     * Diagnose database
     */
    async diagnoseDatabase() {
        try {
            const Device = this.db.model('Device');
            await Device.findOne();
            return { hasIssue: false };
        } catch (error) {
            return {
                hasIssue: true,
                error: error.message
            };
        }
    }

    /**
     * Heal database
     */
    async healDatabase(context) {
        const actions = [];

        try {
            // Repair MongoDB
            await execAsync('mongod --repair 2>/dev/null || true');
            actions.push('Attempted database repair');

            // Restart MongoDB
            await execAsync('systemctl restart mongodb 2>/dev/null || systemctl restart mongod 2>/dev/null || true');
            actions.push('Restarted database service');

            return {
                success: true,
                actions,
                message: 'Database repair attempted'
            };

        } catch (error) {
            return {
                success: false,
                actions,
                error: error.message
            };
        }
    }

    /**
     * Diagnose log files
     */
    async diagnoseLogs() {
        try {
            const logFiles = ['/var/log/syslog', '/var/log/messages', './logs/server.log'];
            const largeLogs = [];

            for (const logFile of logFiles) {
                try {
                    const stats = await fs.stat(logFile);
                    if (stats.size > this.healingRules.LARGE_LOGS.threshold) {
                        largeLogs.push({ file: logFile, size: stats.size });
                    }
                } catch (error) {
                    // File doesn't exist, skip
                }
            }

            return {
                hasIssue: largeLogs.length > 0,
                largeLogs
            };

        } catch (error) {
            return { hasIssue: false };
        }
    }

    /**
     * Heal large log files
     */
    async healLogs(context) {
        const actions = [];

        try {
            for (const log of context.largeLogs) {
                // Rotate log file
                await execAsync(`logrotate -f ${log.file} 2>/dev/null || true`);
                actions.push(`Rotated ${log.file}`);
            }

            return {
                success: true,
                actions,
                message: 'Log files rotated'
            };

        } catch (error) {
            return {
                success: false,
                actions,
                error: error.message
            };
        }
    }

    /**
     * Diagnose zombie processes
     */
    async diagnoseZombies() {
        try {
            const { stdout } = await execAsync('ps aux | grep "Z" | grep -v grep');
            const zombies = stdout.trim().split('\n').filter(line => line.length > 0);

            return {
                hasIssue: zombies.length > 0,
                zombieCount: zombies.length
            };

        } catch (error) {
            return { hasIssue: false };
        }
    }

    /**
     * Heal zombie processes
     */
    async healZombies(context) {
        const actions = [];

        try {
            // Kill parent processes of zombies
            await execAsync('ps -A -ostat,ppid | grep -e "[zZ]" | awk \'{ print $2 }\' | xargs kill -9 2>/dev/null || true');
            actions.push('Killed parent processes of zombies');

            return {
                success: true,
                actions,
                message: 'Zombie processes cleaned'
            };

        } catch (error) {
            return {
                success: false,
                actions,
                error: error.message
            };
        }
    }

    /**
     * Save healing record to database
     */
    async saveHealingRecord(record) {
        try {
            const HealingLog = this.db.model('HealingLog');
            const log = new HealingLog(record);
            await log.save();
        } catch (error) {
            console.error('[AutoHealing] Error saving healing record:', error);
        }
    }

    /**
     * Get healing history
     */
    getHealingHistory(limit = 50) {
        return this.healingHistory.slice(-limit);
    }

    /**
     * Get healing statistics
     */
    async getHealingStats() {
        try {
            const HealingLog = this.db.model('HealingLog');
            
            const total = await HealingLog.countDocuments();
            const successful = await HealingLog.countDocuments({ success: true });
            const failed = await HealingLog.countDocuments({ success: false });

            const issueBreakdown = await HealingLog.aggregate([
                {
                    $group: {
                        _id: '$issueType',
                        count: { $sum: 1 },
                        successRate: {
                            $avg: { $cond: ['$success', 1, 0] }
                        }
                    }
                }
            ]);

            return {
                total,
                successful,
                failed,
                successRate: total > 0 ? (successful / total) * 100 : 0,
                issueBreakdown
            };

        } catch (error) {
            console.error('[AutoHealing] Error getting stats:', error);
            return null;
        }
    }
}

module.exports = AutoHealingEngine;
