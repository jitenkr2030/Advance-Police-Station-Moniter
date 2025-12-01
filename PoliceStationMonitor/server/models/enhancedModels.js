/**
 * Database Models for Enhanced Features
 * Evidence Management, Auto-Healing, Multi-Channel Alerts
 */

const mongoose = require('mongoose');

// Evidence Model (Blockchain-style)
const evidenceSchema = new mongoose.Schema({
    type: {
        type: String,
        required: true,
        enum: ['FIR', 'CCTV', 'PHOTO', 'FINGERPRINT', 'DOCUMENT', 'AUDIO', 'VIDEO']
    },
    stationId: {
        type: String,
        required: true,
        index: true
    },
    deviceId: {
        type: String,
        required: true
    },
    fileName: {
        type: String,
        required: true
    },
    filePath: {
        type: String,
        required: true
    },
    fileSize: {
        type: Number,
        required: true
    },
    mimeType: {
        type: String,
        required: true
    },
    fileHash: {
        type: String,
        required: true,
        index: true
    },
    hash: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    previousHash: {
        type: String,
        required: true
    },
    metadata: {
        caseNumber: String,
        firNumber: String,
        location: String,
        officer: String,
        description: String,
        tags: [String],
        custom: mongoose.Schema.Types.Mixed
    },
    userId: {
        type: String,
        required: true
    },
    userRole: {
        type: String,
        required: true
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    },
    verified: {
        type: Boolean,
        default: false
    },
    verifiedAt: Date,
    verifiedBy: String
});

evidenceSchema.index({ stationId: 1, timestamp: -1 });
evidenceSchema.index({ type: 1, timestamp: -1 });

// Chain of Custody Model
const chainOfCustodySchema = new mongoose.Schema({
    evidenceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Evidence',
        required: true,
        index: true
    },
    action: {
        type: String,
        required: true,
        enum: ['CREATED', 'ACCESSED', 'COPIED', 'TRANSFERRED', 'VERIFIED', 'EXPORTED', 'DELETED']
    },
    userId: {
        type: String,
        required: true
    },
    userRole: {
        type: String,
        required: true
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    },
    ipAddress: String,
    location: String,
    details: String,
    metadata: mongoose.Schema.Types.Mixed
});

chainOfCustodySchema.index({ evidenceId: 1, timestamp: 1 });

// Healing Log Model
const healingLogSchema = new mongoose.Schema({
    issueType: {
        type: String,
        required: true,
        enum: ['HIGH_CPU', 'LOW_DISK', 'HIGH_MEMORY', 'SERVICE_DOWN', 'NETWORK_ISSUE', 'DB_CORRUPTION', 'LARGE_LOGS', 'ZOMBIE_PROCESSES']
    },
    severity: {
        type: String,
        required: true,
        enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    },
    success: {
        type: Boolean,
        required: true
    },
    actions: [String],
    details: mongoose.Schema.Types.Mixed,
    result: mongoose.Schema.Types.Mixed,
    deviceId: String,
    stationId: String,
    duration: Number // milliseconds
});

healingLogSchema.index({ issueType: 1, timestamp: -1 });
healingLogSchema.index({ success: 1, timestamp: -1 });

// Alert Recipient Model
const alertRecipientSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    role: {
        type: String,
        required: true,
        enum: ['SP', 'DSP', 'INSPECTOR', 'SUB_INSPECTOR', 'CONSTABLE', 'CYBER_CELL', 'IT_ADMIN', 'HEADQUARTERS']
    },
    email: String,
    phone: String,
    whatsapp: String,
    fcmToken: String, // Firebase Cloud Messaging token for push notifications
    alertTypes: [{
        type: String,
        enum: ['ALL', 'DEVICE_OFFLINE', 'CCTV_DOWN', 'STORAGE_FULL', 'NETWORK_DOWN', 'EVIDENCE_REGISTERED', 'AUTO_HEALING', 'UNAUTHORIZED_ACCESS', 'MALWARE_DETECTED', 'SYSTEM_ERROR']
    }],
    minSeverity: {
        type: Number,
        default: 1, // 1=INFO, 2=LOW, 3=MEDIUM, 4=HIGH, 5=CRITICAL
        min: 1,
        max: 5
    },
    stations: [String], // Empty array means all stations
    active: {
        type: Boolean,
        default: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

alertRecipientSchema.index({ role: 1, active: 1 });
alertRecipientSchema.index({ stations: 1 });

// Alert Log Model
const alertLogSchema = new mongoose.Schema({
    type: {
        type: String,
        required: true
    },
    severity: {
        type: String,
        required: true,
        enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO']
    },
    message: {
        type: String,
        required: true
    },
    stationId: String,
    deviceId: String,
    metadata: mongoose.Schema.Types.Mixed,
    channels: [String], // ['email', 'sms', 'whatsapp', 'push']
    recipients: [{
        email: String,
        phone: String,
        fcmToken: String
    }],
    results: [{
        channel: String,
        success: Boolean,
        error: String,
        result: mongoose.Schema.Types.Mixed
    }],
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    }
});

