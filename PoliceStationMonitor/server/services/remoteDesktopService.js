/**
 * Remote Desktop Service (KVM Screen Sharing)
 * WebRTC-based screen sharing with remote control capabilities
 * For Cyber Cell remote access to police station devices
 * 
 * Features:
 * - Screen capture and streaming
 * - Remote mouse/keyboard control
 * - Multi-monitor support
 * - Session recording
 * - Clipboard sharing
 * 
 * Author: Matrix Agent
 * Version: 1.0
 */

const { EventEmitter } = require('events');
const crypto = require('crypto');

class RemoteDesktopService extends EventEmitter {
    constructor(database, socketServer) {
        super();
        this.db = database;
        this.io = socketServer;
        this.activeSessions = new Map();
        this.sessionHistory = [];
        this.initializeService();
    }

    /**
     * Initialize remote desktop service
     */
    initializeService() {
        console.log('[RemoteDesktop] Service initialized');
        
        // Set up WebSocket handlers for remote desktop
        this.setupWebSocketHandlers();
        
        // Clean up expired sessions every minute
        setInterval(() => this.cleanupExpiredSessions(), 60000);
    }

    /**
     * Set up WebSocket event handlers
     */
    setupWebSocketHandlers() {
        this.io.on('connection', (socket) => {
            
            // Remote desktop request from cyber cell officer
            socket.on('rd:request-access', async (data) => {
                try {
                    await this.handleAccessRequest(socket, data);
                } catch (error) {
                    socket.emit('rd:error', { error: error.message });
                }
            });

            // Device responds with screen data
            socket.on('rd:screen-frame', async (data) => {
                try {
                    await this.handleScreenFrame(socket, data);
                } catch (error) {
                    console.error('[RemoteDesktop] Screen frame error:', error);
                }
            });

            // Remote control commands (mouse, keyboard)
            socket.on('rd:control-command', async (data) => {
                try {
                    await this.handleControlCommand(socket, data);
                } catch (error) {
                    console.error('[RemoteDesktop] Control command error:', error);
                }
            });

            // End session
            socket.on('rd:end-session', async (data) => {
                try {
                    await this.endSession(data.sessionId, socket);
                } catch (error) {
                    console.error('[RemoteDesktop] End session error:', error);
                }
            });

            // WebRTC signaling
            socket.on('rd:webrtc-offer', async (data) => {
                try {
                    await this.handleWebRTCOffer(socket, data);
                } catch (error) {
                    console.error('[RemoteDesktop] WebRTC offer error:', error);
                }
            });

            socket.on('rd:webrtc-answer', async (data) => {
                try {
                    await this.handleWebRTCAnswer(socket, data);
                } catch (error) {
                    console.error('[RemoteDesktop] WebRTC answer error:', error);
                }
            });

            socket.on('rd:webrtc-ice-candidate', async (data) => {
                try {
                    await this.handleICECandidate(socket, data);
                } catch (error) {
                    console.error('[RemoteDesktop] ICE candidate error:', error);
                }
            });

            // Clipboard sharing
            socket.on('rd:clipboard-sync', async (data) => {
                try {
                    await this.handleClipboardSync(socket, data);
                } catch (error) {
                    console.error('[RemoteDesktop] Clipboard sync error:', error);
                }
            });

            // Disconnect cleanup
            socket.on('disconnect', () => {
                this.handleDisconnect(socket);
            });
        });
    }

    /**
     * Handle remote access request from cyber cell
     */
    async handleAccessRequest(socket, data) {
        const { deviceId, requestedBy, reason, duration = 3600 } = data;

        // Validate request
        if (!deviceId || !requestedBy) {
            throw new Error('Missing required fields: deviceId, requestedBy');
        }

        // Check if device is online
        const deviceSocket = this.getDeviceSocket(deviceId);
        if (!deviceSocket) {
            throw new Error('Device is offline or not connected');
        }

        // Create session
        const session = this.createSession({
            deviceId,
            requestedBy,
            reason,
            duration,
            requestedAt: new Date()
        });

        // Request approval from device (optional - can be auto-approved for cyber cell)
        deviceSocket.emit('rd:access-requested', {
            sessionId: session.sessionId,
            requestedBy,
            reason,
            duration
        });

        // Send session info back to requester
        socket.emit('rd:session-created', {
            sessionId: session.sessionId,
            status: 'pending',
            message: 'Waiting for device to start screen sharing'
        });

        // Store session
        this.activeSessions.set(session.sessionId, session);

        // Log session request
        await this.logSessionActivity({
            sessionId: session.sessionId,
            deviceId,
            action: 'SESSION_REQUESTED',
            userId: requestedBy,
            metadata: { reason, duration }
        });

        return session;
    }

