/**
 * Integration Tests for WebSocket Communication
 * Tests real-time event handling and communication
 */

const io = require('socket.io-client');
const http = require('http');
const socketIO = require('socket.io');

describe('WebSocket Integration Tests', () => {
  let server, ioServer, clientSocket, serverSocket;
  const PORT = 3002;

  beforeAll((done) => {
    // Setup test server
    server = http.createServer();
    ioServer = socketIO(server);

    server.listen(PORT, () => {
      done();
    });
  });

  afterAll((done) => {
    if (server) {
      server.close(done);
    }
  });

  beforeEach((done) => {
    // Setup client socket
    clientSocket = io(`http://localhost:${PORT}`, {
      transports: ['websocket'],
    });

    ioServer.on('connection', (socket) => {
      serverSocket = socket;
    });

    clientSocket.on('connect', () => {
      done();
    });
  });

  afterEach(() => {
    if (clientSocket && clientSocket.connected) {
      clientSocket.disconnect();
    }
  });

  describe('Agent Authentication', () => {
    it('should authenticate agent successfully', (done) => {
      const authData = {
        deviceId: 'TEST_DEVICE_001',
        stationId: 'TEST_PS001',
        authToken: 'test-token',
        deviceType: 'CCTV',
      };

      serverSocket.on('agent:auth', (data) => {
        expect(data.deviceId).toBe('TEST_DEVICE_001');
        expect(data.stationId).toBe('TEST_PS001');

        serverSocket.emit('auth:success', {
          deviceId: data.deviceId,
          status: 'authenticated',
        });
      });

      clientSocket.on('auth:success', (data) => {
        expect(data.status).toBe('authenticated');
        done();
      });

      clientSocket.emit('agent:auth', authData);
    });

    it('should handle authentication failure', (done) => {
      const authData = {
        deviceId: 'INVALID',
        stationId: 'INVALID',
        authToken: 'invalid-token',
      };

      serverSocket.on('agent:auth', (data) => {
        serverSocket.emit('auth:error', {
          message: 'Authentication failed',
        });
      });

      clientSocket.on('auth:error', (data) => {
        expect(data.message).toBe('Authentication failed');
        done();
      });

      clientSocket.emit('agent:auth', authData);
    });
  });

  describe('Metrics Update', () => {
    it('should send and receive metrics', (done) => {
      const metricsData = {
        deviceId: 'TEST_DEVICE_001',
        metrics: {
          cpuUsage: 45.2,
          memoryUsage: 62.5,
          diskUsage: 78.3,
          temperature: 52.0,
          uptime: 345600,
        },
      };

      serverSocket.on('metrics:update', (data) => {
        expect(data.deviceId).toBe('TEST_DEVICE_001');
        expect(data.metrics.cpuUsage).toBe(45.2);

        // Broadcast to all clients
        ioServer.emit('metrics:update', data);
      });

      clientSocket.on('metrics:update', (data) => {
        expect(data.metrics.cpuUsage).toBe(45.2);
        done();
      });

      clientSocket.emit('metrics:update', metricsData);
    });
  });

  describe('Event Logging', () => {
    it('should log events successfully', (done) => {
      const eventData = {
        deviceId: 'TEST_DEVICE_001',
        stationId: 'TEST_PS001',
        eventType: 'FILE_CREATED',
        severity: 'info',
        description: 'Test file created',
        hash: 'test-hash-123',
      };

      serverSocket.on('event:log', (data) => {
        expect(data.eventType).toBe('FILE_CREATED');
        expect(data.severity).toBe('info');
        done();
      });

      clientSocket.emit('event:log', eventData);
    });

    it('should broadcast critical events', (done) => {
      const criticalEvent = {
        deviceId: 'TEST_DEVICE_001',
        stationId: 'TEST_PS001',
        eventType: 'SYSTEM_FAILURE',
        severity: 'critical',
        description: 'Critical system failure',
      };

      serverSocket.on('event:log', (data) => {
        if (data.severity === 'critical') {
          ioServer.emit('event:critical', data);
        }
      });

      clientSocket.on('event:critical', (data) => {
        expect(data.severity).toBe('critical');
        expect(data.eventType).toBe('SYSTEM_FAILURE');
        done();
      });

      clientSocket.emit('event:log', criticalEvent);
    });
  });

  describe('Alert Management', () => {
    it('should create and broadcast new alerts', (done) => {
      const alertData = {
        deviceId: 'TEST_DEVICE_001',
        stationId: 'TEST_PS001',
        alertType: 'DISK_FULL',
        severity: 'critical',
        message: 'Disk almost full: 95%',
      };

      serverSocket.on('alert:create', (data) => {
        expect(data.alertType).toBe('DISK_FULL');
        ioServer.emit('alert:new', data);
      });

      clientSocket.on('alert:new', (data) => {
        expect(data.severity).toBe('critical');
        expect(data.message).toContain('Disk almost full');
        done();
      });

      clientSocket.emit('alert:create', alertData);
    });
  });

  describe('Heartbeat Mechanism', () => {
    it('should send heartbeat and receive acknowledgment', (done) => {
      const heartbeatData = {
        deviceId: 'TEST_DEVICE_001',
        timestamp: new Date(),
      };

      serverSocket.on('heartbeat', (data) => {
        expect(data.deviceId).toBe('TEST_DEVICE_001');
        serverSocket.emit('heartbeat:ack');
      });

      clientSocket.on('heartbeat:ack', () => {
        done();
      });

      clientSocket.emit('heartbeat', heartbeatData);
    });

    it('should handle multiple heartbeats', async () => {
      let ackCount = 0;

      serverSocket.on('heartbeat', (data) => {
        serverSocket.emit('heartbeat:ack');
      });

      clientSocket.on('heartbeat:ack', () => {
        ackCount++;
      });

      // Send 3 heartbeats
      for (let i = 0; i < 3; i++) {
        clientSocket.emit('heartbeat', {
          deviceId: 'TEST_DEVICE_001',
          timestamp: new Date(),
        });
        await testUtils.sleep(100);
      }

      await testUtils.sleep(500);
      expect(ackCount).toBe(3);
    });
  });

  describe('Remote Command Execution', () => {
    it('should execute remote command', (done) => {
      const commandData = {
        deviceId: 'TEST_DEVICE_001',
        command: 'systemctl status',
        args: 'nginx',
        requestId: 'REQ123',
      };

      serverSocket.on('command:execute', (data) => {
        expect(data.command).toBe('systemctl status');
        expect(data.requestId).toBe('REQ123');

        // Simulate command result
        serverSocket.emit('command:result', {
          requestId: data.requestId,
          success: true,
          output: 'nginx is running',
          error: null,
        });
      });

      clientSocket.on('command:result', (data) => {
        expect(data.success).toBe(true);
        expect(data.output).toBe('nginx is running');
        done();
      });

      clientSocket.emit('command:execute', commandData);
    });
  });

  describe('Device Status Updates', () => {
    it('should broadcast device status changes', (done) => {
      const statusData = {
        deviceId: 'TEST_DEVICE_001',
        status: 'offline',
      };

      serverSocket.on('device:status', (data) => {
        ioServer.emit('device:status', data);
      });

      clientSocket.on('device:status', (data) => {
        expect(data.deviceId).toBe('TEST_DEVICE_001');
        expect(data.status).toBe('offline');
        done();
      });

      serverSocket.emit('device:status', statusData);
    });
  });

  describe('Connection Stability', () => {
    it('should handle reconnection', async () => {
      let connectCount = 0;

      clientSocket.on('connect', () => {
        connectCount++;
      });

      // Initial connection
      expect(clientSocket.connected).toBe(true);

      // Disconnect
      clientSocket.disconnect();
      await testUtils.sleep(100);
      expect(clientSocket.connected).toBe(false);

      // Reconnect
      clientSocket.connect();
      await testUtils.sleep(500);
      expect(clientSocket.connected).toBe(true);
      expect(connectCount).toBeGreaterThan(1);
    });
  });
});