alertLogSchema.index({ type: 1, timestamp: -1 });
alertLogSchema.index({ severity: 1, timestamp: -1 });
alertLogSchema.index({ stationId: 1, timestamp: -1 });

// Export models
const Evidence = mongoose.model('Evidence', evidenceSchema);
const ChainOfCustody = mongoose.model('ChainOfCustody', chainOfCustodySchema);
const HealingLog = mongoose.model('HealingLog', healingLogSchema);
const AlertRecipient = mongoose.model('AlertRecipient', alertRecipientSchema);
const AlertLog = mongoose.model('AlertLog', alertLogSchema);

module.exports = {
    Evidence,
    ChainOfCustody,
    HealingLog,
    AlertRecipient,
    AlertLog
};


// ========== NEW MODELS FOR ADVANCED FEATURES ==========

// Remote Desktop Session Model
const remoteDesktopSessionSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    deviceId: {
        type: String,
        required: true,
        index: true
    },
    requestedBy: {
        type: String,
        required: true
    },
    reason: String,
    status: {
        type: String,
        required: true,
        enum: ['pending', 'active', 'ended', 'failed']
    },
    startedAt: {
        type: Date,
        required: true
    },
    endedAt: Date,
    duration: Number, // seconds
    frameCount: Number,
    controlCommands: Number,
    resolution: {
        width: Number,
        height: Number
    },
    quality: {
        type: String,
        enum: ['low', 'medium', 'high', 'ultra']
    },
    recording: Boolean
});

remoteDesktopSessionSchema.index({ deviceId: 1, startedAt: -1 });
remoteDesktopSessionSchema.index({ requestedBy: 1, startedAt: -1 });

// Remote Desktop Activity Log
const remoteDesktopLogSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        index: true
    },
    deviceId: {
        type: String,
        required: true
    },
    action: {
        type: String,
        required: true,
        enum: ['SESSION_REQUESTED', 'SESSION_STARTED', 'SESSION_ENDED', 'CONTROL_COMMAND', 'RECORDING_STARTED', 'RECORDING_STOPPED']
    },
    userId: {
        type: String,
        required: true
    },
    metadata: mongoose.Schema.Types.Mixed,
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    }
});

remoteDesktopLogSchema.index({ sessionId: 1, timestamp: 1 });

// BIOS Snapshot Model
const biosSnapshotSchema = new mongoose.Schema({
    deviceId: {
        type: String,
        required: true,
        index: true
    },
    fingerprint: {
        type: String,
        required: true,
        index: true
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    },
    platform: {
        type: String,
        required: true,
        enum: ['win32', 'linux', 'darwin']
    },
    biosData: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },
    version: String,
    manufacturer: String,
    secureBoot: Boolean,
    firmwareType: {
        type: String,
        enum: ['BIOS', 'UEFI', 'EFI', 'Unknown']
    }
});

biosSnapshotSchema.index({ deviceId: 1, timestamp: -1 });
biosSnapshotSchema.index({ fingerprint: 1 });

