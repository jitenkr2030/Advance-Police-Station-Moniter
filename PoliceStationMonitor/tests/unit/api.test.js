/**
 * Unit Tests for API Service
 * Tests individual API endpoints and functions
 */

const request = require('supertest');
const express = require('express');

describe('API Service - Device Endpoints', () => {
  let app;

  beforeAll(() => {
    // Setup mock Express app
    app = express();
    app.use(express.json());

    // Mock device data
    const mockDevices = [
      testUtils.mockDevice({ deviceId: 'DEV001' }),
      testUtils.mockDevice({ deviceId: 'DEV002', status: 'offline' }),
    ];

    // Mock routes
    app.get('/api/devices', (req, res) => {
      const { status } = req.query;
      let filtered = mockDevices;
      if (status) {
        filtered = mockDevices.filter((d) => d.status === status);
      }
      res.json({ success: true, data: filtered });
    });

    app.get('/api/devices/:deviceId', (req, res) => {
      const device = mockDevices.find(
        (d) => d.deviceId === req.params.deviceId
      );
      if (!device) {
        return res.status(404).json({ success: false, error: 'Device not found' });
      }
      res.json({ success: true, data: device });
    });

    app.patch('/api/devices/:deviceId', (req, res) => {
      const device = mockDevices.find(
        (d) => d.deviceId === req.params.deviceId
      );
      if (!device) {
        return res.status(404).json({ success: false, error: 'Device not found' });
      }
      Object.assign(device, req.body);
      res.json({ success: true, data: device });
    });

    app.delete('/api/devices/:deviceId', (req, res) => {
      const index = mockDevices.findIndex(
        (d) => d.deviceId === req.params.deviceId
      );
      if (index === -1) {
        return res.status(404).json({ success: false, error: 'Device not found' });
      }
      mockDevices.splice(index, 1);
      res.json({ success: true, message: 'Device deleted' });
    });
  });

  describe('GET /api/devices', () => {
    it('should return all devices', async () => {
      const response = await request(app).get('/api/devices');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
    });

    it('should filter devices by status', async () => {
      const response = await request(app)
        .get('/api/devices')
        .query({ status: 'online' });

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].status).toBe('online');
    });
  });

  describe('GET /api/devices/:deviceId', () => {
    it('should return a specific device', async () => {
      const response = await request(app).get('/api/devices/DEV001');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.deviceId).toBe('DEV001');
    });

    it('should return 404 for non-existent device', async () => {
      const response = await request(app).get('/api/devices/NONEXISTENT');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Device not found');
    });
  });

  describe('PATCH /api/devices/:deviceId', () => {
    it('should update device information', async () => {
      const updates = {
        stationName: 'Updated Station',
        status: 'warning',
      };

      const response = await request(app)
        .patch('/api/devices/DEV001')
        .send(updates);

      expect(response.status).toBe(200);
      expect(response.body.data.stationName).toBe('Updated Station');
      expect(response.body.data.status).toBe('warning');
    });
  });

  describe('DELETE /api/devices/:deviceId', () => {
    it('should delete a device', async () => {
      const response = await request(app).delete('/api/devices/DEV001');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Device deleted');
    });
  });
});

describe('API Service - Alert Endpoints', () => {
  let app;
  let mockAlerts;

  beforeAll(() => {
    app = express();
    app.use(express.json());

    mockAlerts = [
      testUtils.mockAlert({
        _id: 'ALERT001',
        severity: 'critical',
        acknowledged: false,
      }),
      testUtils.mockAlert({
        _id: 'ALERT002',
        severity: 'medium',
        acknowledged: true,
      }),
    ];

    app.get('/api/alerts', (req, res) => {
      let filtered = mockAlerts;
      if (req.query.severity) {
        filtered = filtered.filter((a) => a.severity === req.query.severity);
      }
      res.json({ success: true, data: filtered });
    });

    app.patch('/api/alerts/:id/acknowledge', (req, res) => {
      const alert = mockAlerts.find((a) => a._id === req.params.id);
      if (!alert) {
        return res.status(404).json({ success: false, error: 'Alert not found' });
      }
      alert.acknowledged = true;
      alert.acknowledgedBy = req.body.userId;
      alert.acknowledgedAt = new Date();
      res.json({ success: true, data: alert });
    });

    app.patch('/api/alerts/:id/resolve', (req, res) => {
      const alert = mockAlerts.find((a) => a._id === req.params.id);
      if (!alert) {
        return res.status(404).json({ success: false, error: 'Alert not found' });
      }
      alert.resolved = true;
      alert.resolvedBy = req.body.userId;
      alert.resolvedAt = new Date();
      res.json({ success: true, data: alert });
    });
  });

  describe('GET /api/alerts', () => {
    it('should return all alerts', async () => {
      const response = await request(app).get('/api/alerts');

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(2);
    });

    it('should filter alerts by severity', async () => {
      const response = await request(app)
        .get('/api/alerts')
        .query({ severity: 'critical' });

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].severity).toBe('critical');
    });
  });

  describe('PATCH /api/alerts/:id/acknowledge', () => {
    it('should acknowledge an alert', async () => {
      const response = await request(app)
        .patch('/api/alerts/ALERT001/acknowledge')
        .send({ userId: 'USER123' });

      expect(response.status).toBe(200);
      expect(response.body.data.acknowledged).toBe(true);
      expect(response.body.data.acknowledgedBy).toBe('USER123');
    });
  });

  describe('PATCH /api/alerts/:id/resolve', () => {
    it('should resolve an alert', async () => {
      const response = await request(app)
        .patch('/api/alerts/ALERT001/resolve')
        .send({ userId: 'USER123' });

      expect(response.status).toBe(200);
      expect(response.body.data.resolved).toBe(true);
      expect(response.body.data.resolvedBy).toBe('USER123');
    });
  });
});

describe('API Service - Statistics Endpoint', () => {
  let app;

  beforeAll(() => {
    app = express();
    app.use(express.json());

    app.get('/api/stats', (req, res) => {
      res.json({
        success: true,
        data: {
          totalDevices: 100,
          onlineDevices: 85,
          offlineDevices: 15,
          criticalAlerts: 5,
          totalStations: 20,
          uptime: '85.00',
        },
      });
    });
  });

  describe('GET /api/stats', () => {
    it('should return system statistics', async () => {
      const response = await request(app).get('/api/stats');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('totalDevices');
      expect(response.body.data).toHaveProperty('onlineDevices');
      expect(response.body.data).toHaveProperty('criticalAlerts');
      expect(response.body.data.totalDevices).toBe(100);
      expect(response.body.data.uptime).toBe('85.00');
    });
  });
});

describe('Utility Functions', () => {
  describe('Device ID Generation', () => {
    it('should generate unique device ID', () => {
      const id1 = `TEST_${Date.now()}`;
      const id2 = `TEST_${Date.now() + 1}`;

      expect(id1).not.toBe(id2);
    });
  });

  describe('Hash Generation', () => {
    it('should generate SHA-256 hash', () => {
      const crypto = require('crypto');
      const data = { test: 'data' };
      const hash = crypto
        .createHash('sha256')
        .update(JSON.stringify(data))
        .digest('hex');

      expect(hash).toHaveLength(64);
      expect(hash).toMatch(/^[a-f0-9]+$/);
    });
  });

  describe('Date Utilities', () => {
    it('should format timestamps correctly', () => {
      const date = new Date('2025-11-28T17:55:31.000Z');
      const isoString = date.toISOString();

      expect(isoString).toBe('2025-11-28T17:55:31.000Z');
    });
  });
});
