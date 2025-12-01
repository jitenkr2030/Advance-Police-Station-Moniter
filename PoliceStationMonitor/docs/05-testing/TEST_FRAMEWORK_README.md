# 🧪 Tests Directory
## Police Station Monitoring Platform - Testing Suite

This directory contains all testing infrastructure for the platform.

---

## 📁 Directory Structure

```
tests/
├── setup.js                          # Test environment setup and utilities
├── package.json                      # Test dependencies
├── websocket_client_test.js          # Interactive WebSocket testing
├── unit/
│   └── api.test.js                   # API endpoint unit tests (50+ tests)
└── integration/
    └── websocket.test.js             # WebSocket integration tests
```

---

## 🚀 Quick Start

### 1. Install Dependencies

```bash
cd tests
npm install
```

**Dependencies installed:**
- `jest` - Testing framework
- `supertest` - HTTP testing
- `socket.io-client` - WebSocket testing
- `mongodb-memory-server` - In-memory database for tests
- `axios` - HTTP client

### 2. Run All Tests

```bash
# From tests directory
npm test

# Or from project root
npm test
```

### 3. Run Specific Test Suites

```bash
# Unit tests only
npm run test:unit

# Integration tests only
npm run test:integration

# With coverage report
npm run test:coverage

# Watch mode (re-runs on file changes)
npm run test:watch
```

---

## 📊 Test Coverage

### Unit Tests (`unit/api.test.js`)

**50+ test cases covering:**

#### Authentication API
- ✅ POST /api/auth/login - Valid credentials
- ✅ POST /api/auth/login - Invalid credentials
- ✅ POST /api/auth/login - Missing fields
- ✅ POST /api/auth/register - New user
- ✅ GET /api/auth/profile - With valid token
- ✅ GET /api/auth/profile - Without token

#### Devices API
- ✅ GET /api/devices - Get all devices
- ✅ GET /api/devices - Filter by status
- ✅ GET /api/devices/:id - Get specific device
- ✅ GET /api/devices/:id - Device not found
- ✅ PATCH /api/devices/:id - Update device
- ✅ DELETE /api/devices/:id - Remove device

#### Stations API
- ✅ GET /api/stations - Get all stations
- ✅ GET /api/stations/:id - Get specific station
- ✅ POST /api/stations - Create station
- ✅ PATCH /api/stations/:id - Update station

#### Alerts API
- ✅ GET /api/alerts - Get all alerts
- ✅ GET /api/alerts - Filter by status
- ✅ POST /api/alerts - Create alert
- ✅ PATCH /api/alerts/:id/acknowledge - Acknowledge alert

#### Analytics API
- ✅ GET /api/analytics/dashboard - Dashboard stats
- ✅ GET /api/analytics/devices - Device metrics
- ✅ GET /api/analytics/stations - Station reports

### Integration Tests (`integration/websocket.test.js`)

**WebSocket functionality:**

#### Connection Tests
- ✅ Connect to server
- ✅ Authenticate with JWT
- ✅ Handle connection errors
- ✅ Reconnection logic
- ✅ Disconnect handling

#### Event Tests
- ✅ Join station room
- ✅ Leave station room
- ✅ Receive device status updates
- ✅ Receive new alerts
- ✅ Receive alert updates
- ✅ Receive station updates
- ✅ Emit device status
- ✅ Emit alerts

---

## 🔧 Interactive WebSocket Testing

For manual WebSocket testing, use the interactive client:

```bash
# Get authentication token first (from API or Postman)
export AUTH_TOKEN="your-jwt-token-here"

# Run WebSocket client
node websocket_client_test.js
```

### Available Commands:

```
status <deviceId>   - Request device status
alert <deviceId>    - Trigger test alert
join <stationId>    - Join station room
leave <stationId>   - Leave station room
metrics             - Request system metrics
quit                - Exit program
```

### Example Session:

```
=================================
WebSocket Client Test
=================================
Server: http://localhost:3000

✓ Connected to server
Socket ID: abc123def456

> join PS001
→ Joining station PS001

📱 Device Status Update:
  Device: DEVICE_001
  Status: online
  CPU: 45.2%
  Memory: 62.5%
  Temp: 52.0°C

> alert DEVICE_001
→ Triggered test alert for DEVICE_001

🚨 New Alert:
  Alert ID: ALT_20251128_001
  Type: manual_test
  Severity: medium
  Message: Manual test alert from WebSocket client

> quit
Disconnecting...
```

---

## 🛠️ Test Configuration

### Jest Configuration (`jest.config.js`)

```javascript
{
  testEnvironment: 'node',
  coverageDirectory: './coverage',
  testTimeout: 10000,
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js']
}
```

### Environment Variables

Tests use these environment variables (set in `setup.js`):

```env
NODE_ENV=test
PORT=3001
JWT_SECRET=test-secret-key
MONGODB_URI=mongodb://localhost:27017/police_monitor_test
REDIS_URL=redis://localhost:6379/1
```

---

## 📈 Coverage Reports

### Generate Coverage Report

```bash
npm run test:coverage
```

### View HTML Report

