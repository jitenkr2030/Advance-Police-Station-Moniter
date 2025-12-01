# Testing Guide

## Overview

This comprehensive testing guide covers all testing strategies, tools, and best practices for the Police Station Monitoring Platform. The platform uses Jest for unit and integration tests, Supertest for API testing, and follows Test-Driven Development (TDD) principles.

---

## Table of Contents

1. [Testing Strategy](#testing-strategy)
2. [Setup and Installation](#setup-and-installation)
3. [Unit Tests](#unit-tests)
4. [Integration Tests](#integration-tests)
5. [End-to-End Tests](#end-to-end-tests)
6. [Mobile App Testing](#mobile-app-testing)
7. [Load Testing](#load-testing)
8. [Security Testing](#security-testing)
9. [Continuous Integration](#continuous-integration)
10. [Best Practices](#best-practices)

---

## Testing Strategy

### Testing Pyramid

```
       /\
      /E2E\         - End-to-End Tests (10%)
     /------\
    /Integr.\      - Integration Tests (30%)
   /----------\
  /   Unit     \   - Unit Tests (60%)
 /--------------\
```

### Test Coverage Goals

- **Unit Tests:** 80%+ coverage
- **Integration Tests:** Key workflows covered
- **E2E Tests:** Critical user journeys
- **API Tests:** All endpoints tested

---

## Setup and Installation

### Install Test Dependencies

```bash
cd tests
npm install
```

### Required Packages

- **jest:** Test framework
- **supertest:** HTTP assertions
- **socket.io-client:** WebSocket testing
- **mongodb-memory-server:** In-memory MongoDB for testing

### Test Configuration

The test suite is configured in `tests/package.json`:

```json
{
  "jest": {
    "testEnvironment": "node",
    "coverageDirectory": "./coverage",
    "testMatch": ["**/tests/**/*.test.js"],
    "setupFilesAfterEnv": ["<rootDir>/tests/setup.js"]
  }
}
```

---

## Unit Tests

Unit tests focus on testing individual functions and components in isolation.

### Running Unit Tests

```bash
cd tests
npm run test:unit
```

### Example Unit Test

```javascript
describe('Device ID Generation', () => {
  it('should generate unique device ID', () => {
    const id1 = generateDeviceId('PS001');
    const id2 = generateDeviceId('PS002');
    
    expect(id1).not.toBe(id2);
    expect(id1).toContain('PS001');
  });

  it('should include MAC address in device ID', () => {
    const id = generateDeviceId('PS001');
    
    expect(id).toMatch(/^PS001_[a-f0-9]{12}$/);
  });
});
```

### API Endpoint Tests

```javascript
describe('GET /api/devices', () => {
  it('should return all devices', async () => {
    const response = await request(app).get('/api/devices');
    
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data)).toBe(true);
  });

  it('should filter devices by status', async () => {
    const response = await request(app)
      .get('/api/devices')
      .query({ status: 'online' });
    
    expect(response.body.data.every(d => d.status === 'online')).toBe(true);
  });
});
```

### Utility Function Tests

```javascript
describe('Hash Generation', () => {
  it('should generate SHA-256 hash', () => {
    const data = { test: 'data' };
    const hash = hashData(data);
    
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[a-f0-9]+$/);
  });

  it('should generate same hash for same data', () => {
    const data = { test: 'data' };
    const hash1 = hashData(data);
    const hash2 = hashData(data);
    
    expect(hash1).toBe(hash2);
  });
});
```

---

## Integration Tests

Integration tests verify that different components work together correctly.

### Running Integration Tests

```bash
cd tests
npm run test:integration
```

### WebSocket Integration Tests

```javascript
describe('Agent-Server Communication', () => {
  let server, client;
  
  beforeAll(async () => {
    server = await startTestServer();
    client = io('http://localhost:3002');
  });
  
  afterAll(async () => {
    client.disconnect();
    await server.close();
  });
  
  it('should authenticate agent', (done) => {
    client.emit('agent:auth', {
      deviceId: 'TEST001',
      stationId: 'PS001',
      authToken: 'test-token'
    });
    
    client.on('auth:success', (data) => {
      expect(data.status).toBe('authenticated');
      done();
    });
  });
  
  it('should receive metrics updates', (done) => {
    client.emit('metrics:update', {
      deviceId: 'TEST001',
      metrics: { cpuUsage: 50 }
    });
    
    server.on('metrics:update', (data) => {
      expect(data.metrics.cpuUsage).toBe(50);
      done();
    });
  });
});
```

### Database Integration Tests

```javascript
describe('Device CRUD Operations', () => {
  beforeAll(async () => {
    await mongoose.connect(MONGODB_TEST_URI);
  });
  
  afterAll(async () => {
    await mongoose.connection.close();
  });
  
  beforeEach(async () => {
    await Device.deleteMany({});
  });
  
  it('should create a new device', async () => {
    const device = await Device.create({
      deviceId: 'TEST001',
      stationId: 'PS001',
      deviceType: 'CCTV',
      status: 'online'
    });
    
    expect(device.deviceId).toBe('TEST001');
    expect(device.status).toBe('online');
  });
  
  it('should update device metrics', async () => {
    const device = await Device.create({
      deviceId: 'TEST001',
      stationId: 'PS001',
      deviceType: 'CCTV'
    });
    
    device.metrics = { cpuUsage: 75 };
    await device.save();
    
    const updated = await Device.findOne({ deviceId: 'TEST001' });
    expect(updated.metrics.cpuUsage).toBe(75);
  });
});
```

---

## End-to-End Tests

E2E tests simulate real user scenarios from start to finish.

### Running E2E Tests

```bash
cd tests
npm run test:e2e
```

### Example E2E Test

```javascript
describe('Complete Monitoring Workflow', () => {
  it('should complete agent lifecycle', async () => {
    // 1. Agent connects
    const agent = io('http://localhost:3000');
    await waitForConnection(agent);
    
    // 2. Agent authenticates
    agent.emit('agent:auth', testAuthData);
    await waitForEvent(agent, 'auth:success');
    
    // 3. Agent sends metrics
    agent.emit('metrics:update', testMetrics);
    
    // 4. Dashboard receives update
    const dashboard = io('http://localhost:3000');
    const metrics = await waitForEvent(dashboard, 'metrics:update');
    expect(metrics.deviceId).toBe(testAuthData.deviceId);
    
    // 5. Alert is created
    agent.emit('alert:create', testAlert);
    const alert = await waitForEvent(dashboard, 'alert:new');
    expect(alert.severity).toBe('critical');
    
    // 6. Clean up
    agent.disconnect();
    dashboard.disconnect();
  });
});
```

---

## Mobile App Testing

### React Native Testing

```bash
cd mobile
npm test
```

### Component Tests

```javascript
import { render, fireEvent } from '@testing-library/react-native';
import LoginScreen from '../src/screens/LoginScreen';

describe('LoginScreen', () => {
  it('should render login form', () => {
    const { getByPlaceholderText } = render(<LoginScreen />);
    
    expect(getByPlaceholderText('Username')).toBeTruthy();
    expect(getByPlaceholderText('Password')).toBeTruthy();
    expect(getByPlaceholderText('Station ID')).toBeTruthy();
  });
  
  it('should handle login submission', () => {
    const { getByText, getByPlaceholderText } = render(<LoginScreen />);
    
    fireEvent.changeText(getByPlaceholderText('Username'), 'officer123');
    fireEvent.changeText(getByPlaceholderText('Password'), 'password');
    fireEvent.press(getByText('Login'));
    
    // Assert login was called
  });
});
```

### Service Tests

```javascript
import ApiService from '../src/services/ApiService';
import MockAdapter from 'axios-mock-adapter';

describe('ApiService', () => {
  let mock;
  
  beforeAll(() => {
    mock = new MockAdapter(ApiService.client);
  });
  
  afterEach(() => {
    mock.reset();
  });
  
  it('should fetch devices', async () => {
    const devices = [{ deviceId: 'DEV001' }];
    mock.onGet('/devices').reply(200, { success: true, data: devices });
    
    const response = await ApiService.getDevices();
    expect(response.data).toEqual(devices);
  });
});
```

---

## Load Testing

### Using k6 for Load Testing

Install k6:
```bash
# macOS
brew install k6

# Ubuntu/Debian
sudo apt-key adv --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6
```

### Load Test Script

Create `tests/performance/load-test.js`:

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export let options = {
  stages: [
    { duration: '2m', target: 100 }, // Ramp up to 100 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 200 }, // Ramp up to 200 users
    { duration: '5m', target: 200 }, // Stay at 200 users
    { duration: '2m', target: 0 },   // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% requests under 500ms
    http_req_failed: ['rate<0.01'],   // Less than 1% failed requests
  },
};

export default function () {
  // Test device listing
  let response = http.get('http://localhost:3000/api/devices');
  check(response, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500,
  });
  
  sleep(1);
  
  // Test stats endpoint
  response = http.get('http://localhost:3000/api/stats');
  check(response, {
    'stats status is 200': (r) => r.status === 200,
  });
  
  sleep(1);
}
```

Run load test:
```bash
k6 run tests/performance/load-test.js
```

---

## Security Testing

### Static Analysis

```bash
# Install ESLint security plugin
npm install --save-dev eslint-plugin-security

# Run security scan
npm run lint
```

### Dependency Scanning

```bash
# Check for vulnerabilities
npm audit

# Fix vulnerabilities
npm audit fix
```

### Docker Image Scanning

```bash
# Scan with Trivy
trivy image police-monitor-server:latest
```

---

## Continuous Integration

### GitHub Actions Workflow

The CI/CD pipeline automatically runs tests on every commit:

```yaml
# .github/workflows/ci-cd.yml
name: CI/CD Pipeline

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: npm ci
      - run: npm test
      - run: npm run test:coverage
```

---

## Best Practices

### 1. Test Naming

```javascript
// Good
it('should return 404 when device not found', async () => {});

// Bad
it('test device', async () => {});
```

### 2. Test Isolation

```javascript
// Clean up after each test
afterEach(async () => {
  await Device.deleteMany({});
  await Alert.deleteMany({});
});
```

### 3. Mock External Dependencies

```javascript
jest.mock('../services/NotificationService');

NotificationService.sendSMS.mockResolvedValue({ success: true });
```

### 4. Use Test Factories

```javascript
function createTestDevice(overrides = {}) {
  return {
    deviceId: 'TEST001',
    stationId: 'PS001',
    deviceType: 'CCTV',
    status: 'online',
    ...overrides
  };
}
```

### 5. Async Testing

```javascript
// Use async/await
it('should create device', async () => {
  const device = await Device.create(testData);
  expect(device).toBeDefined();
});

// Or use done callback
it('should emit event', (done) => {
  socket.on('event', (data) => {
    expect(data).toBeDefined();
    done();
  });
});
```

---

## Test Coverage

### Generate Coverage Report

```bash
npm run test:coverage
```

### View Coverage

```bash
open coverage/lcov-report/index.html
```

### Coverage Goals

- **Statements:** 80%+
- **Branches:** 75%+
- **Functions:** 80%+
- **Lines:** 80%+

---

## Troubleshooting

### Common Issues

**Issue:** Tests timeout

**Solution:**
```javascript
jest.setTimeout(10000); // Increase timeout
```

**Issue:** Port already in use

**Solution:**
```javascript
// Use random port
const PORT = Math.floor(Math.random() * 10000) + 3000;
```

**Issue:** MongoDB connection fails

**Solution:**
```bash
# Use MongoDB Memory Server
npm install --save-dev mongodb-memory-server
```

---

## Resources

- **Jest Documentation:** https://jestjs.io/docs/getting-started
- **Supertest Documentation:** https://github.com/visionmedia/supertest
- **k6 Documentation:** https://k6.io/docs/
- **Testing Best Practices:** https://testingjavascript.com/

---

**© 2025 Police Station Monitoring Platform. All rights reserved.**
