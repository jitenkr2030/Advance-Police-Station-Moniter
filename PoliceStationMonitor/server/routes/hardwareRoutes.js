/**
 * Advanced Hardware Features API Routes
 * Remote Desktop, BIOS Monitoring, Intel AMT, Forensics Toolkit
 * 
 * Author: Matrix Agent
 * Version: 1.0
 */

const express = require('express');
const router = express.Router();

// Middleware for authentication
const authenticate = (req, res, next) => {
    // TODO: Implement JWT authentication
    // For now, assume authenticated
    req.user = {
        id: req.headers['user-id'] || 'system',
        role: req.headers['user-role'] || 'ADMIN'
    };
    next();
};

// Middleware for role-based access control
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Insufficient permissions' });
        }
        next();
    };
};

// ==================== REMOTE DESKTOP ROUTES ====================

/**
 * Request remote desktop access
 * POST /api/hardware/remote-desktop/request
 */
router.post('/remote-desktop/request', authenticate, authorize('CYBER_CELL', 'ADMIN', 'SP'), async (req, res) => {
    try {
        const { deviceId, reason, duration } = req.body;

        if (!deviceId) {
            return res.status(400).json({ error: 'Device ID is required' });
        }

        const remoteDesktopService = req.app.get('remoteDesktopService');
        
        const result = await remoteDesktopService.handleAccessRequest(null, {
            deviceId,
            requestedBy: req.user.id,
            reason: reason || 'Investigation',
            duration: duration || 3600
        });

        res.json({
            success: true,
            session: result
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * End remote desktop session
 * POST /api/hardware/remote-desktop/end/:sessionId
 */
router.post('/remote-desktop/end/:sessionId', authenticate, async (req, res) => {
    try {
        const { sessionId } = req.params;
        
        const remoteDesktopService = req.app.get('remoteDesktopService');
        await remoteDesktopService.endSession(sessionId, null);

        res.json({
            success: true,
            message: 'Session ended'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get active remote desktop sessions
 * GET /api/hardware/remote-desktop/sessions
 */
router.get('/remote-desktop/sessions', authenticate, authorize('CYBER_CELL', 'ADMIN'), async (req, res) => {
    try {
        const remoteDesktopService = req.app.get('remoteDesktopService');
        const sessions = remoteDesktopService.getActiveSessions();

        res.json({
            success: true,
            sessions,
            count: sessions.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get remote desktop session history
 * GET /api/hardware/remote-desktop/history/:deviceId
 */
router.get('/remote-desktop/history/:deviceId', authenticate, async (req, res) => {
    try {
        const { deviceId } = req.params;
        const limit = parseInt(req.query.limit) || 50;
        
        const remoteDesktopService = req.app.get('remoteDesktopService');
        const history = await remoteDesktopService.getSessionHistory(deviceId, limit);

        res.json({
            success: true,
            history,
            count: history.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Start/stop session recording
 * POST /api/hardware/remote-desktop/recording/:sessionId/:action
 */
router.post('/remote-desktop/recording/:sessionId/:action', authenticate, authorize('CYBER_CELL', 'ADMIN'), async (req, res) => {
    try {
        const { sessionId, action } = req.params;
        
        const remoteDesktopService = req.app.get('remoteDesktopService');
        
        let result;
        if (action === 'start') {
            result = await remoteDesktopService.startRecording(sessionId);
        } else if (action === 'stop') {
            result = await remoteDesktopService.stopRecording(sessionId);
        } else {
            return res.status(400).json({ error: 'Invalid action. Use start or stop' });
        }

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Change session quality
 * POST /api/hardware/remote-desktop/quality/:sessionId
 */
router.post('/remote-desktop/quality/:sessionId', authenticate, async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { quality } = req.body;
        
        if (!['low', 'medium', 'high', 'ultra'].includes(quality)) {
            return res.status(400).json({ error: 'Invalid quality setting' });
        }
        
        const remoteDesktopService = req.app.get('remoteDesktopService');
        const result = await remoteDesktopService.changeQuality(sessionId, quality);

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get remote desktop statistics
 * GET /api/hardware/remote-desktop/stats
 */
router.get('/remote-desktop/stats', authenticate, authorize('ADMIN'), async (req, res) => {
    try {
        const remoteDesktopService = req.app.get('remoteDesktopService');
        const stats = remoteDesktopService.getStatistics();

        res.json({
            success: true,
            stats
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== BIOS MONITORING ROUTES ====================

/**
 * Get BIOS information for a device
 * GET /api/hardware/bios/info/:deviceId
 */
router.get('/bios/info/:deviceId', authenticate, async (req, res) => {
    try {
        const { deviceId } = req.params;
        
        const biosMonitorService = req.app.get('biosMonitorService');
        const biosInfo = await biosMonitorService.getBIOSInfo(deviceId);

        res.json({
            success: true,
            biosInfo
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get BIOS history for a device
 * GET /api/hardware/bios/history/:deviceId
 */
router.get('/bios/history/:deviceId', authenticate, async (req, res) => {
    try {
        const { deviceId } = req.params;
        const limit = parseInt(req.query.limit) || 50;
        
        const biosMonitorService = req.app.get('biosMonitorService');
        const history = await biosMonitorService.getBIOSHistory(deviceId, limit);

        res.json({
            success: true,
            history,
            count: history.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get BIOS change logs
 * GET /api/hardware/bios/changes/:deviceId
 */
router.get('/bios/changes/:deviceId', authenticate, async (req, res) => {
    try {
        const { deviceId } = req.params;
        const limit = parseInt(req.query.limit) || 50;
        
        const biosMonitorService = req.app.get('biosMonitorService');
        const changes = await biosMonitorService.getChangeHistory(deviceId, limit);

        res.json({
            success: true,
            changes,
            count: changes.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Verify BIOS integrity
 * GET /api/hardware/bios/verify/:deviceId
 */
router.get('/bios/verify/:deviceId', authenticate, async (req, res) => {
    try {
        const { deviceId } = req.params;
        
        const biosMonitorService = req.app.get('biosMonitorService');
        const result = await biosMonitorService.verifyIntegrity(deviceId);

        res.json({
            success: true,
            verification: result
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get firmware recommendations
 * GET /api/hardware/bios/recommendations/:deviceId
 */
router.get('/bios/recommendations/:deviceId', authenticate, async (req, res) => {
    try {
        const { deviceId } = req.params;
        
        const biosMonitorService = req.app.get('biosMonitorService');
        const recommendations = await biosMonitorService.getFirmwareRecommendations(deviceId);

        res.json({
            success: true,
            recommendations
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Export BIOS report
 * GET /api/hardware/bios/report/:deviceId
 */
router.get('/bios/report/:deviceId', authenticate, async (req, res) => {
    try {
        const { deviceId } = req.params;
        
        const biosMonitorService = req.app.get('biosMonitorService');
        const report = await biosMonitorService.exportBIOSReport(deviceId);

        res.json({
            success: true,
            report
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== INTEL AMT ROUTES ====================

/**
 * Discover AMT devices on network
 * POST /api/hardware/amt/discover
 */
router.post('/amt/discover', authenticate, authorize('ADMIN', 'IT_ADMIN'), async (req, res) => {
    try {
        const { ipRange } = req.body;
        
        if (!ipRange) {
            return res.status(400).json({ error: 'IP range is required' });
        }
        
        const amtService = req.app.get('amtIntegrationService');
        const devices = await amtService.discoverDevices(ipRange);

        res.json({
            success: true,
            devices,
            count: devices.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Register AMT device
 * POST /api/hardware/amt/register
 */
router.post('/amt/register', authenticate, authorize('ADMIN', 'IT_ADMIN'), async (req, res) => {
    try {
        const deviceData = req.body;
        
        const amtService = req.app.get('amtIntegrationService');
        const result = await amtService.registerDevice(deviceData);

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Power on device
 * POST /api/hardware/amt/power-on/:deviceId
 */
router.post('/amt/power-on/:deviceId', authenticate, authorize('ADMIN', 'IT_ADMIN', 'CYBER_CELL'), async (req, res) => {
    try {
        const { deviceId } = req.params;
        
        const amtService = req.app.get('amtIntegrationService');
        const result = await amtService.powerOn(deviceId);

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Power off device
 * POST /api/hardware/amt/power-off/:deviceId
 */
router.post('/amt/power-off/:deviceId', authenticate, authorize('ADMIN', 'IT_ADMIN', 'CYBER_CELL'), async (req, res) => {
    try {
        const { deviceId } = req.params;
        const { force } = req.body;
        
        const amtService = req.app.get('amtIntegrationService');
        const result = await amtService.powerOff(deviceId, force);

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Reset device
 * POST /api/hardware/amt/reset/:deviceId
 */
router.post('/amt/reset/:deviceId', authenticate, authorize('ADMIN', 'IT_ADMIN', 'CYBER_CELL'), async (req, res) => {
    try {
        const { deviceId } = req.params;
        const { resetType } = req.body; // 'soft' or 'hard'
        
        const amtService = req.app.get('amtIntegrationService');
        const result = await amtService.reset(deviceId, resetType);

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get device power state
 * GET /api/hardware/amt/power-state/:deviceId
 */
router.get('/amt/power-state/:deviceId', authenticate, async (req, res) => {
    try {
        const { deviceId } = req.params;
        
        const amtService = req.app.get('amtIntegrationService');
        const result = await amtService.getPowerState(deviceId);

        res.json({
            success: true,
            powerState: result
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get hardware inventory
 * GET /api/hardware/amt/inventory/:deviceId
 */
router.get('/amt/inventory/:deviceId', authenticate, async (req, res) => {
    try {
        const { deviceId } = req.params;
        
        const amtService = req.app.get('amtIntegrationService');
        const inventory = await amtService.getHardwareInventory(deviceId);

        res.json({
            success: true,
            inventory
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get all registered AMT devices
 * GET /api/hardware/amt/devices
 */
router.get('/amt/devices', authenticate, async (req, res) => {
    try {
        const amtService = req.app.get('amtIntegrationService');
        const devices = amtService.getDevices();

        res.json({
            success: true,
            devices,
            count: devices.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get AMT statistics
 * GET /api/hardware/amt/stats
 */
router.get('/amt/stats', authenticate, async (req, res) => {
    try {
        const amtService = req.app.get('amtIntegrationService');
        const stats = amtService.getStatistics();

        res.json({
            success: true,
            stats
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Remove AMT device
 * DELETE /api/hardware/amt/device/:deviceId
 */
router.delete('/amt/device/:deviceId', authenticate, authorize('ADMIN'), async (req, res) => {
    try {
        const { deviceId } = req.params;
        
        const amtService = req.app.get('amtIntegrationService');
        await amtService.removeDevice(deviceId);

        res.json({
            success: true,
            message: 'Device removed'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== FORENSICS TOOLKIT ROUTES ====================

/**
 * Create disk image
 * POST /api/hardware/forensics/disk-image
 */
router.post('/forensics/disk-image', authenticate, authorize('CYBER_CELL', 'ADMIN'), async (req, res) => {
    try {
        const options = {
            ...req.body,
            operatorId: req.user.id
        };
        
        const forensicsService = req.app.get('forensicsToolkit');
        const result = await forensicsService.createDiskImage(options);

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Acquire memory dump
 * POST /api/hardware/forensics/memory-dump
 */
router.post('/forensics/memory-dump', authenticate, authorize('CYBER_CELL', 'ADMIN'), async (req, res) => {
    try {
        const options = {
            ...req.body,
            operatorId: req.user.id
        };
        
        const forensicsService = req.app.get('forensicsToolkit');
        const result = await forensicsService.acquireMemoryDump(options);

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Recover deleted files
 * POST /api/hardware/forensics/file-recovery
 */
router.post('/forensics/file-recovery', authenticate, authorize('CYBER_CELL', 'ADMIN'), async (req, res) => {
    try {
        const options = {
            ...req.body,
            operatorId: req.user.id
        };
        
        const forensicsService = req.app.get('forensicsToolkit');
        const result = await forensicsService.recoverDeletedFiles(options);

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Extract file metadata
 * POST /api/hardware/forensics/metadata
 */
router.post('/forensics/metadata', authenticate, async (req, res) => {
    try {
        const { filePath } = req.body;
        
        if (!filePath) {
            return res.status(400).json({ error: 'File path is required' });
        }
        
        const forensicsService = req.app.get('forensicsToolkit');
        const metadata = await forensicsService.extractMetadata(filePath);

        res.json({
            success: true,
            metadata
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get USB device history
 * GET /api/hardware/forensics/usb-history/:deviceId
 */
router.get('/forensics/usb-history/:deviceId', authenticate, async (req, res) => {
    try {
        const { deviceId } = req.params;
        
        const forensicsService = req.app.get('forensicsToolkit');
        const history = await forensicsService.getUSBHistory(deviceId);

        res.json({
            success: true,
            history: history.history,
            count: history.count
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Extract browser history
 * POST /api/hardware/forensics/browser-history
 */
router.post('/forensics/browser-history', authenticate, authorize('CYBER_CELL', 'ADMIN'), async (req, res) => {
    try {
        const options = {
            ...req.body,
            operatorId: req.user.id
        };
        
        const forensicsService = req.app.get('forensicsToolkit');
        const result = await forensicsService.extractBrowserHistory(options);

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Analyze Windows registry
 * POST /api/hardware/forensics/registry
 */
router.post('/forensics/registry', authenticate, authorize('CYBER_CELL', 'ADMIN'), async (req, res) => {
    try {
        const options = {
            ...req.body,
            operatorId: req.user.id
        };
        
        const forensicsService = req.app.get('forensicsToolkit');
        const result = await forensicsService.analyzeRegistry(options);

        res.json({
            success: true,
            result
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Create forensic timeline
 * POST /api/hardware/forensics/timeline
 */
router.post('/forensics/timeline', authenticate, authorize('CYBER_CELL', 'ADMIN'), async (req, res) => {
    try {
        const options = {
            ...req.body,
            operatorId: req.user.id
        };
        
        const forensicsService = req.app.get('forensicsToolkit');
        const timeline = await forensicsService.createTimeline(options);

        res.json({
            success: true,
            timeline
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get active forensic operations
 * GET /api/hardware/forensics/operations
 */
router.get('/forensics/operations', authenticate, authorize('CYBER_CELL', 'ADMIN'), async (req, res) => {
    try {
        const forensicsService = req.app.get('forensicsToolkit');
        const operations = forensicsService.getActiveOperations();

        res.json({
            success: true,
            operations,
            count: operations.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get forensic operation history
 * GET /api/hardware/forensics/history/:deviceId
 */
router.get('/forensics/history/:deviceId', authenticate, async (req, res) => {
    try {
        const { deviceId } = req.params;
        const limit = parseInt(req.query.limit) || 50;
        
        const forensicsService = req.app.get('forensicsToolkit');
        const history = await forensicsService.getOperationHistory(deviceId, limit);

        res.json({
            success: true,
            history,
            count: history.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Check available forensic tools
 * GET /api/hardware/forensics/tools
 */
router.get('/forensics/tools', authenticate, async (req, res) => {
    try {
        const forensicsService = req.app.get('forensicsToolkit');
        const tools = await forensicsService.checkAvailableTools();

        res.json({
            success: true,
            tools
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
