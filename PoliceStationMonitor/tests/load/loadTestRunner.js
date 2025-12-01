/**
 * Load Testing Suite for Police Station Remote Monitoring Platform v3.0
 * 
 * Tests performance under various load conditions:
 * - Concurrent device registrations
 * - High-frequency heartbeats
 * - Simultaneous evidence uploads
 * - Multiple remote desktop sessions
 * - Alert storm handling
 * - Database query performance
 */

const artillery = require('artillery');
const { performance } = require('perf_hooks');
const axios = require('axios');
const WebSocket = require('ws');

class LoadTestRunner {
    constructor(config = {}) {
        this.baseUrl = config.baseUrl || 'http://localhost:5000';
        this.wsUrl = config.wsUrl || 'ws://localhost:5000';
        this.authToken = null;
        this.metrics = {
            requests: [],
            errors: [],
            latencies: [],
            throughput: []
        };
    }

    async setup() {
        // Authenticate and get token
        try {
            const response = await axios.post(`${this.baseUrl}/api/auth/login`, {
                username: 'load_test_user',
                password: 'test_password_123'
            });
            this.authToken = response.data.token;
            console.log('✓ Authentication successful');
        } catch (error) {
            console.error('✗ Authentication failed:', error.message);
            throw error;
        }
    }

    async runDeviceRegistrationLoad(concurrentUsers = 100, duration = 60) {
        console.log(`\n--- Device Registration Load Test ---`);
        console.log(`Concurrent Users: ${concurrentUsers}`);
        console.log(`Duration: ${duration} seconds\n`);

        const results = {
            totalRequests: 0,
            successfulRequests: 0,
            failedRequests: 0,
            averageLatency: 0,
            minLatency: Infinity,
            maxLatency: 0,
            requestsPerSecond: 0,
            errors: []
        };

        const startTime = Date.now();
        const endTime = startTime + (duration * 1000);
        const latencies = [];

        const makeRequest = async (userId) => {
            const requestStart = performance.now();
            
            try {
                const response = await axios.post(
                    `${this.baseUrl}/api/devices/register`,
                    {
                        hostname: `TEST-DEVICE-${userId}-${Date.now()}`,
                        ipAddress: `192.168.1.${Math.floor(Math.random() * 254) + 1}`,
                        macAddress: `00:11:22:33:44:${Math.floor(Math.random() * 256).toString(16).padStart(2, '0')}`,
                        stationId: `STATION-${userId % 10}`,
                        location: `Test Station ${userId % 10}`,
                        osInfo: {
                            platform: 'linux',
                            version: 'Ubuntu 22.04',
                            arch: 'x64'
                        }
                    },
                    {
                        headers: { Authorization: `Bearer ${this.authToken}` },
                        timeout: 30000
                    }
                );

                const requestEnd = performance.now();
                const latency = requestEnd - requestStart;
                latencies.push(latency);

                results.totalRequests++;
                results.successfulRequests++;
                results.minLatency = Math.min(results.minLatency, latency);
                results.maxLatency = Math.max(results.maxLatency, latency);

                return { success: true, latency };
            } catch (error) {
                results.totalRequests++;
                results.failedRequests++;
                results.errors.push({
                    userId,
                    error: error.message,
                    timestamp: new Date()
                });
                return { success: false, error: error.message };
            }
        };

        const workers = [];
        for (let i = 0; i < concurrentUsers; i++) {
            const worker = (async (userId) => {
                while (Date.now() < endTime) {
                    await makeRequest(userId);
                    await new Promise(resolve => setTimeout(resolve, Math.random() * 1000)); // Random delay 0-1s
                }
            })(i);
            workers.push(worker);
        }

        await Promise.all(workers);

        results.averageLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
        results.requestsPerSecond = results.totalRequests / duration;

        this.printResults('Device Registration', results);
        return results;
    }

