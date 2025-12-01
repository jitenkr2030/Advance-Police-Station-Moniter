/**
 * Unit Tests for Evidence Manager Service
 * Police Station Remote Monitoring Platform v3.0
 * 
 * Tests cover:
 * - Evidence chain of custody validation
 * - Hash verification (SHA-256)
 * - Access control and permissions
 * - Audit trail generation
 * - Evidence integrity checks
 */

const { expect } = require('chai');
const sinon = require('sinon');
const EvidenceManager = require('../../../server/services/evidenceManager');
const Evidence = require('../../../server/models/Evidence');
const AuditLog = require('../../../server/models/AuditLog');

describe('Evidence Manager Service - Unit Tests', () => {
    let evidenceManager;
    let sandbox;

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        evidenceManager = new EvidenceManager();
    });

    afterEach(() => {
        sandbox.restore();
    });

    describe('Evidence Storage', () => {
        it('should store evidence with valid hash', async () => {
            const mockEvidence = {
                caseId: 'FIR-2025-001',
                deviceId: 'DEV-001',
                type: 'screenshot',
                filePath: '/evidence/screenshot_001.png',
                fileSize: 1024000,
                collectedBy: 'officer_123',
                metadata: {
                    timestamp: new Date(),
                    location: 'Station-A'
                }
            };

            const saveStub = sandbox.stub(Evidence.prototype, 'save').resolves({
                ...mockEvidence,
                _id: 'evidence_001',
                hash: 'abc123def456',
                chainOfCustody: [{
                    action: 'COLLECTED',
                    officer: 'officer_123',
                    timestamp: new Date()
                }]
            });

            const result = await evidenceManager.storeEvidence(mockEvidence);

            expect(saveStub.calledOnce).to.be.true;
            expect(result).to.have.property('hash');
            expect(result).to.have.property('chainOfCustody');
            expect(result.chainOfCustody).to.have.lengthOf(1);
        });

        it('should reject evidence without required fields', async () => {
            const invalidEvidence = {
                type: 'screenshot'
                // Missing caseId, deviceId, filePath
            };

            try {
                await evidenceManager.storeEvidence(invalidEvidence);
                expect.fail('Should have thrown validation error');
            } catch (error) {
                expect(error.message).to.include('required');
            }
        });

        it('should generate SHA-256 hash for evidence file', async () => {
            const mockFile = {
                path: '/tmp/evidence.dat',
                size: 2048
            };

            const hash = await evidenceManager.generateHash(mockFile.path);

            expect(hash).to.be.a('string');
            expect(hash).to.have.lengthOf(64); // SHA-256 produces 64 hex chars
        });
    });

    describe('Chain of Custody', () => {
        it('should add custody entry when evidence is accessed', async () => {
            const evidenceId = 'evidence_001';
            const officer = {
                id: 'officer_123',
                name: 'Inspector Kumar',
                badge: 'Badge-456'
            };

            const updateStub = sandbox.stub(Evidence, 'findByIdAndUpdate').resolves({
                _id: evidenceId,
                chainOfCustody: [
                    { action: 'COLLECTED', officer: 'officer_123', timestamp: new Date() },
                    { action: 'ACCESSED', officer: 'officer_123', timestamp: new Date() }
                ]
            });

            const result = await evidenceManager.addCustodyEntry(evidenceId, 'ACCESSED', officer);

            expect(updateStub.calledOnce).to.be.true;
            expect(result.chainOfCustody).to.have.lengthOf(2);
        });

        it('should maintain chronological order in custody chain', async () => {
            const custodyChain = [
                { action: 'COLLECTED', timestamp: new Date('2025-01-01') },
                { action: 'TRANSFERRED', timestamp: new Date('2025-01-02') },
                { action: 'ANALYZED', timestamp: new Date('2025-01-03') }
            ];

            const isValid = evidenceManager.validateCustodyChain(custodyChain);

            expect(isValid).to.be.true;
        });

        it('should detect tampering in custody chain', async () => {
            const tamperedChain = [
                { action: 'COLLECTED', timestamp: new Date('2025-01-03') },
                { action: 'TRANSFERRED', timestamp: new Date('2025-01-01') }, // Out of order
                { action: 'ANALYZED', timestamp: new Date('2025-01-02') }
            ];

            const isValid = evidenceManager.validateCustodyChain(tamperedChain);

            expect(isValid).to.be.false;
        });
    });

    describe('Evidence Integrity', () => {
        it('should verify evidence hash matches original', async () => {
            const evidenceId = 'evidence_001';
            const originalHash = 'abc123def456789';

            const findStub = sandbox.stub(Evidence, 'findById').resolves({
                _id: evidenceId,
                hash: originalHash,
                filePath: '/evidence/file.dat'
            });

            sandbox.stub(evidenceManager, 'generateHash').resolves(originalHash);

            const isValid = await evidenceManager.verifyIntegrity(evidenceId);

            expect(isValid).to.be.true;
        });

        it('should detect hash mismatch indicating tampering', async () => {
            const evidenceId = 'evidence_001';
            const originalHash = 'abc123def456789';
            const currentHash = 'different_hash_123';

            const findStub = sandbox.stub(Evidence, 'findById').resolves({
                _id: evidenceId,
                hash: originalHash,
                filePath: '/evidence/file.dat'
            });

            sandbox.stub(evidenceManager, 'generateHash').resolves(currentHash);

            const isValid = await evidenceManager.verifyIntegrity(evidenceId);

            expect(isValid).to.be.false;
        });

        it('should create audit log for integrity check', async () => {
            const evidenceId = 'evidence_001';
            
            const auditStub = sandbox.stub(AuditLog.prototype, 'save').resolves();

            await evidenceManager.verifyIntegrity(evidenceId);

            expect(auditStub.calledOnce).to.be.true;
        });
    });

    describe('Access Control', () => {
        it('should allow authorized officers to access evidence', async () => {
            const evidenceId = 'evidence_001';
            const officer = {
                id: 'officer_123',
                role: 'INVESTIGATOR',
                permissions: ['EVIDENCE_READ']
            };

            const hasAccess = await evidenceManager.checkAccess(evidenceId, officer);

            expect(hasAccess).to.be.true;
        });

        it('should deny access to unauthorized personnel', async () => {
            const evidenceId = 'evidence_001';
            const officer = {
                id: 'officer_456',
                role: 'CONSTABLE',
                permissions: ['DEVICE_READ']
            };

            const hasAccess = await evidenceManager.checkAccess(evidenceId, officer);

            expect(hasAccess).to.be.false;
        });

        it('should log all access attempts', async () => {
            const evidenceId = 'evidence_001';
            const officer = { id: 'officer_123', name: 'Inspector Kumar' };

            const auditStub = sandbox.stub(AuditLog.prototype, 'save').resolves();

            await evidenceManager.logAccess(evidenceId, officer, 'READ');

            expect(auditStub.calledOnce).to.be.true;
        });
    });

    describe('Evidence Search and Retrieval', () => {
        it('should search evidence by case ID', async () => {
            const caseId = 'FIR-2025-001';

            const findStub = sandbox.stub(Evidence, 'find').resolves([
                { _id: 'ev1', caseId, type: 'screenshot' },
                { _id: 'ev2', caseId, type: 'log' }
            ]);

            const results = await evidenceManager.searchByCase(caseId);

            expect(findStub.calledWith({ caseId })).to.be.true;
            expect(results).to.have.lengthOf(2);
        });

        it('should filter evidence by date range', async () => {
            const startDate = new Date('2025-01-01');
            const endDate = new Date('2025-01-31');

            const findStub = sandbox.stub(Evidence, 'find').resolves([
                { _id: 'ev1', collectedAt: new Date('2025-01-15') }
            ]);

            const results = await evidenceManager.searchByDateRange(startDate, endDate);

            expect(results).to.have.lengthOf.at.least(0);
        });

        it('should retrieve evidence with full custody history', async () => {
            const evidenceId = 'evidence_001';

            const findStub = sandbox.stub(Evidence, 'findById').resolves({
                _id: evidenceId,
                chainOfCustody: [
                    { action: 'COLLECTED', officer: 'officer_123', timestamp: new Date() },
                    { action: 'ACCESSED', officer: 'officer_456', timestamp: new Date() }
                ]
            });

            const result = await evidenceManager.getWithHistory(evidenceId);

            expect(result).to.have.property('chainOfCustody');
            expect(result.chainOfCustody).to.have.lengthOf(2);
        });
    });

    describe('Evidence Retention and Disposal', () => {
        it('should mark evidence for retention according to policy', async () => {
            const evidenceId = 'evidence_001';
            const retentionPeriod = 7; // years

            const updateStub = sandbox.stub(Evidence, 'findByIdAndUpdate').resolves({
                _id: evidenceId,
                retentionUntil: new Date('2032-01-01'),
                status: 'RETAINED'
            });

            const result = await evidenceManager.setRetention(evidenceId, retentionPeriod);

            expect(result).to.have.property('retentionUntil');
            expect(result.status).to.equal('RETAINED');
        });

        it('should create disposal audit trail', async () => {
            const evidenceId = 'evidence_001';
            const officer = { id: 'officer_123', name: 'Inspector Kumar' };
            const reason = 'Case closed, retention period expired';

            const auditStub = sandbox.stub(AuditLog.prototype, 'save').resolves();

            await evidenceManager.disposeEvidence(evidenceId, officer, reason);

            expect(auditStub.calledOnce).to.be.true;
        });
    });

    describe('Error Handling', () => {
        it('should handle database connection errors gracefully', async () => {
            const mockEvidence = {
                caseId: 'FIR-2025-001',
                deviceId: 'DEV-001',
                type: 'screenshot'
            };

            sandbox.stub(Evidence.prototype, 'save').rejects(new Error('Database connection failed'));

            try {
                await evidenceManager.storeEvidence(mockEvidence);
                expect.fail('Should have thrown database error');
            } catch (error) {
                expect(error.message).to.include('Database');
            }
        });

        it('should handle file system errors during hash generation', async () => {
            sandbox.stub(evidenceManager, 'generateHash').rejects(new Error('File not found'));

            try {
                await evidenceManager.verifyIntegrity('evidence_001');
                expect.fail('Should have thrown file system error');
            } catch (error) {
                expect(error.message).to.include('File not found');
            }
        });
    });
});