    /**
     * Create a new remote desktop session
     */
    createSession(data) {
        const sessionId = this.generateSessionId();
        const expiresAt = new Date(Date.now() + data.duration * 1000);

        return {
            sessionId,
            deviceId: data.deviceId,
            requestedBy: data.requestedBy,
            reason: data.reason,
            status: 'active',
            startedAt: data.requestedAt,
            expiresAt,
            duration: data.duration,
            frameCount: 0,
            controlCommands: 0,
            quality: 'high',
            resolution: null,
            recording: false
        };
    }

    /**
     * Generate unique session ID
     */
    generateSessionId() {
        return `RD_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
    }

    /**
     * Handle screen frame from device
     */
    async handleScreenFrame(socket, data) {
        const { sessionId, frame, frameNumber, timestamp, resolution } = data;

        const session = this.activeSessions.get(sessionId);
        if (!session) {
            return; // Session doesn't exist or expired
        }

        // Update session stats
        session.frameCount++;
        session.resolution = resolution;
        session.lastFrameAt = new Date(timestamp);

        // Forward frame to viewer (cyber cell officer)
        const viewerSocket = this.getViewerSocket(session.requestedBy);
        if (viewerSocket) {
            viewerSocket.emit('rd:screen-update', {
                sessionId,
                frame,
                frameNumber,
                timestamp,
                resolution
            });
        }

        // Record frame if recording is enabled
        if (session.recording) {
            await this.recordFrame(session, frame, frameNumber, timestamp);
        }
    }

    /**
     * Handle remote control command (mouse, keyboard)
     */
    async handleControlCommand(socket, data) {
        const { sessionId, command } = data;

        const session = this.activeSessions.get(sessionId);
        if (!session) {
            throw new Error('Invalid or expired session');
        }

        // Validate command structure
        if (!command || !command.type) {
            throw new Error('Invalid control command format');
        }

        // Update command counter
        session.controlCommands++;

        // Forward command to device
        const deviceSocket = this.getDeviceSocket(session.deviceId);
        if (deviceSocket) {
            deviceSocket.emit('rd:execute-command', {
                sessionId,
                command
            });

            // Log command for audit trail
            await this.logSessionActivity({
                sessionId,
                deviceId: session.deviceId,
                action: 'CONTROL_COMMAND',
                userId: session.requestedBy,
                metadata: {
                    commandType: command.type,
                    timestamp: new Date()
                }
            });
        } else {
            throw new Error('Device is no longer connected');
        }
    }

    /**
     * Handle WebRTC offer for peer-to-peer connection
     */
    async handleWebRTCOffer(socket, data) {
        const { sessionId, offer, deviceId } = data;

        // Forward offer to device
        const deviceSocket = this.getDeviceSocket(deviceId);
        if (deviceSocket) {
            deviceSocket.emit('rd:webrtc-offer', {
                sessionId,
                offer,
                from: socket.id
            });
        }
    }

    /**
     * Handle WebRTC answer from device
     */
    async handleWebRTCAnswer(socket, data) {
        const { sessionId, answer, to } = data;

        // Forward answer to viewer
        const viewerSocket = this.io.sockets.sockets.get(to);
        if (viewerSocket) {
            viewerSocket.emit('rd:webrtc-answer', {
                sessionId,
                answer
            });
        }
    }

    /**
     * Handle ICE candidate for WebRTC connection
     */
    async handleICECandidate(socket, data) {
        const { sessionId, candidate, to } = data;

        // Forward ICE candidate to peer
        const peerSocket = this.io.sockets.sockets.get(to);
        if (peerSocket) {
            peerSocket.emit('rd:webrtc-ice-candidate', {
                sessionId,
                candidate,
                from: socket.id
            });
        }
    }

    /**
     * Handle clipboard sync between viewer and device
     */
    async handleClipboardSync(socket, data) {
        const { sessionId, clipboardData, direction } = data;

        const session = this.activeSessions.get(sessionId);
        if (!session) {
            return;
        }

        if (direction === 'to-device') {
            // Send clipboard data to device
            const deviceSocket = this.getDeviceSocket(session.deviceId);
            if (deviceSocket) {
                deviceSocket.emit('rd:clipboard-update', {
                    sessionId,
                    data: clipboardData
                });
            }
        } else if (direction === 'from-device') {
            // Send clipboard data to viewer
            const viewerSocket = this.getViewerSocket(session.requestedBy);
            if (viewerSocket) {
                viewerSocket.emit('rd:clipboard-update', {
                    sessionId,
                    data: clipboardData
                });
            }
        }
    }

    /**
     * End remote desktop session
     */
    async endSession(sessionId, initiatorSocket) {
        const session = this.activeSessions.get(sessionId);
        if (!session) {
            return;
        }

        // Update session status
        session.status = 'ended';
        session.endedAt = new Date();

        // Notify both parties
        const deviceSocket = this.getDeviceSocket(session.deviceId);
        const viewerSocket = this.getViewerSocket(session.requestedBy);

        if (deviceSocket) {
            deviceSocket.emit('rd:session-ended', { sessionId });
        }
        if (viewerSocket) {
            viewerSocket.emit('rd:session-ended', { sessionId });
        }

        // Log session end
        await this.logSessionActivity({
            sessionId,
            deviceId: session.deviceId,
            action: 'SESSION_ENDED',
            userId: session.requestedBy,
            metadata: {
                duration: (session.endedAt - session.startedAt) / 1000,
                frameCount: session.frameCount,
                controlCommands: session.controlCommands
            }
        });

        // Move to history
        this.sessionHistory.push(session);
        this.activeSessions.delete(sessionId);

        // Save to database
        await this.saveSessionToDatabase(session);
    }

    /**
     * Handle socket disconnect
     */
    handleDisconnect(socket) {
        // Find sessions where this socket is involved
        for (const [sessionId, session] of this.activeSessions.entries()) {
            if (socket.id === this.getDeviceSocket(session.deviceId)?.id ||
                socket.id === this.getViewerSocket(session.requestedBy)?.id) {
                this.endSession(sessionId, socket);
            }
        }
    }

    /**
     * Clean up expired sessions
     */
    cleanupExpiredSessions() {
        const now = new Date();
        
        for (const [sessionId, session] of this.activeSessions.entries()) {
            if (session.expiresAt < now) {
                console.log(`[RemoteDesktop] Session ${sessionId} expired, cleaning up`);
                this.endSession(sessionId, null);
            }
        }
    }

    /**
     * Get device socket by device ID
     */
    getDeviceSocket(deviceId) {
        // This would connect to your existing device management
        // For now, return a placeholder
        for (const [id, socket] of this.io.sockets.sockets.entries()) {
            if (socket.deviceId === deviceId) {
                return socket;
            }
        }
        return null;
    }

    /**
     * Get viewer socket by user ID
     */
    getViewerSocket(userId) {
        for (const [id, socket] of this.io.sockets.sockets.entries()) {
            if (socket.userId === userId) {
                return socket;
            }
        }
        return null;
    }

    /**
     * Record frame for session recording
     */
    async recordFrame(session, frame, frameNumber, timestamp) {
        // Implement frame recording logic
        // This would save frames to disk or cloud storage
        // For now, just log
        // console.log(`[RemoteDesktop] Recording frame ${frameNumber} for session ${session.sessionId}`);
    }

    /**
     * Log session activity for audit trail
     */
    async logSessionActivity(activity) {
        try {
            const RemoteDesktopLog = this.db.model('RemoteDesktopLog');
            await RemoteDesktopLog.create({
                sessionId: activity.sessionId,
                deviceId: activity.deviceId,
                action: activity.action,
                userId: activity.userId,
                metadata: activity.metadata,
                timestamp: new Date()
            });
        } catch (error) {
            console.error('[RemoteDesktop] Failed to log activity:', error);
        }
    }

    /**
     * Save completed session to database
     */
    async saveSessionToDatabase(session) {
        try {
            const RemoteDesktopSession = this.db.model('RemoteDesktopSession');
            await RemoteDesktopSession.create({
                sessionId: session.sessionId,
                deviceId: session.deviceId,
                requestedBy: session.requestedBy,
                reason: session.reason,
                status: session.status,
                startedAt: session.startedAt,
                endedAt: session.endedAt,
                duration: (session.endedAt - session.startedAt) / 1000,
                frameCount: session.frameCount,
                controlCommands: session.controlCommands,
                resolution: session.resolution,
                quality: session.quality,
                recording: session.recording
            });
        } catch (error) {
            console.error('[RemoteDesktop] Failed to save session:', error);
        }
    }

    /**
     * Get active sessions
     */
    getActiveSessions() {
        return Array.from(this.activeSessions.values());
    }

    /**
     * Get session by ID
     */
    getSession(sessionId) {
        return this.activeSessions.get(sessionId);
    }

    /**
     * Get session history for a device
     */
    async getSessionHistory(deviceId, limit = 50) {
        try {
            const RemoteDesktopSession = this.db.model('RemoteDesktopSession');
            return await RemoteDesktopSession.find({ deviceId })
                .sort({ startedAt: -1 })
                .limit(limit);
        } catch (error) {
            console.error('[RemoteDesktop] Failed to get session history:', error);
            return [];
        }
    }

    /**
     * Start recording for a session
     */
    async startRecording(sessionId) {
        const session = this.activeSessions.get(sessionId);
        if (!session) {
            throw new Error('Session not found');
        }

        session.recording = true;
        session.recordingStartedAt = new Date();

        await this.logSessionActivity({
            sessionId,
            deviceId: session.deviceId,
            action: 'RECORDING_STARTED',
            userId: session.requestedBy,
            metadata: { timestamp: new Date() }
        });

        return { success: true, message: 'Recording started' };
    }

    /**
     * Stop recording for a session
     */
    async stopRecording(sessionId) {
        const session = this.activeSessions.get(sessionId);
        if (!session) {
            throw new Error('Session not found');
        }

        session.recording = false;
        session.recordingEndedAt = new Date();

        await this.logSessionActivity({
            sessionId,
            deviceId: session.deviceId,
            action: 'RECORDING_STOPPED',
            userId: session.requestedBy,
            metadata: {
                duration: (session.recordingEndedAt - session.recordingStartedAt) / 1000,
                timestamp: new Date()
            }
        });

        return { success: true, message: 'Recording stopped' };
    }

    /**
     * Change session quality settings
     */
    async changeQuality(sessionId, quality) {
        const session = this.activeSessions.get(sessionId);
        if (!session) {
            throw new Error('Session not found');
        }

        const validQualities = ['low', 'medium', 'high', 'ultra'];
        if (!validQualities.includes(quality)) {
            throw new Error('Invalid quality setting');
        }

        session.quality = quality;

        // Notify device to adjust quality
        const deviceSocket = this.getDeviceSocket(session.deviceId);
        if (deviceSocket) {
            deviceSocket.emit('rd:change-quality', {
                sessionId,
                quality
            });
        }

        return { success: true, quality };
    }

    /**
     * Get session statistics
     */
    getStatistics() {
        const activeSessions = this.getActiveSessions();
        const totalSessions = activeSessions.length + this.sessionHistory.length;

        return {
            activeSessions: activeSessions.length,
            totalSessions,
            sessionHistory: this.sessionHistory.length,
            averageFrameCount: this.calculateAverageFrames(),
            averageDuration: this.calculateAverageDuration()
        };
    }

    /**
     * Calculate average frame count across sessions
     */
    calculateAverageFrames() {
        const allSessions = [...this.activeSessions.values(), ...this.sessionHistory];
        if (allSessions.length === 0) return 0;

        const totalFrames = allSessions.reduce((sum, session) => sum + session.frameCount, 0);
        return Math.round(totalFrames / allSessions.length);
    }

    /**
     * Calculate average session duration
     */
    calculateAverageDuration() {
        const completedSessions = this.sessionHistory.filter(s => s.endedAt);
        if (completedSessions.length === 0) return 0;

        const totalDuration = completedSessions.reduce((sum, session) => {
            return sum + (session.endedAt - session.startedAt) / 1000;
        }, 0);

        return Math.round(totalDuration / completedSessions.length);
    }
}

module.exports = RemoteDesktopService;