    async runHeartbeatLoad(concurrentDevices = 500, duration = 60) {
        console.log(`\n--- Heartbeat Load Test ---`);
        console.log(`Concurrent Devices: ${concurrentDevices}`);
        console.log(`Duration: ${duration} seconds\n`);

        const results = {
            totalRequests: 0,
            successfulRequests: 0,
            failedRequests: 0,
            averageLatency: 0,
            minLatency: Infinity,
            maxLatency: 0,
            requestsPerSecond: 0,
            errors: []
        };

        const startTime = Date.now();
        const endTime = startTime + (duration * 1000);
        const latencies = [];

        const sendHeartbeat = async (deviceId) => {
            const requestStart = performance.now();

            try {
                const response = await axios.post(
                    `${this.baseUrl}/api/devices/heartbeat`,
                    {
                        deviceId: `DEV-${deviceId}`,
                        metrics: {
                            cpu: Math.random() * 100,
                            memory: Math.random() * 100,
                            disk: Math.random() * 100,
                            network: {
                                latency: Math.random() * 100,
                                bandwidth: Math.random() * 1000
                            }
                        },
                        services: [
                            { name: 'evidence-service', status: 'running' },
                            { name: 'monitoring-agent', status: 'running' }
                        ]
                    },
                    {
                        headers: { Authorization: `Bearer ${this.authToken}` },
                        timeout: 10000
                    }
                );

                const requestEnd = performance.now();
                const latency = requestEnd - requestStart;
                latencies.push(latency);

                results.totalRequests++;
                results.successfulRequests++;
                results.minLatency = Math.min(results.minLatency, latency);
                results.maxLatency = Math.max(results.maxLatency, latency);

                return { success: true, latency };
            } catch (error) {
                results.totalRequests++;
                results.failedRequests++;
                results.errors.push({
                    deviceId,
                    error: error.message,
                    timestamp: new Date()
                });
                return { success: false, error: error.message };
            }
        };

        const workers = [];
        for (let i = 0; i < concurrentDevices; i++) {
            const worker = (async (deviceId) => {
                while (Date.now() < endTime) {
                    await sendHeartbeat(deviceId);
                    await new Promise(resolve => setTimeout(resolve, 5000)); // Every 5 seconds
                }
            })(i);
            workers.push(worker);
        }

        await Promise.all(workers);

        results.averageLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
        results.requestsPerSecond = results.totalRequests / duration;

        this.printResults('Heartbeat', results);
        return results;
    }

    async runEvidenceUploadLoad(concurrentUploads = 50, duration = 60) {
        console.log(`\n--- Evidence Upload Load Test ---`);
        console.log(`Concurrent Uploads: ${concurrentUploads}`);
        console.log(`Duration: ${duration} seconds\n`);

        const results = {
            totalRequests: 0,
            successfulRequests: 0,
            failedRequests: 0,
            averageLatency: 0,
            minLatency: Infinity,
            maxLatency: 0,
            requestsPerSecond: 0,
            totalDataTransferred: 0,
            errors: []
        };

        const startTime = Date.now();
        const endTime = startTime + (duration * 1000);
        const latencies = [];

        const uploadEvidence = async (uploadId) => {
            const requestStart = performance.now();
            const fileSize = Math.floor(Math.random() * 5000000) + 100000; // 100KB - 5MB

            try {
                const response = await axios.post(
                    `${this.baseUrl}/api/evidence/collect`,
                    {
                        deviceId: `DEV-${uploadId % 100}`,
                        caseId: `FIR-2025-${Math.floor(uploadId / 10).toString().padStart(6, '0')}`,
                        type: ['SCREENSHOT', 'LOG', 'NETWORK_CAPTURE'][Math.floor(Math.random() * 3)],
                        description: `Evidence upload ${uploadId}`,
                        fileSize: fileSize,
                        metadata: {
                            timestamp: new Date(),
                            location: `Station-${uploadId % 10}`,
                            application: 'test-app'
                        }
                    },
                    {
                        headers: { Authorization: `Bearer ${this.authToken}` },
                        timeout: 60000
                    }
                );

                const requestEnd = performance.now();
                const latency = requestEnd - requestStart;
                latencies.push(latency);

                results.totalRequests++;
                results.successfulRequests++;
                results.totalDataTransferred += fileSize;
                results.minLatency = Math.min(results.minLatency, latency);
                results.maxLatency = Math.max(results.maxLatency, latency);

                return { success: true, latency };
            } catch (error) {
                results.totalRequests++;
                results.failedRequests++;
                results.errors.push({
                    uploadId,
                    error: error.message,
                    timestamp: new Date()
                });
                return { success: false, error: error.message };
            }
        };

        const workers = [];
        for (let i = 0; i < concurrentUploads; i++) {
            const worker = (async (uploadId) => {
                while (Date.now() < endTime) {
                    await uploadEvidence(uploadId);
                    await new Promise(resolve => setTimeout(resolve, Math.random() * 5000)); // Random delay 0-5s
                }
            })(i);
            workers.push(worker);
        }

        await Promise.all(workers);

        results.averageLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
        results.requestsPerSecond = results.totalRequests / duration;
        results.mbPerSecond = (results.totalDataTransferred / 1024 / 1024) / duration;

        this.printResults('Evidence Upload', results);
        console.log(`Total Data Transferred: ${(results.totalDataTransferred / 1024 / 1024).toFixed(2)} MB`);
        console.log(`Data Transfer Rate: ${results.mbPerSecond.toFixed(2)} MB/s`);
        
        return results;
    }

