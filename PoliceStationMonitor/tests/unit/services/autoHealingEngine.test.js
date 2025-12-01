/**
 * Unit Tests for Auto-Healing Engine Service
 * Police Station Remote Monitoring Platform v3.0
 * 
 * Tests cover:
 * - Anomaly detection algorithms
 * - Automated remediation actions
 * - Health check monitoring
 * - Failure pattern recognition
 * - Recovery strategy execution
 */

const { expect } = require('chai');
const sinon = require('sinon');
const AutoHealingEngine = require('../../../server/services/autoHealingEngine');
const Device = require('../../../server/models/Device');
const HealingLog = require('../../../server/models/HealingLog');

describe('Auto-Healing Engine Service - Unit Tests', () => {
    let autoHealingEngine;
    let sandbox;

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        autoHealingEngine = new AutoHealingEngine();
    });

    afterEach(() => {
        sandbox.restore();
    });

    describe('Anomaly Detection', () => {
        it('should detect high CPU usage anomaly', async () => {
            const deviceMetrics = {
                deviceId: 'DEV-001',
                cpu: 95,
                memory: 60,
                disk: 50,
                timestamp: new Date()
            };

            const anomalies = await autoHealingEngine.detectAnomalies(deviceMetrics);

            expect(anomalies).to.be.an('array');
            expect(anomalies).to.have.lengthOf.at.least(1);
            expect(anomalies[0]).to.have.property('type', 'HIGH_CPU');
            expect(anomalies[0]).to.have.property('severity', 'HIGH');
        });

        it('should detect memory leak pattern', async () => {
            const historicalMetrics = [
                { memory: 50, timestamp: new Date('2025-01-01T10:00:00') },
                { memory: 60, timestamp: new Date('2025-01-01T11:00:00') },
                { memory: 70, timestamp: new Date('2025-01-01T12:00:00') },
                { memory: 80, timestamp: new Date('2025-01-01T13:00:00') },
                { memory: 90, timestamp: new Date('2025-01-01T14:00:00') }
            ];

            const hasMemoryLeak = autoHealingEngine.detectMemoryLeak(historicalMetrics);

            expect(hasMemoryLeak).to.be.true;
        });

        it('should detect disk space critical threshold', async () => {
            const deviceMetrics = {
                deviceId: 'DEV-002',
                disk: 95,
                diskTotal: 1000000,
                diskUsed: 950000
            };

            const anomalies = await autoHealingEngine.detectAnomalies(deviceMetrics);

            const diskAnomaly = anomalies.find(a => a.type === 'DISK_CRITICAL');
            expect(diskAnomaly).to.exist;
            expect(diskAnomaly.severity).to.equal('CRITICAL');
        });

        it('should detect network connectivity issues', async () => {
            const deviceMetrics = {
                deviceId: 'DEV-003',
                lastHeartbeat: new Date(Date.now() - 10 * 60 * 1000), // 10 minutes ago
                networkLatency: 5000, // 5 seconds
                packetLoss: 25 // 25%
            };

            const anomalies = await autoHealingEngine.detectAnomalies(deviceMetrics);

            const networkAnomaly = anomalies.find(a => a.type === 'NETWORK_ISSUE');
            expect(networkAnomaly).to.exist;
        });

        it('should not flag normal metrics as anomalies', async () => {
            const normalMetrics = {
                deviceId: 'DEV-004',
                cpu: 45,
                memory: 50,
                disk: 40,
                networkLatency: 50,
                lastHeartbeat: new Date()
            };

            const anomalies = await autoHealingEngine.detectAnomalies(normalMetrics);

            expect(anomalies).to.be.an('array').that.is.empty;
        });
    });

    describe('Automated Remediation', () => {
        it('should restart service for high CPU usage', async () => {
            const anomaly = {
                type: 'HIGH_CPU',
                severity: 'HIGH',
                deviceId: 'DEV-001',
                processName: 'evidence-processor'
            };

            const remediationStub = sandbox.stub(autoHealingEngine, 'executeRemediation').resolves({
                success: true,
                action: 'SERVICE_RESTART',
                details: 'Service restarted successfully'
            });

            const result = await autoHealingEngine.remediate(anomaly);

            expect(remediationStub.calledOnce).to.be.true;
            expect(result.success).to.be.true;
            expect(result.action).to.equal('SERVICE_RESTART');
        });

        it('should clear cache for memory leak', async () => {
            const anomaly = {
                type: 'MEMORY_LEAK',
                severity: 'HIGH',
                deviceId: 'DEV-002'
            };

            const remediationStub = sandbox.stub(autoHealingEngine, 'executeRemediation').resolves({
                success: true,
                action: 'CACHE_CLEAR',
                memoryFreed: 1024000
            });

            const result = await autoHealingEngine.remediate(anomaly);

            expect(result.success).to.be.true;
            expect(result.action).to.equal('CACHE_CLEAR');
            expect(result).to.have.property('memoryFreed');
        });

        it('should cleanup disk space when critical', async () => {
            const anomaly = {
                type: 'DISK_CRITICAL',
                severity: 'CRITICAL',
                deviceId: 'DEV-003'
            };

            const remediationStub = sandbox.stub(autoHealingEngine, 'executeRemediation').resolves({
                success: true,
                action: 'DISK_CLEANUP',
                spaceFreed: 5000000,
                filesDeleted: ['temp_log_1.txt', 'cache_old.dat']
            });

            const result = await autoHealingEngine.remediate(anomaly);

            expect(result.success).to.be.true;
            expect(result.action).to.equal('DISK_CLEANUP');
            expect(result.spaceFreed).to.be.greaterThan(0);
        });

        it('should attempt network reconnection', async () => {
            const anomaly = {
                type: 'NETWORK_ISSUE',
                severity: 'HIGH',
                deviceId: 'DEV-004'
            };

            const remediationStub = sandbox.stub(autoHealingEngine, 'executeRemediation').resolves({
                success: true,
                action: 'NETWORK_RECONNECT',
                newLatency: 45
            });

            const result = await autoHealingEngine.remediate(anomaly);

            expect(result.success).to.be.true;
            expect(result.action).to.equal('NETWORK_RECONNECT');
        });

        it('should log failed remediation attempts', async () => {
            const anomaly = {
                type: 'HIGH_CPU',
                severity: 'CRITICAL',
                deviceId: 'DEV-005'
            };

            const remediationStub = sandbox.stub(autoHealingEngine, 'executeRemediation').resolves({
                success: false,
                action: 'SERVICE_RESTART',
                error: 'Service restart failed'
            });

            const logStub = sandbox.stub(HealingLog.prototype, 'save').resolves();

            const result = await autoHealingEngine.remediate(anomaly);

            expect(result.success).to.be.false;
            expect(logStub.calledOnce).to.be.true;
        });
    });

    describe('Health Check Monitoring', () => {
        it('should perform comprehensive health check', async () => {
            const deviceId = 'DEV-001';

            const healthCheck = await autoHealingEngine.performHealthCheck(deviceId);

            expect(healthCheck).to.have.property('status');
            expect(healthCheck).to.have.property('metrics');
            expect(healthCheck).to.have.property('issues');
            expect(healthCheck.status).to.be.oneOf(['HEALTHY', 'WARNING', 'CRITICAL']);
        });

        it('should mark device as healthy when all metrics normal', async () => {
            const deviceId = 'DEV-002';

            sandbox.stub(autoHealingEngine, 'getDeviceMetrics').resolves({
                cpu: 40,
                memory: 50,
                disk: 45,
                networkLatency: 30
            });

            const healthCheck = await autoHealingEngine.performHealthCheck(deviceId);

            expect(healthCheck.status).to.equal('HEALTHY');
            expect(healthCheck.issues).to.be.empty;
        });

        it('should mark device as warning when metrics elevated', async () => {
            const deviceId = 'DEV-003';

            sandbox.stub(autoHealingEngine, 'getDeviceMetrics').resolves({
                cpu: 75,
                memory: 80,
                disk: 70,
                networkLatency: 200
            });

            const healthCheck = await autoHealingEngine.performHealthCheck(deviceId);

            expect(healthCheck.status).to.equal('WARNING');
            expect(healthCheck.issues).to.have.lengthOf.at.least(1);
        });

        it('should mark device as critical when multiple issues', async () => {
            const deviceId = 'DEV-004';

            sandbox.stub(autoHealingEngine, 'getDeviceMetrics').resolves({
                cpu: 98,
                memory: 95,
                disk: 97,
                networkLatency: 5000
            });

            const healthCheck = await autoHealingEngine.performHealthCheck(deviceId);

            expect(healthCheck.status).to.equal('CRITICAL');
            expect(healthCheck.issues).to.have.lengthOf.at.least(3);
        });
    });

    describe('Failure Pattern Recognition', () => {
        it('should identify recurring failure pattern', async () => {
            const deviceId = 'DEV-001';
            const historicalFailures = [
                { type: 'HIGH_CPU', timestamp: new Date('2025-01-01T10:00:00') },
                { type: 'HIGH_CPU', timestamp: new Date('2025-01-02T10:00:00') },
                { type: 'HIGH_CPU', timestamp: new Date('2025-01-03T10:00:00') }
            ];

            sandbox.stub(HealingLog, 'find').resolves(historicalFailures);

            const pattern = await autoHealingEngine.identifyPattern(deviceId);

            expect(pattern).to.exist;
            expect(pattern.type).to.equal('RECURRING');
            expect(pattern.frequency).to.equal('DAILY');
        });

        it('should suggest preventive measures for patterns', async () => {
            const pattern = {
                type: 'RECURRING',
                anomalyType: 'MEMORY_LEAK',
                frequency: 'DAILY',
                timeOfDay: '10:00'
            };

            const suggestions = autoHealingEngine.suggestPreventiveMeasures(pattern);

            expect(suggestions).to.be.an('array');
            expect(suggestions).to.have.lengthOf.at.least(1);
            expect(suggestions[0]).to.have.property('action');
            expect(suggestions[0]).to.have.property('description');
        });

        it('should correlate failures across multiple devices', async () => {
            const failures = [
                { deviceId: 'DEV-001', type: 'NETWORK_ISSUE', timestamp: new Date() },
                { deviceId: 'DEV-002', type: 'NETWORK_ISSUE', timestamp: new Date() },
                { deviceId: 'DEV-003', type: 'NETWORK_ISSUE', timestamp: new Date() }
            ];

            const correlation = autoHealingEngine.correlateFailures(failures);

            expect(correlation).to.have.property('isCorrelated', true);
            expect(correlation).to.have.property('likelyRootCause');
        });
    });

    describe('Recovery Strategy Execution', () => {
        it('should execute gradual recovery for critical failures', async () => {
            const deviceId = 'DEV-001';
            const failure = {
                type: 'SYSTEM_CRASH',
                severity: 'CRITICAL'
            };

            const recoverySteps = [
                { action: 'STOP_SERVICES', order: 1 },
                { action: 'CLEAR_TEMP_FILES', order: 2 },
                { action: 'RESTART_SERVICES', order: 3 },
                { action: 'VERIFY_HEALTH', order: 4 }
            ];

            sandbox.stub(autoHealingEngine, 'getRecoveryStrategy').returns(recoverySteps);
            
            const executeStub = sandbox.stub(autoHealingEngine, 'executeRecoveryStep').resolves({ success: true });

            const result = await autoHealingEngine.executeRecovery(deviceId, failure);

            expect(executeStub.callCount).to.equal(4);
            expect(result.success).to.be.true;
        });

        it('should rollback on recovery failure', async () => {
            const deviceId = 'DEV-002';
            const failure = { type: 'SERVICE_FAILURE' };

            const executeStub = sandbox.stub(autoHealingEngine, 'executeRecoveryStep')
                .onFirstCall().resolves({ success: true })
                .onSecondCall().resolves({ success: false });

            const rollbackStub = sandbox.stub(autoHealingEngine, 'rollback').resolves({ success: true });

            await autoHealingEngine.executeRecovery(deviceId, failure);

            expect(rollbackStub.calledOnce).to.be.true;
        });

        it('should notify administrators on recovery completion', async () => {
            const deviceId = 'DEV-003';
            const failure = { type: 'DISK_FULL' };

            const notifyStub = sandbox.stub(autoHealingEngine, 'notifyAdministrators').resolves();

            await autoHealingEngine.executeRecovery(deviceId, failure);

            expect(notifyStub.calledOnce).to.be.true;
        });
    });

    describe('Logging and Audit Trail', () => {
        it('should log all healing actions', async () => {
            const action = {
                deviceId: 'DEV-001',
                anomalyType: 'HIGH_CPU',
                remediationAction: 'SERVICE_RESTART',
                success: true
            };

            const saveStub = sandbox.stub(HealingLog.prototype, 'save').resolves({
                ...action,
                _id: 'log_001',
                timestamp: new Date()
            });

            await autoHealingEngine.logHealingAction(action);

            expect(saveStub.calledOnce).to.be.true;
        });

        it('should retrieve healing history for device', async () => {
            const deviceId = 'DEV-001';

            const findStub = sandbox.stub(HealingLog, 'find').resolves([
                { action: 'SERVICE_RESTART', timestamp: new Date() },
                { action: 'CACHE_CLEAR', timestamp: new Date() }
            ]);

            const history = await autoHealingEngine.getHealingHistory(deviceId);

            expect(findStub.calledWith({ deviceId })).to.be.true;
            expect(history).to.have.lengthOf(2);
        });

        it('should generate healing effectiveness report', async () => {
            const deviceId = 'DEV-001';
            const startDate = new Date('2025-01-01');
            const endDate = new Date('2025-01-31');

            const findStub = sandbox.stub(HealingLog, 'find').resolves([
                { success: true, remediationAction: 'SERVICE_RESTART' },
                { success: true, remediationAction: 'CACHE_CLEAR' },
                { success: false, remediationAction: 'NETWORK_RECONNECT' }
            ]);

            const report = await autoHealingEngine.generateEffectivenessReport(deviceId, startDate, endDate);

            expect(report).to.have.property('totalActions', 3);
            expect(report).to.have.property('successRate');
            expect(report.successRate).to.be.closeTo(66.67, 0.1);
        });
    });

    describe('Configuration and Thresholds', () => {
        it('should allow custom threshold configuration', async () => {
            const customThresholds = {
                cpu: { warning: 70, critical: 90 },
                memory: { warning: 75, critical: 90 },
                disk: { warning: 80, critical: 95 }
            };

            autoHealingEngine.setThresholds(customThresholds);

            const thresholds = autoHealingEngine.getThresholds();

            expect(thresholds.cpu.warning).to.equal(70);
            expect(thresholds.memory.critical).to.equal(90);
        });

        it('should validate threshold configurations', async () => {
            const invalidThresholds = {
                cpu: { warning: 95, critical: 80 } // Warning higher than critical
            };

            try {
                autoHealingEngine.setThresholds(invalidThresholds);
                expect.fail('Should have thrown validation error');
            } catch (error) {
                expect(error.message).to.include('Invalid threshold configuration');
            }
        });
    });

    describe('Error Handling', () => {
        it('should handle device not found gracefully', async () => {
            const deviceId = 'NON_EXISTENT';

            sandbox.stub(Device, 'findById').resolves(null);

            try {
                await autoHealingEngine.performHealthCheck(deviceId);
                expect.fail('Should have thrown device not found error');
            } catch (error) {
                expect(error.message).to.include('Device not found');
            }
        });

        it('should continue monitoring after failed remediation', async () => {
            const anomaly = {
                type: 'HIGH_CPU',
                deviceId: 'DEV-001'
            };

            sandbox.stub(autoHealingEngine, 'executeRemediation').rejects(new Error('Remediation failed'));

            try {
                await autoHealingEngine.remediate(anomaly);
            } catch (error) {
                // Should log error but continue
            }

            // Verify monitoring continues
            const isMonitoring = autoHealingEngine.isMonitoringActive('DEV-001');
            expect(isMonitoring).to.be.true;
        });
    });
});