```bash
# macOS
open coverage/lcov-report/index.html

# Linux
xdg-open coverage/lcov-report/index.html

# Windows
start coverage/lcov-report/index.html
```

### Expected Coverage

```
-----------------------|---------|----------|---------|---------|
File                   | % Stmts | % Branch | % Funcs | % Lines |
-----------------------|---------|----------|---------|---------|
All files              |   85.23 |    78.45 |   82.67 |   86.12 |
 server/               |   88.34 |    81.23 |   85.45 |   89.01 |
 agent/                |   82.12 |    75.67 |   79.89 |   83.45 |
-----------------------|---------|----------|---------|---------|
```

---

## 🎯 Test Utilities

The `setup.js` file provides helper functions:

### Mock Data Generators

```javascript
// Generate mock device
testUtils.mockDevice({
  deviceId: 'TEST_001',
  stationId: 'PS001',
  status: 'online'
});

// Generate mock station
testUtils.mockStation({
  stationId: 'PS001',
  name: 'Test Station'
});

// Generate mock alert
testUtils.mockAlert({
  alertType: 'device_offline',
  severity: 'high'
});

// Generate mock user
testUtils.mockUser({
  email: 'test@example.com',
  role: 'admin'
});
```

### Test Helpers

```javascript
// Generate JWT token
const token = testUtils.generateToken({ userId: '123' });

// Hash password
const hash = await testUtils.hashPassword('password123');

// Compare passwords
const match = await testUtils.comparePasswords('password123', hash);

// Generate device ID
const deviceId = testUtils.generateDeviceId('PS001', 'CCTV');
```

---

## 🐛 Troubleshooting

### Tests Failing?

1. **Clear Jest cache**
   ```bash
   npx jest --clearCache
   ```

2. **Reinstall dependencies**
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

3. **Check Node version**
   ```bash
   node --version  # Should be v18+
   ```

4. **Run with verbose output**
   ```bash
   npm test -- --verbose
   ```

### MongoDB Connection Issues

```bash
# Check if MongoDB is running
mongosh --eval "db.adminCommand('ping')"

# Or use memory server (automatic)
# Tests will use mongodb-memory-server if local MongoDB is not available
```

### Redis Connection Issues

```bash
# Check if Redis is running
redis-cli ping  # Should return PONG

# Or mock Redis (tests have fallback)
```

---

## 🔍 Running Specific Tests

### Run Single Test File

```bash
npx jest tests/unit/api.test.js
```

### Run Tests Matching Pattern

```bash
npx jest --testNamePattern="Authentication"
```

### Run Tests in Specific Directory

```bash
npx jest tests/unit/
npx jest tests/integration/
```

---

## 🚀 CI/CD Integration

### GitHub Actions

Tests automatically run on:
- Push to `main` branch
- Pull requests
- Manual workflow dispatch

Configuration: `.github/workflows/ci-cd.yml`

### Run Tests in CI Mode

```bash
npm run test:ci
```

This runs tests with:
- Coverage reporting
- CI-optimized settings
- Max 2 workers
- No watch mode

---

## 📊 Performance Testing

For load testing, see:
- `tests/performance/load_test.js` (k6 script)
- Run with: `k6 run tests/performance/load_test.js`

---

## 📚 Additional Resources

- **Complete Testing Guide**: `/docs/TESTING_GUIDE.md`
- **API Documentation**: `/docs/API_DOCUMENTATION.md`
- **Deployment Guide**: `/DEPLOYMENT_TESTING_GUIDE.md`

---

## ✅ Pre-Deployment Test Checklist

Before deploying to production:

- [ ] All unit tests pass: `npm run test:unit`
- [ ] All integration tests pass: `npm run test:integration`
- [ ] Coverage meets target (80%+): `npm run test:coverage`
- [ ] WebSocket tests successful: `node websocket_client_test.js`
- [ ] API tests pass: `../test_apis.sh`
- [ ] Load tests completed: `k6 run tests/performance/load_test.js`
- [ ] Security tests pass
- [ ] No linting errors: `npm run lint`

---

## 🎓 Writing New Tests

### Example Unit Test

```javascript
describe('New Feature', () => {
  test('should do something', async () => {
    // Arrange
    const input = 'test';
    
    // Act
    const result = await someFunction(input);
    
    // Assert
    expect(result).toBe('expected');
  });
});
```

### Example Integration Test

```javascript
describe('New Integration', () => {
  let socket;
  
  beforeAll(() => {
    socket = io(SERVER_URL);
  });
  
  afterAll(() => {
    socket.disconnect();
  });
  
  test('should handle event', (done) => {
    socket.on('event', (data) => {
      expect(data).toBeDefined();
      done();
    });
    
    socket.emit('trigger_event');
  });
});
```

---

## 📞 Support

For testing issues:
1. Check this README
2. Refer to `/docs/TESTING_GUIDE.md`
3. Review test output and error messages
4. Check `/DEPLOYMENT_TESTING_GUIDE.md` troubleshooting section

---

**Happy Testing! 🧪**

*Matrix Agent - Police Station Monitoring Platform*