    async runWebSocketLoad(concurrentConnections = 200, duration = 60) {
        console.log(`\n--- WebSocket Connection Load Test ---`);
        console.log(`Concurrent Connections: ${concurrentConnections}`);
        console.log(`Duration: ${duration} seconds\n`);

        const results = {
            totalConnections: 0,
            successfulConnections: 0,
            failedConnections: 0,
            messagesReceived: 0,
            messagesSent: 0,
            averageLatency: 0,
            errors: []
        };

        const startTime = Date.now();
        const endTime = startTime + (duration * 1000);
        const latencies = [];

        const createConnection = async (connId) => {
            return new Promise((resolve, reject) => {
                try {
                    const ws = new WebSocket(`${this.wsUrl}/ws/devices/${connId}`, {
                        headers: { Authorization: `Bearer ${this.authToken}` }
                    });

                    ws.on('open', () => {
                        results.totalConnections++;
                        results.successfulConnections++;

                        const interval = setInterval(() => {
                            if (Date.now() >= endTime) {
                                clearInterval(interval);
                                ws.close();
                                resolve();
                            } else {
                                const sendTime = Date.now();
                                ws.send(JSON.stringify({
                                    type: 'heartbeat',
                                    timestamp: sendTime
                                }));
                                results.messagesSent++;
                            }
                        }, 5000);
                    });

                    ws.on('message', (data) => {
                        results.messagesReceived++;
                        const receiveTime = Date.now();
                        try {
                            const msg = JSON.parse(data);
                            if (msg.timestamp) {
                                const latency = receiveTime - msg.timestamp;
                                latencies.push(latency);
                            }
                        } catch (e) {
                            // Ignore parse errors
                        }
                    });

                    ws.on('error', (error) => {
                        results.totalConnections++;
                        results.failedConnections++;
                        results.errors.push({
                            connId,
                            error: error.message,
                            timestamp: new Date()
                        });
                        reject(error);
                    });

                    ws.on('close', () => {
                        resolve();
                    });
                } catch (error) {
                    results.totalConnections++;
                    results.failedConnections++;
                    results.errors.push({
                        connId,
                        error: error.message,
                        timestamp: new Date()
                    });
                    reject(error);
                }
            });
        };

        const workers = [];
        for (let i = 0; i < concurrentConnections; i++) {
            workers.push(createConnection(i));
        }

        await Promise.allSettled(workers);

        if (latencies.length > 0) {
            results.averageLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
        }

        this.printResults('WebSocket Connection', results);
        console.log(`Messages Sent: ${results.messagesSent}`);
        console.log(`Messages Received: ${results.messagesReceived}`);
        
        return results;
    }

