/**
 * Evidence Management Service
 * Handles FIR, CCTV, fingerprints, photos with tamper-proof logging
 * Implements blockchain-style hash chain for legal admissibility
 */

const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');
const { EventEmitter } = require('events');

class EvidenceManager extends EventEmitter {
    constructor(database, alertService) {
        super();
        this.db = database;
        this.alertService = alertService;
        this.evidenceChain = [];
        this.initializeEvidenceChain();
    }

    /**
     * Initialize the evidence blockchain
     */
    async initializeEvidenceChain() {
        try {
            const Evidence = this.db.model('Evidence');
            const lastEvidence = await Evidence.findOne().sort({ timestamp: -1 });
            
            if (lastEvidence) {
                this.evidenceChain.push({
                    hash: lastEvidence.hash,
                    previousHash: lastEvidence.previousHash,
                    timestamp: lastEvidence.timestamp
                });
            } else {
                // Genesis block
                const genesisBlock = this.createGenesisBlock();
                this.evidenceChain.push(genesisBlock);
            }
            
            console.log('[EvidenceManager] Evidence chain initialized');
        } catch (error) {
            console.error('[EvidenceManager] Initialization error:', error);
        }
    }

    /**
     * Create genesis block for evidence chain
     */
    createGenesisBlock() {
        const timestamp = new Date().toISOString();
        const data = {
            type: 'GENESIS',
            message: 'Evidence chain initialized',
            timestamp
        };
        
        const hash = this.calculateHash('0', timestamp, JSON.stringify(data));
        
        return {
            hash,
            previousHash: '0',
            timestamp,
            data
        };
    }

    /**
     * Calculate SHA-256 hash
     */
    calculateHash(previousHash, timestamp, data) {
        return crypto
            .createHash('sha256')
            .update(previousHash + timestamp + data)
            .digest('hex');
    }

    /**
     * Register new evidence with tamper-proof logging
     * @param {Object} evidenceData - Evidence details
     * @returns {Object} - Evidence record with hash
     */
    async registerEvidence(evidenceData) {
        try {
            const {
                type,           // 'FIR', 'CCTV', 'PHOTO', 'FINGERPRINT', 'DOCUMENT'
                stationId,
                deviceId,
                fileName,
                filePath,
                fileSize,
                mimeType,
                metadata,       // Case number, FIR number, timestamp, location, etc.
                userId,         // Who uploaded/created
                userRole
            } = evidenceData;

            // Generate file hash
            const fileHash = await this.calculateFileHash(filePath);
            
            // Get previous block hash
            const previousHash = this.evidenceChain.length > 0 
                ? this.evidenceChain[this.evidenceChain.length - 1].hash 
                : '0';
            
            const timestamp = new Date().toISOString();
            
            // Create evidence block
            const evidenceBlock = {
                type,
                stationId,
                deviceId,
                fileName,
                filePath,
                fileSize,
                mimeType,
                fileHash,
                metadata,
                userId,
                userRole,
                timestamp,
                previousHash
            };

            // Calculate block hash
            const blockHash = this.calculateHash(
                previousHash,
                timestamp,
                JSON.stringify(evidenceBlock)
            );

            evidenceBlock.hash = blockHash;

            // Save to database
            const Evidence = this.db.model('Evidence');
            const evidenceRecord = new Evidence(evidenceBlock);
            await evidenceRecord.save();

            // Add to chain
            this.evidenceChain.push({
                hash: blockHash,
                previousHash,
                timestamp
            });

            // Log chain of custody
            await this.logChainOfCustody({
                evidenceId: evidenceRecord._id,
                action: 'CREATED',
                userId,
                userRole,
                timestamp,
                details: `Evidence registered: ${fileName}`
            });

            // Emit event
            this.emit('evidenceRegistered', evidenceRecord);

            // Send alert
            await this.alertService.sendAlert({
                type: 'EVIDENCE_REGISTERED',
                severity: 'INFO',
                stationId,
                deviceId,
                message: `New ${type} evidence registered: ${fileName}`,
                metadata: {
                    evidenceId: evidenceRecord._id,
                    fileHash,
                    blockHash
                }
            });

            console.log(`[EvidenceManager] Evidence registered: ${fileName} (${type})`);

            return {
                success: true,
                evidenceId: evidenceRecord._id,
                hash: blockHash,
                fileHash,
                timestamp
            };

        } catch (error) {
            console.error('[EvidenceManager] Error registering evidence:', error);
            throw error;
        }
    }