// BIOS Change Log Model
const biosChangeLogSchema = new mongoose.Schema({
    deviceId: {
        type: String,
        required: true,
        index: true
    },
    previousFingerprint: {
        type: String,
        required: true
    },
    currentFingerprint: {
        type: String,
        required: true
    },
    changes: [{
        field: String,
        previousValue: mongoose.Schema.Types.Mixed,
        currentValue: mongoose.Schema.Types.Mixed
    }],
    detectedAt: {
        type: Date,
        default: Date.now,
        index: true
    },
    severity: {
        type: String,
        required: true,
        enum: ['CRITICAL', 'MEDIUM', 'LOW']
    },
    previousSnapshot: mongoose.Schema.Types.Mixed,
    currentSnapshot: mongoose.Schema.Types.Mixed,
    notified: {
        type: Boolean,
        default: false
    }
});

biosChangeLogSchema.index({ deviceId: 1, detectedAt: -1 });
biosChangeLogSchema.index({ severity: 1, notified: 1 });

// Intel AMT Device Model
const amtDeviceSchema = new mongoose.Schema({
    deviceId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    host: {
        type: String,
        required: true
    },
    port: {
        type: Number,
        default: 16992
    },
    username: {
        type: String,
        required: true
    },
    password: {
        type: String,
        required: true // Encrypted
    },
    alias: String,
    stationId: String,
    registeredAt: {
        type: Date,
        default: Date.now
    },
    lastSeen: Date,
    status: {
        type: String,
        enum: ['online', 'offline', 'unknown'],
        default: 'unknown'
    },
    currentPowerState: String,
    systemInfo: mongoose.Schema.Types.Mixed
});

amtDeviceSchema.index({ stationId: 1 });
amtDeviceSchema.index({ status: 1 });

// Intel AMT Power Action Log
const amtPowerLogSchema = new mongoose.Schema({
    deviceId: {
        type: String,
        required: true,
        index: true
    },
    action: {
        type: String,
        required: true,
        enum: ['POWER_ON', 'POWER_OFF', 'POWER_OFF_FORCED', 'RESET_SOFT', 'RESET_HARD']
    },
    initiatedBy: String,
    success: Boolean,
    error: String,
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    }
});

amtPowerLogSchema.index({ deviceId: 1, timestamp: -1 });

// Forensic Operation Log
const forensicLogSchema = new mongoose.Schema({
    operationId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    type: {
        type: String,
        required: true,
        enum: ['DISK_IMAGE', 'MEMORY_DUMP', 'FILE_RECOVERY', 'METADATA_EXTRACTION', 'BROWSER_HISTORY', 'REGISTRY_ANALYSIS', 'USB_HISTORY', 'TIMELINE_ANALYSIS']
    },
    deviceId: {
        type: String,
        required: true,
        index: true
    },
    operatorId: {
        type: String,
        required: true
    },
    status: {
        type: String,
        required: true,
        enum: ['running', 'completed', 'failed'],
        default: 'running'
    },
    startedAt: {
        type: Date,
        required: true
    },
    completedAt: Date,
    duration: Number, // seconds
    progress: {
        type: Number,
        default: 0,
        min: 0,
        max: 100
    },
    results: mongoose.Schema.Types.Mixed,
    error: String,
    metadata: mongoose.Schema.Types.Mixed
});

forensicLogSchema.index({ deviceId: 1, startedAt: -1 });
forensicLogSchema.index({ type: 1, status: 1 });
forensicLogSchema.index({ operatorId: 1, startedAt: -1 });

// Create models
const RemoteDesktopSession = mongoose.model('RemoteDesktopSession', remoteDesktopSessionSchema);
const RemoteDesktopLog = mongoose.model('RemoteDesktopLog', remoteDesktopLogSchema);
const BIOSSnapshot = mongoose.model('BIOSSnapshot', biosSnapshotSchema);
const BIOSChangeLog = mongoose.model('BIOSChangeLog', biosChangeLogSchema);
const AMTDevice = mongoose.model('AMTDevice', amtDeviceSchema);
const AMTPowerLog = mongoose.model('AMTPowerLog', amtPowerLogSchema);
const ForensicLog = mongoose.model('ForensicLog', forensicLogSchema);

// Update exports
module.exports = {
    Evidence,
    ChainOfCustody,
    HealingLog,
    AlertRecipient,
    AlertLog,
    // New models
    RemoteDesktopSession,
    RemoteDesktopLog,
    BIOSSnapshot,
    BIOSChangeLog,
    AMTDevice,
    AMTPowerLog,
    ForensicLog
};