describe('Agent-Server Integration', () => {
  it('should simulate complete agent workflow', async () => {
    const server = http.createServer();
    const ioServer = socketIO(server);
    const PORT = 3003;

    await new Promise((resolve) => server.listen(PORT, resolve));

    const events = [];

    ioServer.on('connection', (socket) => {
      socket.on('agent:auth', (data) => {
        events.push('auth');
        socket.emit('auth:success', { deviceId: data.deviceId });
      });

      socket.on('metrics:update', (data) => {
        events.push('metrics');
      });

      socket.on('event:log', (data) => {
        events.push('event');
      });

      socket.on('heartbeat', (data) => {
        events.push('heartbeat');
        socket.emit('heartbeat:ack');
      });
    });

    const client = io(`http://localhost:${PORT}`, {
      transports: ['websocket'],
    });

    await new Promise((resolve) => client.on('connect', resolve));

    // Simulate agent workflow
    client.emit('agent:auth', {
      deviceId: 'AGENT001',
      stationId: 'PS001',
      authToken: 'token',
    });

    await testUtils.sleep(100);

    client.emit('metrics:update', {
      deviceId: 'AGENT001',
      metrics: { cpuUsage: 50 },
    });

    await testUtils.sleep(100);

    client.emit('event:log', {
      deviceId: 'AGENT001',
      eventType: 'SYSTEM_BOOT',
      severity: 'info',
    });

    await testUtils.sleep(100);

    client.emit('heartbeat', {
      deviceId: 'AGENT001',
    });

    await testUtils.sleep(200);

    expect(events).toContain('auth');
    expect(events).toContain('metrics');
    expect(events).toContain('event');
    expect(events).toContain('heartbeat');

    client.disconnect();
    server.close();
  });
});