    /**
     * Calculate file hash (SHA-256)
     */
    async calculateFileHash(filePath) {
        try {
            const fileBuffer = await fs.readFile(filePath);
            return crypto
                .createHash('sha256')
                .update(fileBuffer)
                .digest('hex');
        } catch (error) {
            console.error('[EvidenceManager] Error calculating file hash:', error);
            throw error;
        }
    }

    /**
     * Verify evidence integrity
     * @param {String} evidenceId - Evidence ID to verify
     * @returns {Object} - Verification result
     */
    async verifyEvidence(evidenceId) {
        try {
            const Evidence = this.db.model('Evidence');
            const evidence = await Evidence.findById(evidenceId);

            if (!evidence) {
                return {
                    valid: false,
                    reason: 'Evidence not found'
                };
            }

            // Recalculate file hash
            const currentFileHash = await this.calculateFileHash(evidence.filePath);
            
            if (currentFileHash !== evidence.fileHash) {
                return {
                    valid: false,
                    reason: 'File has been tampered with',
                    originalHash: evidence.fileHash,
                    currentHash: currentFileHash
                };
            }

            // Verify block hash
            const evidenceBlock = {
                type: evidence.type,
                stationId: evidence.stationId,
                deviceId: evidence.deviceId,
                fileName: evidence.fileName,
                filePath: evidence.filePath,
                fileSize: evidence.fileSize,
                mimeType: evidence.mimeType,
                fileHash: evidence.fileHash,
                metadata: evidence.metadata,
                userId: evidence.userId,
                userRole: evidence.userRole,
                timestamp: evidence.timestamp.toISOString(),
                previousHash: evidence.previousHash
            };

            const calculatedHash = this.calculateHash(
                evidence.previousHash,
                evidence.timestamp.toISOString(),
                JSON.stringify(evidenceBlock)
            );

            if (calculatedHash !== evidence.hash) {
                return {
                    valid: false,
                    reason: 'Block hash mismatch - metadata tampered',
                    originalHash: evidence.hash,
                    calculatedHash
                };
            }

            // Verify chain integrity
            const chainValid = await this.verifyChainIntegrity(evidenceId);

            return {
                valid: chainValid,
                reason: chainValid ? 'Evidence integrity verified' : 'Chain integrity broken',
                fileHash: currentFileHash,
                blockHash: evidence.hash,
                timestamp: evidence.timestamp
            };

        } catch (error) {
            console.error('[EvidenceManager] Error verifying evidence:', error);
            return {
                valid: false,
                reason: 'Verification error: ' + error.message
            };
        }
    }

    /**
     * Verify entire evidence chain integrity
     */
    async verifyChainIntegrity(evidenceId) {
        try {
            const Evidence = this.db.model('Evidence');
            const evidence = await Evidence.findById(evidenceId);

            if (!evidence) return false;

            // Get all evidence before this one
            const previousEvidence = await Evidence.findOne({
                timestamp: { $lt: evidence.timestamp },
                stationId: evidence.stationId
            }).sort({ timestamp: -1 });

            if (!previousEvidence && evidence.previousHash !== '0') {
                return false; // Chain broken
            }

            if (previousEvidence && previousEvidence.hash !== evidence.previousHash) {
                return false; // Hash mismatch
            }

            return true;

        } catch (error) {
            console.error('[EvidenceManager] Chain verification error:', error);
            return false;
        }
    }

    /**
     * Log chain of custody
     */
    async logChainOfCustody(custodyData) {
        try {
            const ChainOfCustody = this.db.model('ChainOfCustody');
            const log = new ChainOfCustody(custodyData);
            await log.save();
            
            console.log(`[EvidenceManager] Chain of custody logged: ${custodyData.action}`);
        } catch (error) {
            console.error('[EvidenceManager] Chain of custody log error:', error);
        }
    }