    async runDatabaseQueryLoad(concurrentQueries = 100, duration = 60) {
        console.log(`\n--- Database Query Load Test ---`);
        console.log(`Concurrent Queries: ${concurrentQueries}`);
        console.log(`Duration: ${duration} seconds\n`);

        const results = {
            totalQueries: 0,
            successfulQueries: 0,
            failedQueries: 0,
            averageLatency: 0,
            minLatency: Infinity,
            maxLatency: 0,
            queriesPerSecond: 0,
            errors: []
        };

        const startTime = Date.now();
        const endTime = startTime + (duration * 1000);
        const latencies = [];

        const queries = [
            { endpoint: '/api/devices', method: 'GET' },
            { endpoint: '/api/evidence/search?caseId=FIR-2025-001', method: 'GET' },
            { endpoint: '/api/alerts', method: 'GET' },
            { endpoint: '/api/healing/history/DEV-001', method: 'GET' },
            { endpoint: '/api/system/metrics', method: 'GET' }
        ];

        const executeQuery = async (queryId) => {
            const requestStart = performance.now();
            const query = queries[queryId % queries.length];

            try {
                const response = await axios({
                    method: query.method,
                    url: `${this.baseUrl}${query.endpoint}`,
                    headers: { Authorization: `Bearer ${this.authToken}` },
                    timeout: 10000
                });

                const requestEnd = performance.now();
                const latency = requestEnd - requestStart;
                latencies.push(latency);

                results.totalQueries++;
                results.successfulQueries++;
                results.minLatency = Math.min(results.minLatency, latency);
                results.maxLatency = Math.max(results.maxLatency, latency);

                return { success: true, latency };
            } catch (error) {
                results.totalQueries++;
                results.failedQueries++;
                results.errors.push({
                    queryId,
                    endpoint: query.endpoint,
                    error: error.message,
                    timestamp: new Date()
                });
                return { success: false, error: error.message };
            }
        };

        const workers = [];
        for (let i = 0; i < concurrentQueries; i++) {
            const worker = (async (queryId) => {
                while (Date.now() < endTime) {
                    await executeQuery(queryId);
                    await new Promise(resolve => setTimeout(resolve, Math.random() * 500)); // Random delay 0-500ms
                }
            })(i);
            workers.push(worker);
        }

        await Promise.all(workers);

        results.averageLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
        results.queriesPerSecond = results.totalQueries / duration;

        this.printResults('Database Query', results);
        return results;
    }

    printResults(testName, results) {
        console.log(`\n=== ${testName} Results ===`);
        console.log(`Total Requests/Queries: ${results.totalRequests || results.totalQueries || results.totalConnections}`);
        console.log(`Successful: ${results.successfulRequests || results.successfulQueries || results.successfulConnections}`);
        console.log(`Failed: ${results.failedRequests || results.failedQueries || results.failedConnections}`);
        console.log(`Success Rate: ${((results.successfulRequests || results.successfulQueries || results.successfulConnections) / (results.totalRequests || results.totalQueries || results.totalConnections) * 100).toFixed(2)}%`);
        
        if (results.averageLatency !== undefined && results.averageLatency !== Infinity) {
            console.log(`\nLatency Statistics:`);
            console.log(`  Average: ${results.averageLatency.toFixed(2)} ms`);
            console.log(`  Min: ${results.minLatency !== Infinity ? results.minLatency.toFixed(2) : 'N/A'} ms`);
            console.log(`  Max: ${results.maxLatency.toFixed(2)} ms`);
        }
        
        if (results.requestsPerSecond || results.queriesPerSecond) {
            console.log(`\nThroughput: ${(results.requestsPerSecond || results.queriesPerSecond).toFixed(2)} req/s`);
        }
        
        if (results.errors.length > 0) {
            console.log(`\nErrors (showing first 5):`);
            results.errors.slice(0, 5).forEach((err, idx) => {
                console.log(`  ${idx + 1}. ${err.error}`);
            });
        }
        console.log(`==============================\n`);
    }

