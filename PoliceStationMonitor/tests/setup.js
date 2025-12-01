/**
 * Test Setup and Configuration
 * Initializes test environment and mock data
 */

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.JWT_SECRET = 'test-secret-key';
process.env.MONGODB_URI = 'mongodb://localhost:27017/police_monitor_test';
process.env.REDIS_URL = 'redis://localhost:6379/1';

// Extend Jest timeout for integration tests
jest.setTimeout(10000);

// Global test utilities
global.testUtils = {
  // Generate mock device data
  mockDevice: (overrides = {}) => ({
    deviceId: 'TEST_DEVICE_001',
    stationId: 'TEST_PS001',
    stationName: 'Test Police Station',
    deviceType: 'CCTV',
    status: 'online',
    ipAddress: '192.168.1.100',
    macAddress: '00:1B:44:11:3A:B7',
    metrics: {
      cpuUsage: 45.2,
      memoryUsage: 62.5,
      diskUsage: 78.3,
      temperature: 52.0,
      uptime: 345600,
    },
    ...overrides,
  }),

  // Generate mock station data
  mockStation: (overrides = {}) => ({
    stationId: 'TEST_PS001',
    name: 'Test Police Station',
    district: 'Test District',
    state: 'Test State',
    pincode: '123456',
    location: {
      latitude: 28.6139,
      longitude: 77.2090,
      address: 'Test Address',
    },
    contactPerson: {
      name: 'Test Officer',
      designation: 'SHO',
      phone: '+91-9876543210',
      email: 'test@example.com',
    },
    ...overrides,
  }),

  // Generate mock alert data
  mockAlert: (overrides = {}) => ({
    deviceId: 'TEST_DEVICE_001',
    stationId: 'TEST_PS001',
    alertType: 'DISK_FULL',
    severity: 'critical',
    message: 'Test alert message',
    acknowledged: false,
    resolved: false,
    ...overrides,
  }),

  // Generate mock event log
  mockEvent: (overrides = {}) => ({
    deviceId: 'TEST_DEVICE_001',
    stationId: 'TEST_PS001',
    eventType: 'FILE_CREATED',
    severity: 'info',
    description: 'Test event',
    details: {
      filePath: '/test/file.txt',
    },
    hash: 'test-hash',
    ...overrides,
  }),

  // Sleep utility for async tests
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),

  // Generate JWT token for testing
  generateTestToken: () => 'test-jwt-token-123456',
};

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
};

// Cleanup after all tests
afterAll(async () => {
  // Close database connections, etc.
  await new Promise((resolve) => setTimeout(resolve, 500));
});