    /**
     * Auto-sync evidence from device
     * Called by agents when new evidence is detected
     */
    async autoSyncEvidence(syncData) {
        try {
            const {
                stationId,
                deviceId,
                files,          // Array of file paths
                type,           // Evidence type
                metadata,       // Case details
                userId
            } = syncData;

            const results = [];

            for (const filePath of files) {
                const fileName = path.basename(filePath);
                const stats = await fs.stat(filePath);

                const evidenceResult = await this.registerEvidence({
                    type,
                    stationId,
                    deviceId,
                    fileName,
                    filePath,
                    fileSize: stats.size,
                    mimeType: this.getMimeType(fileName),
                    metadata,
                    userId: userId || 'AUTO_SYNC',
                    userRole: 'SYSTEM'
                });

                results.push(evidenceResult);
            }

            console.log(`[EvidenceManager] Auto-synced ${results.length} evidence files`);

            return {
                success: true,
                synced: results.length,
                results
            };

        } catch (error) {
            console.error('[EvidenceManager] Auto-sync error:', error);
            throw error;
        }
    }

    /**
     * Get MIME type from file extension
     */
    getMimeType(fileName) {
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
            '.txt': 'text/plain'
        };
        return mimeTypes[ext] || 'application/octet-stream';
    }

    /**
     * Get evidence by station
     */
    async getEvidenceByStation(stationId, filters = {}) {
        try {
            const Evidence = this.db.model('Evidence');
            const query = { stationId };

            if (filters.type) query.type = filters.type;
            if (filters.startDate) query.timestamp = { $gte: new Date(filters.startDate) };
            if (filters.endDate) query.timestamp = { ...query.timestamp, $lte: new Date(filters.endDate) };

            const evidence = await Evidence.find(query)
                .sort({ timestamp: -1 })
                .limit(filters.limit || 100);

            return evidence;

        } catch (error) {
            console.error('[EvidenceManager] Error fetching evidence:', error);
            throw error;
        }
    }

    /**
     * Get chain of custody for evidence
     */
    async getChainOfCustody(evidenceId) {
        try {
            const ChainOfCustody = this.db.model('ChainOfCustody');
            const logs = await ChainOfCustody.find({ evidenceId })
                .sort({ timestamp: 1 });

            return logs;

        } catch (error) {
            console.error('[EvidenceManager] Error fetching chain of custody:', error);
            throw error;
        }
    }

    /**
     * Generate evidence report (court-admissible)
     */
    async generateEvidenceReport(evidenceId) {
        try {
            const Evidence = this.db.model('Evidence');
            const evidence = await Evidence.findById(evidenceId);

            if (!evidence) {
                throw new Error('Evidence not found');
            }

            const verification = await this.verifyEvidence(evidenceId);
            const custody = await this.getChainOfCustody(evidenceId);

            const report = {
                evidenceId: evidence._id,
                type: evidence.type,
                fileName: evidence.fileName,
                stationId: evidence.stationId,
                deviceId: evidence.deviceId,
                timestamp: evidence.timestamp,
                fileHash: evidence.fileHash,
                blockHash: evidence.hash,
                previousBlockHash: evidence.previousHash,
                metadata: evidence.metadata,
                registeredBy: {
                    userId: evidence.userId,
                    role: evidence.userRole
                },
                verification: {
                    isValid: verification.valid,
                    verifiedAt: new Date().toISOString(),
                    details: verification
                },
                chainOfCustody: custody.map(log => ({
                    action: log.action,
                    performedBy: log.userId,
                    role: log.userRole,
                    timestamp: log.timestamp,
                    details: log.details
                })),
                legalStatement: 'This evidence has been cryptographically verified using SHA-256 hashing and blockchain-style chain verification. Any tampering with the file or metadata will be immediately detectable.',
                generatedAt: new Date().toISOString()
            };

            return report;

        } catch (error) {
            console.error('[EvidenceManager] Error generating report:', error);
            throw error;
        }
    }
}

module.exports = EvidenceManager;
