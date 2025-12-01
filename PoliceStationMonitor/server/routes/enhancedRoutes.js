/**
 * Enhanced API Routes
 * Evidence Management, Auto-Healing, Multi-Channel Alerts
 * 
 * Author: Matrix Agent
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

const router = express.Router();

// Configure multer for evidence file uploads
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        const uploadDir = './uploads/evidence';
        await fs.mkdir(uploadDir, { recursive: true });
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${file.originalname}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit
    fileFilter: (req, file, cb) => {
        // Accept all file types for evidence
        cb(null, true);
    }
});

/**
 * Initialize routes with services
 */
function initializeRoutes(evidenceManager, autoHealingEngine, alertService) {

    // ============================================
    // EVIDENCE MANAGEMENT ROUTES
    // ============================================

    /**
     * Register new evidence (manual upload)
     * POST /api/evidence/upload
     */
    router.post('/evidence/upload', upload.single('file'), async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    error: 'No file uploaded'
                });
            }

            const {
                type,
                stationId,
                deviceId,
                caseNumber,
                firNumber,
                description,
                tags,
                userId,
                userRole
            } = req.body;

            const evidenceData = {
                type,
                stationId,
                deviceId,
                fileName: req.file.filename,
                filePath: req.file.path,
                fileSize: req.file.size,
                mimeType: req.file.mimetype,
                metadata: {
                    caseNumber,
                    firNumber,
                    description,
                    tags: tags ? tags.split(',') : [],
                    uploadedAt: new Date().toISOString()
                },
                userId: userId || req.user?.id || 'UNKNOWN',
                userRole: userRole || req.user?.role || 'OFFICER'
            };

            const result = await evidenceManager.registerEvidence(evidenceData);

            res.json({
                success: true,
                evidence: result
            });

        } catch (error) {
            console.error('Evidence upload error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    /**
     * Auto-sync evidence from agent
     * POST /api/evidence/sync
     */
    router.post('/evidence/sync', async (req, res) => {
        try {
            const { stationId, deviceId, files, type, metadata, userId } = req.body;

            const result = await evidenceManager.autoSyncEvidence({
                stationId,
                deviceId,
                files,
                type,
                metadata,
                userId
            });

            res.json({
                success: true,
                result
            });

        } catch (error) {
            console.error('Evidence sync error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    /**
     * Verify evidence integrity
     * GET /api/evidence/:id/verify
     */
    router.get('/evidence/:id/verify', async (req, res) => {
        try {
            const { id } = req.params;
            const verification = await evidenceManager.verifyEvidence(id);

            res.json({
                success: true,
                verification
            });

        } catch (error) {
            console.error('Evidence verification error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    /**
     * Get evidence by station
     * GET /api/evidence/station/:stationId
     */
    router.get('/evidence/station/:stationId', async (req, res) => {
        try {
            const { stationId } = req.params;
            const { type, startDate, endDate, limit } = req.query;

            const filters = {
                type,
                startDate,
                endDate,
                limit: parseInt(limit) || 100
            };

            const evidence = await evidenceManager.getEvidenceByStation(stationId, filters);

            res.json({
                success: true,
                count: evidence.length,
                evidence
            });

        } catch (error) {
            console.error('Get evidence error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    /**
     * Get chain of custody for evidence
     * GET /api/evidence/:id/custody
     */
    router.get('/evidence/:id/custody', async (req, res) => {
        try {
            const { id } = req.params;
            const custody = await evidenceManager.getChainOfCustody(id);

            res.json({
                success: true,
                custody
            });

        } catch (error) {
            console.error('Chain of custody error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    /**
     * Generate evidence report (court-admissible)
     * GET /api/evidence/:id/report
     */
    router.get('/evidence/:id/report', async (req, res) => {
        try {
            const { id } = req.params;
            const report = await evidenceManager.generateEvidenceReport(id);

            res.json({
                success: true,
                report
            });

        } catch (error) {
            console.error('Evidence report error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    // ============================================
    // AUTO-HEALING ROUTES
    // ============================================

    /**
     * Get healing history
     * GET /api/healing/history
     */
    router.get('/healing/history', async (req, res) => {
        try {
            const { limit } = req.query;
            const history = autoHealingEngine.getHealingHistory(parseInt(limit) || 50);

            res.json({
                success: true,
                count: history.length,
                history
            });

        } catch (error) {
            console.error('Healing history error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    /**
     * Get healing statistics
     * GET /api/healing/stats
     */
    router.get('/healing/stats', async (req, res) => {
        try {
            const stats = await autoHealingEngine.getHealingStats();

            res.json({
                success: true,
                stats
            });

        } catch (error) {
            console.error('Healing stats error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    /**
     * Trigger manual healing
     * POST /api/healing/trigger
     */
    router.post('/healing/trigger', async (req, res) => {
        try {
            await autoHealingEngine.runDiagnostics();

            res.json({
                success: true,
                message: 'Healing diagnostics triggered'
            });

        } catch (error) {
            console.error('Trigger healing error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    // ============================================
    // ALERT MANAGEMENT ROUTES
    // ============================================

    /**
     * Send alert (manual)
     * POST /api/alerts/send
     */
    router.post('/alerts/send', async (req, res) => {
        try {
            const { alertData, channels, recipients } = req.body;

            const result = await alertService.sendAlert(
                alertData,
                channels || ['email'],
                recipients || []
            );

            res.json({
                success: true,
                result
            });

        } catch (error) {
            console.error('Send alert error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    /**
     * Add alert recipient
     * POST /api/alerts/recipients
     */
    router.post('/alerts/recipients', async (req, res) => {
        try {
            const recipientData = req.body;
            const recipient = await alertService.addRecipient(recipientData);

            res.json({
                success: true,
                recipient
            });

        } catch (error) {
            console.error('Add recipient error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    /**
     * Get alert recipients
     * GET /api/alerts/recipients
     */
    router.get('/alerts/recipients', async (req, res) => {
        try {
            const { stationId, role, active } = req.query;
            
            const query = {};
            if (stationId) query.stations = stationId;
            if (role) query.role = role;
            if (active !== undefined) query.active = active === 'true';

            const AlertRecipient = req.app.get('db').model('AlertRecipient');
            const recipients = await AlertRecipient.find(query);

            res.json({
                success: true,
                count: recipients.length,
                recipients
            });

        } catch (error) {
            console.error('Get recipients error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    /**
     * Get alert statistics
     * GET /api/alerts/stats
     */
    router.get('/alerts/stats', async (req, res) => {
        try {
            const { startDate, endDate, stationId } = req.query;
            
            const filters = { startDate, endDate, stationId };
            const stats = await alertService.getAlertStats(filters);

            res.json({
                success: true,
                stats
            });

        } catch (error) {
            console.error('Alert stats error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    /**
     * Get alert logs
     * GET /api/alerts/logs
     */
    router.get('/alerts/logs', async (req, res) => {
        try {
            const { stationId, type, severity, limit, offset } = req.query;

            const query = {};
            if (stationId) query.stationId = stationId;
            if (type) query.type = type;
            if (severity) query.severity = severity;

            const AlertLog = req.app.get('db').model('AlertLog');
            const logs = await AlertLog.find(query)
                .sort({ timestamp: -1 })
                .limit(parseInt(limit) || 100)
                .skip(parseInt(offset) || 0);

            const total = await AlertLog.countDocuments(query);

            res.json({
                success: true,
                count: logs.length,
                total,
                logs
            });

        } catch (error) {
            console.error('Alert logs error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    // ============================================
    // SYSTEM STATUS ROUTES
    // ============================================

    /**
     * Get comprehensive system status
     * GET /api/system/status
     */
    router.get('/system/status', async (req, res) => {
        try {
            const Device = req.app.get('db').model('Device');
            const Evidence = req.app.get('db').model('Evidence');
            const AlertLog = req.app.get('db').model('AlertLog');
            const HealingLog = req.app.get('db').model('HealingLog');

            const [
                totalDevices,
                onlineDevices,
                totalEvidence,
                totalAlerts,
                totalHealing,
                recentEvidence,
                recentAlerts,
                recentHealing
            ] = await Promise.all([
                Device.countDocuments(),
                Device.countDocuments({ status: 'online' }),
                Evidence.countDocuments(),
                AlertLog.countDocuments(),
                HealingLog.countDocuments(),
                Evidence.find().sort({ timestamp: -1 }).limit(5),
                AlertLog.find().sort({ timestamp: -1 }).limit(5),
                HealingLog.find().sort({ timestamp: -1 }).limit(5)
            ]);

            res.json({
                success: true,
                status: {
                    devices: {
                        total: totalDevices,
                        online: onlineDevices,
                        offline: totalDevices - onlineDevices
                    },
                    evidence: {
                        total: totalEvidence,
                        recent: recentEvidence
                    },
                    alerts: {
                        total: totalAlerts,
                        recent: recentAlerts
                    },
                    healing: {
                        total: totalHealing,
                        recent: recentHealing
                    },
                    timestamp: new Date()
                }
            });

        } catch (error) {
            console.error('System status error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    /**
     * Get system health summary
     * GET /api/system/health
     */
    router.get('/system/health', async (req, res) => {
        try {
            const Device = req.app.get('db').model('Device');
            const HealingLog = req.app.get('db').model('HealingLog');

            // Get devices with issues
            const devicesWithIssues = await Device.find({
                $or: [
                    { 'metrics.cpu.usage': { $gt: 90 } },
                    { 'metrics.memory.usagePercent': { $gt: 85 } },
                    { 'metrics.disk.usagePercent': { $gt: 90 } }
                ]
            });

            // Get recent healing success rate
            const recentHealing = await HealingLog.find({
                timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
            });

            const healingSuccessRate = recentHealing.length > 0
                ? (recentHealing.filter(h => h.success).length / recentHealing.length) * 100
                : 100;

            res.json({
                success: true,
                health: {
                    overall: devicesWithIssues.length === 0 ? 'HEALTHY' : 'DEGRADED',
                    devicesWithIssues: devicesWithIssues.length,
                    healingSuccessRate: healingSuccessRate.toFixed(2),
                    issues: devicesWithIssues.map(d => ({
                        deviceId: d.deviceId,
                        stationId: d.stationId,
                        issues: []
                    }))
                }
            });

        } catch (error) {
            console.error('System health error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    });

    return router;
}

module.exports = initializeRoutes;
