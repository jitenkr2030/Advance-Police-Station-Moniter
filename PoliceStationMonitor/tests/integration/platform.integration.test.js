/**
 * Integration Tests for Police Station Remote Monitoring Platform v3.0
 * 
 * Tests cover:
 * - End-to-end device registration and monitoring
 * - Evidence collection and chain of custody workflow
 * - Auto-healing with alert notifications
 * - Remote desktop session management
 * - Hardware monitoring integration
 * - Multi-service interactions
 */

const { expect } = require('chai');
const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../../../server/server-enhanced');
const Device = require('../../../server/models/Device');
const Evidence = require('../../../server/models/Evidence');
const User = require('../../../server/models/User');
const Alert = require('../../../server/models/Alert');

describe('Integration Tests - Platform v3.0', () => {
    let authToken;
    let testUser;
    let testDevice;

    before(async () => {
        // Connect to test database
        await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://localhost:27017/police_monitor_test');
        
        // Clear test data
        await Promise.all([
            Device.deleteMany({}),
            Evidence.deleteMany({}),
            User.deleteMany({}),
            Alert.deleteMany({})
        ]);

        // Create test user
        testUser = await User.create({
            username: 'test_inspector',
            email: 'inspector@test.police.gov.in',
            password: '$2a$10$testhashedpassword',
            role: 'INSPECTOR',
            badge: 'INS-001',
            station: 'Test Station',
            permissions: ['DEVICE_READ', 'DEVICE_WRITE', 'EVIDENCE_READ', 'EVIDENCE_WRITE', 'REMOTE_DESKTOP']
        });

        // Generate auth token
        authToken = jwt.sign(
            { userId: testUser._id, role: testUser.role },
            process.env.JWT_SECRET || 'test_secret',
            { expiresIn: '1h' }
        );
    });

    after(async () => {
        // Cleanup
        await Promise.all([
            Device.deleteMany({}),
            Evidence.deleteMany({}),
            User.deleteMany({}),
            Alert.deleteMany({})
        ]);
        await mongoose.connection.close();
    });

    describe('Device Lifecycle Integration', () => {
        it('should register new device and start monitoring', async () => {
            const deviceData = {
                hostname: 'TEST-STATION-PC-01',
                ipAddress: '192.168.1.100',
                macAddress: '00:11:22:33:44:55',
                stationId: 'STATION-001',
                location: 'Test Police Station',
                osInfo: {
                    platform: 'linux',
                    version: 'Ubuntu 22.04',
                    arch: 'x64'
                }
            };

            const response = await request(app)
                .post('/api/devices/register')
                .set('Authorization', `Bearer ${authToken}`)
                .send(deviceData)
                .expect(201);

            expect(response.body).to.have.property('deviceId');
            expect(response.body).to.have.property('status', 'REGISTERED');
            expect(response.body).to.have.property('agentKey');

            testDevice = response.body;

            // Verify device appears in monitoring list
            const listResponse = await request(app)
                .get('/api/devices')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(listResponse.body.devices).to.have.lengthOf(1);
            expect(listResponse.body.devices[0].hostname).to.equal(deviceData.hostname);
        });

        it('should receive and process heartbeat from device', async () => {
            const heartbeatData = {
                deviceId: testDevice.deviceId,
                metrics: {
                    cpu: 45,
                    memory: 60,
                    disk: 55,
                    network: {
                        latency: 30,
                        bandwidth: 100
                    }
                },
                services: [
                    { name: 'evidence-service', status: 'running' },
                    { name: 'monitoring-agent', status: 'running' }
                ]
            };

            const response = await request(app)
                .post('/api/devices/heartbeat')
                .set('Authorization', `Bearer ${authToken}`)
                .send(heartbeatData)
                .expect(200);

            expect(response.body).to.have.property('status', 'OK');

            // Verify metrics are stored
            const deviceResponse = await request(app)
                .get(`/api/devices/${testDevice.deviceId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(deviceResponse.body).to.have.property('metrics');
            expect(deviceResponse.body.metrics.cpu).to.equal(45);
        });

        it('should update device status on disconnection', async () => {
            // Simulate device disconnect (no heartbeat for > 5 minutes)
            const device = await Device.findOne({ deviceId: testDevice.deviceId });
            device.lastHeartbeat = new Date(Date.now() - 10 * 60 * 1000); // 10 minutes ago
            await device.save();

            // Trigger status check
            const response = await request(app)
                .get(`/api/devices/${testDevice.deviceId}/status`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(response.body).to.have.property('connectionStatus', 'DISCONNECTED');
        });
    });

    describe('Evidence Collection Workflow Integration', () => {
        it('should collect evidence from device and maintain chain of custody', async () => {
            const evidenceData = {
                deviceId: testDevice.deviceId,
                caseId: 'FIR-2025-TEST-001',
                type: 'SCREENSHOT',
                description: 'Screenshot of suspect activity',
                collectedBy: testUser._id,
                metadata: {
                    timestamp: new Date(),
                    location: 'Test Station',
                    application: 'browser'
                }
            };

            // Step 1: Initiate evidence collection
            const collectResponse = await request(app)
                .post('/api/evidence/collect')
                .set('Authorization', `Bearer ${authToken}`)
                .send(evidenceData)
                .expect(201);

            expect(collectResponse.body).to.have.property('evidenceId');
            expect(collectResponse.body).to.have.property('hash');
            expect(collectResponse.body).to.have.property('chainOfCustody');
            expect(collectResponse.body.chainOfCustody).to.have.lengthOf(1);
            expect(collectResponse.body.chainOfCustody[0].action).to.equal('COLLECTED');

            const evidenceId = collectResponse.body.evidenceId;

            // Step 2: Access evidence (adds custody entry)
            const accessResponse = await request(app)
                .get(`/api/evidence/${evidenceId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(accessResponse.body.chainOfCustody).to.have.lengthOf(2);
            expect(accessResponse.body.chainOfCustody[1].action).to.equal('ACCESSED');

            // Step 3: Verify evidence integrity
            const verifyResponse = await request(app)
                .post(`/api/evidence/${evidenceId}/verify`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(verifyResponse.body).to.have.property('isValid', true);
            expect(verifyResponse.body).to.have.property('hash');

            // Step 4: Transfer evidence (custody transfer)
            const transferResponse = await request(app)
                .post(`/api/evidence/${evidenceId}/transfer`)
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                    recipientId: testUser._id,
                    reason: 'Case analysis'
                })
                .expect(200);

            expect(transferResponse.body.chainOfCustody).to.have.lengthOf.at.least(3);
        });

        it('should search evidence by case ID', async () => {
            const caseId = 'FIR-2025-TEST-001';

            const searchResponse = await request(app)
                .get(`/api/evidence/search?caseId=${caseId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(searchResponse.body).to.be.an('array');
            expect(searchResponse.body).to.have.lengthOf.at.least(1);
            expect(searchResponse.body[0].caseId).to.equal(caseId);
        });
    });

    describe('Auto-Healing with Alert Integration', () => {
        it('should detect anomaly, trigger healing, and send alert', async () => {
            // Step 1: Send high CPU metrics
            const highCpuData = {
                deviceId: testDevice.deviceId,
                metrics: {
                    cpu: 95,
                    memory: 65,
                    disk: 60
                }
            };

            await request(app)
                .post('/api/devices/heartbeat')
                .set('Authorization', `Bearer ${authToken}`)
                .send(highCpuData)
                .expect(200);

            // Step 2: Trigger anomaly detection
            const detectionResponse = await request(app)
                .post('/api/healing/detect')
                .set('Authorization', `Bearer ${authToken}`)
                .send({ deviceId: testDevice.deviceId })
                .expect(200);

            expect(detectionResponse.body).to.have.property('anomalies');
            expect(detectionResponse.body.anomalies).to.have.lengthOf.at.least(1);

            const anomaly = detectionResponse.body.anomalies[0];
            expect(anomaly.type).to.equal('HIGH_CPU');

            // Step 3: Execute remediation
            const remediationResponse = await request(app)
                .post('/api/healing/remediate')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                    deviceId: testDevice.deviceId,
                    anomalyType: 'HIGH_CPU'
                })
                .expect(200);

            expect(remediationResponse.body).to.have.property('success');
            expect(remediationResponse.body).to.have.property('action');

            // Step 4: Verify alert was created
            const alertsResponse = await request(app)
                .get('/api/alerts')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(alertsResponse.body.alerts).to.have.lengthOf.at.least(1);
            const alert = alertsResponse.body.alerts.find(a => a.type === 'HIGH_CPU');
            expect(alert).to.exist;
            expect(alert.deviceId).to.equal(testDevice.deviceId);
        });

        it('should log healing actions in audit trail', async () => {
            const historyResponse = await request(app)
                .get(`/api/healing/history/${testDevice.deviceId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(historyResponse.body).to.be.an('array');
            expect(historyResponse.body).to.have.lengthOf.at.least(1);
            expect(historyResponse.body[0]).to.have.property('remediationAction');
            expect(historyResponse.body[0]).to.have.property('timestamp');
        });
    });

    describe('Remote Desktop Session Integration', () => {
        it('should initiate remote desktop session', async () => {
            const sessionData = {
                deviceId: testDevice.deviceId,
                quality: 'medium',
                permissions: ['VIEW', 'CONTROL']
            };

            const response = await request(app)
                .post('/api/hardware/remote-desktop/session/start')
                .set('Authorization', `Bearer ${authToken}`)
                .send(sessionData)
                .expect(200);

            expect(response.body).to.have.property('sessionId');
            expect(response.body).to.have.property('wsEndpoint');
            expect(response.body.status).to.equal('ACTIVE');
        });

        it('should capture screenshot during session', async () => {
            const response = await request(app)
                .post(`/api/hardware/remote-desktop/screenshot/${testDevice.deviceId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(response.body).to.have.property('screenshotUrl');
            expect(response.body).to.have.property('timestamp');
        });

        it('should execute remote command', async () => {
            const commandData = {
                command: 'ls -la /var/log',
                timeout: 30000
            };

            const response = await request(app)
                .post(`/api/hardware/remote-desktop/command/${testDevice.deviceId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .send(commandData)
                .expect(200);

            expect(response.body).to.have.property('output');
            expect(response.body).to.have.property('exitCode');
        });

        it('should end remote desktop session', async () => {
            // Get active sessions
            const sessionsResponse = await request(app)
                .get(`/api/hardware/remote-desktop/sessions/${testDevice.deviceId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            const sessionId = sessionsResponse.body[0]?.sessionId;

            if (sessionId) {
                const response = await request(app)
                    .post('/api/hardware/remote-desktop/session/end')
                    .set('Authorization', `Bearer ${authToken}`)
                    .send({ sessionId })
                    .expect(200);

                expect(response.body).to.have.property('status', 'ENDED');
            }
        });
    });

    describe('Hardware Monitoring Integration', () => {
        it('should retrieve BIOS information', async () => {
            const response = await request(app)
                .get(`/api/hardware/bios/info/${testDevice.deviceId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(response.body).to.have.property('manufacturer');
            expect(response.body).to.have.property('version');
            expect(response.body).to.have.property('releaseDate');
        });

        it('should detect BIOS configuration changes', async () => {
            const response = await request(app)
                .get(`/api/hardware/bios/changes/${testDevice.deviceId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(response.body).to.have.property('hasChanges');
            if (response.body.hasChanges) {
                expect(response.body).to.have.property('changes');
            }
        });

        it('should manage Intel AMT device', async () => {
            const amtConfig = {
                host: testDevice.ipAddress,
                username: 'admin',
                password: 'test_password',
                port: 16992
            };

            const response = await request(app)
                .post(`/api/hardware/amt/configure/${testDevice.deviceId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .send(amtConfig)
                .expect(200);

            expect(response.body).to.have.property('configured', true);
        });

        it('should perform remote power operation via AMT', async () => {
            const powerData = {
                action: 'restart',
                force: false
            };

            const response = await request(app)
                .post(`/api/hardware/amt/power/${testDevice.deviceId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .send(powerData)
                .expect(200);

            expect(response.body).to.have.property('status');
        });
    });

    describe('Forensics Toolkit Integration', () => {
        it('should create disk image for forensic analysis', async () => {
            const imagingData = {
                sourceDisk: '/dev/sda',
                outputPath: '/forensics/images/test_device.dd',
                compressionLevel: 6
            };

            const response = await request(app)
                .post(`/api/hardware/forensics/disk-image/${testDevice.deviceId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .send(imagingData)
                .expect(202);

            expect(response.body).to.have.property('taskId');
            expect(response.body).to.have.property('status', 'IN_PROGRESS');
        });

        it('should extract files from disk image', async () => {
            const extractionData = {
                imagePath: '/forensics/images/test_device.dd',
                fileTypes: ['jpg', 'png', 'pdf'],
                outputPath: '/forensics/extracted'
            };

            const response = await request(app)
                .post('/api/hardware/forensics/file-recovery')
                .set('Authorization', `Bearer ${authToken}`)
                .send(extractionData)
                .expect(202);

            expect(response.body).to.have.property('taskId');
        });

        it('should analyze file metadata', async () => {
            const analysisData = {
                filePath: '/forensics/extracted/suspect_document.pdf'
            };

            const response = await request(app)
                .post('/api/hardware/forensics/metadata')
                .set('Authorization', `Bearer ${authToken}`)
                .send(analysisData)
                .expect(200);

            expect(response.body).to.have.property('metadata');
        });
    });

    describe('Multi-Service Alert Flow Integration', () => {
        it('should trigger multi-channel alerts for critical issues', async () => {
            const criticalAlert = {
                deviceId: testDevice.deviceId,
                type: 'CRITICAL_FAILURE',
                severity: 'CRITICAL',
                message: 'Device system crash detected',
                channels: ['EMAIL', 'SMS', 'PUSH']
            };

            const response = await request(app)
                .post('/api/alerts/send')
                .set('Authorization', `Bearer ${authToken}`)
                .send(criticalAlert)
                .expect(201);

            expect(response.body).to.have.property('alertId');
            expect(response.body).to.have.property('sentChannels');
            expect(response.body.sentChannels).to.include('EMAIL');

            // Verify alert is stored
            const alertResponse = await request(app)
                .get(`/api/alerts/${response.body.alertId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(alertResponse.body.type).to.equal('CRITICAL_FAILURE');
            expect(alertResponse.body.severity).to.equal('CRITICAL');
        });

        it('should respect alert preferences and delivery status', async () => {
            const preferencesData = {
                userId: testUser._id,
                channels: {
                    email: { enabled: true, addresses: ['inspector@test.police.gov.in'] },
                    sms: { enabled: true, phoneNumbers: ['+919876543210'] },
                    push: { enabled: false }
                },
                schedule: {
                    quietHours: { start: '22:00', end: '06:00' },
                    daysActive: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
                }
            };

            const response = await request(app)
                .post('/api/alerts/preferences')
                .set('Authorization', `Bearer ${authToken}`)
                .send(preferencesData)
                .expect(200);

            expect(response.body).to.have.property('updated', true);
        });
    });

    describe('System Health and Monitoring Integration', () => {
        it('should provide comprehensive system health status', async () => {
            const response = await request(app)
                .get('/api/system/health')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(response.body).to.have.property('status');
            expect(response.body).to.have.property('services');
            expect(response.body.services).to.be.an('object');
            expect(response.body.services).to.have.property('database');
            expect(response.body.services).to.have.property('cache');
            expect(response.body.services).to.have.property('evidenceManager');
            expect(response.body.services).to.have.property('autoHealing');
        });

        it('should provide system metrics and statistics', async () => {
            const response = await request(app)
                .get('/api/system/metrics')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(response.body).to.have.property('totalDevices');
            expect(response.body).to.have.property('activeDevices');
            expect(response.body).to.have.property('totalEvidence');
            expect(response.body).to.have.property('totalAlerts');
            expect(response.body).to.have.property('healingActions');
        });
    });

    describe('Error Handling and Recovery Integration', () => {
        it('should handle invalid authentication gracefully', async () => {
            const response = await request(app)
                .get('/api/devices')
                .set('Authorization', 'Bearer invalid_token')
                .expect(401);

            expect(response.body).to.have.property('error');
        });

        it('should handle non-existent device requests', async () => {
            const response = await request(app)
                .get('/api/devices/NON_EXISTENT_ID')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(404);

            expect(response.body).to.have.property('error');
        });

        it('should handle concurrent evidence access properly', async () => {
            const evidenceId = (await Evidence.findOne({ caseId: 'FIR-2025-TEST-001' }))?._id;

            if (evidenceId) {
                const promises = Array(5).fill().map(() =>
                    request(app)
                        .get(`/api/evidence/${evidenceId}`)
                        .set('Authorization', `Bearer ${authToken}`)
                );

                const responses = await Promise.all(promises);

                responses.forEach(response => {
                    expect(response.status).to.equal(200);
                });
            }
        });
    });
});