    async runFullLoadTestSuite() {
        console.log('\n╔═══════════════════════════════════════════════════════════╗');
        console.log('║   Police Station Remote Monitoring Platform v3.0         ║');
        console.log('║           Load Testing Suite                              ║');
        console.log('╚═══════════════════════════════════════════════════════════╝\n');

        await this.setup();

        const allResults = {};

        // Run all load tests
        allResults.deviceRegistration = await this.runDeviceRegistrationLoad(100, 60);
        allResults.heartbeat = await this.runHeartbeatLoad(500, 60);
        allResults.evidenceUpload = await this.runEvidenceUploadLoad(50, 60);
        allResults.webSocket = await this.runWebSocketLoad(200, 60);
        allResults.databaseQuery = await this.runDatabaseQueryLoad(100, 60);

        // Generate summary report
        this.generateSummaryReport(allResults);

        return allResults;
    }

    generateSummaryReport(allResults) {
        console.log('\n╔═══════════════════════════════════════════════════════════╗');
        console.log('║              Load Testing Summary Report                  ║');
        console.log('╚═══════════════════════════════════════════════════════════╝\n');

        const summary = {
            totalRequests: 0,
            totalSuccessful: 0,
            totalFailed: 0,
            overallSuccessRate: 0,
            averageLatency: 0
        };

        Object.entries(allResults).forEach(([testName, results]) => {
            summary.totalRequests += results.totalRequests || results.totalQueries || results.totalConnections || 0;
            summary.totalSuccessful += results.successfulRequests || results.successfulQueries || results.successfulConnections || 0;
            summary.totalFailed += results.failedRequests || results.failedQueries || results.failedConnections || 0;
        });

        summary.overallSuccessRate = (summary.totalSuccessful / summary.totalRequests * 100).toFixed(2);

        console.log(`Total Operations: ${summary.totalRequests}`);
        console.log(`Successful: ${summary.totalSuccessful} (${summary.overallSuccessRate}%)`);
        console.log(`Failed: ${summary.totalFailed} (${(100 - summary.overallSuccessRate).toFixed(2)}%)`);

        console.log('\n--- Performance Assessment ---');
        if (summary.overallSuccessRate >= 99.5) {
            console.log('✓ EXCELLENT: System handles load exceptionally well');
        } else if (summary.overallSuccessRate >= 95) {
            console.log('✓ GOOD: System performs well under load');
        } else if (summary.overallSuccessRate >= 90) {
            console.log('⚠ WARNING: Some performance degradation detected');
        } else {
            console.log('✗ CRITICAL: Significant performance issues detected');
        }

        console.log('\n--- Recommendations ---');
        if (allResults.heartbeat.failedRequests > allResults.heartbeat.totalRequests * 0.05) {
            console.log('• Consider optimizing heartbeat processing');
        }
        if (allResults.evidenceUpload.averageLatency > 5000) {
            console.log('• Evidence upload latency is high - consider CDN or caching');
        }
        if (allResults.databaseQuery.queriesPerSecond < 50) {
            console.log('• Database query performance needs optimization');
        }
        if (allResults.webSocket.failedConnections > allResults.webSocket.totalConnections * 0.05) {
            console.log('• WebSocket connection stability needs improvement');
        }

        console.log('\n══════════════════════════════════════════════════════════════\n');
    }
}

// Export for use in test scripts
module.exports = LoadTestRunner;

// Run if executed directly
if (require.main === module) {
    const runner = new LoadTestRunner({
        baseUrl: process.env.TEST_BASE_URL || 'http://localhost:5000',
        wsUrl: process.env.TEST_WS_URL || 'ws://localhost:5000'
    });

    runner.runFullLoadTestSuite()
        .then(() => {
            console.log('Load testing completed successfully');
            process.exit(0);
        })
        .catch((error) => {
            console.error('Load testing failed:', error);
            process.exit(1);
        });
}
