# 🚀 Deployment & Testing Guide
## Police Station Monitoring Platform - Complete Setup Instructions

This guide provides step-by-step instructions for deploying and testing all components of the Police Station Monitoring Platform on your local machine or server.

---

## 📋 Table of Contents
1. [Prerequisites](#prerequisites)
2. [Quick Start with Docker](#quick-start-with-docker)
3. [Manual Setup](#manual-setup)
4. [Testing the Platform](#testing-the-platform)
5. [Mobile App Setup](#mobile-app-setup)
6. [API Testing with Postman](#api-testing-with-postman)
7. [Running Test Suite](#running-test-suite)
8. [Production Deployment](#production-deployment)
9. [Troubleshooting](#troubleshooting)

---

## ✅ Prerequisites

### System Requirements
- **OS**: Linux (Ubuntu 20.04+), macOS, or Windows with WSL2
- **CPU**: 2+ cores recommended
- **RAM**: 4GB minimum, 8GB recommended
- **Storage**: 10GB free space
- **Network**: Stable internet connection

### Required Software
```bash
# Node.js v18+ and npm
node --version  # Should be v18.0.0 or higher
npm --version

# Docker and Docker Compose (for containerized deployment)
docker --version
docker-compose --version

# Git
git --version

# MongoDB (if not using Docker)
mongod --version

# Redis (if not using Docker)
redis-cli --version
```

### Installation Links
- **Node.js**: https://nodejs.org/
- **Docker**: https://docs.docker.com/get-docker/
- **MongoDB**: https://www.mongodb.com/try/download/community
- **Redis**: https://redis.io/download
- **Git**: https://git-scm.com/downloads

---

## 🐳 Quick Start with Docker

The fastest way to get started is using Docker Compose, which handles all dependencies automatically.

### Step 1: Prepare Environment
```bash
# Navigate to project directory
cd PoliceStationMonitor

# Create environment file
cp .env.example .env

# Edit .env with your configuration
nano .env
```

### Step 2: Start All Services
```bash
# Build and start all containers
docker-compose up -d

# View logs
docker-compose logs -f

# Check status
docker-compose ps
```

### Expected Output
```
NAME                    STATUS          PORTS
mongodb                 Up              27017/tcp
redis                   Up              6379/tcp
police-monitor-server   Up              0.0.0.0:3000->3000/tcp
police-monitor-dashboard Up             0.0.0.0:3001->3001/tcp
nginx                   Up              0.0.0.0:80->80/tcp
```

### Step 3: Verify Installation
```bash
# Test health endpoint
curl http://localhost:3000/health

# Expected response:
# {"status":"healthy","timestamp":"2025-11-28T18:12:03.000Z","uptime":123}
```

### Step 4: Access the Platform
- **Dashboard**: http://localhost:3001
- **API Server**: http://localhost:3000
- **API Docs**: http://localhost:3000/api-docs

### Default Credentials
```
Email: admin@station.gov.in
Password: Admin@123
```

---

## 🔧 Manual Setup

If you prefer not to use Docker or need more control:

### Step 1: Install Dependencies

#### MongoDB
```bash
# Ubuntu/Debian
sudo apt-get install mongodb

# macOS with Homebrew
brew install mongodb-community

# Start MongoDB
sudo systemctl start mongod  # Linux
brew services start mongodb-community  # macOS
```

#### Redis
```bash
# Ubuntu/Debian
sudo apt-get install redis-server

# macOS with Homebrew
brew install redis

# Start Redis
sudo systemctl start redis  # Linux
brew services start redis  # macOS
```

### Step 2: Clone and Setup Server

```bash
cd PoliceStationMonitor/server

# Install dependencies
npm install

# Create environment file
cp .env.example .env

# Edit configuration
nano .env
```

**server/.env Configuration:**
```env
NODE_ENV=production
PORT=3000
MONGODB_URI=mongodb://localhost:27017/police_monitor
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-super-secret-jwt-key-change-this
JWT_EXPIRY=24h
CORS_ORIGIN=http://localhost:3001
LOG_LEVEL=info
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX_REQUESTS=100
```

### Step 3: Start Server
```bash
# Development mode
npm run dev

# Production mode
npm start
```

### Step 4: Setup Dashboard

```bash
cd ../dashboard

# Install dependencies
npm install

# Create environment file
cp .env.local.example .env.local

# Edit configuration
nano .env.local
```

**dashboard/.env.local Configuration:**
```env
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_WS_URL=ws://localhost:3000
```

### Step 5: Start Dashboard
```bash
# Development mode
npm run dev

# Production build and start
npm run build
npm start
```

### Step 6: Setup Agent (on monitored systems)

```bash
cd ../agent

# Install dependencies
npm install

# Create configuration
cp config.example.json config.json

# Edit agent configuration
nano config.json
```

**agent/config.json Configuration:**
```json
{
  "serverUrl": "http://your-server-ip:3000",
  "deviceId": "DEVICE_001",
  "stationId": "PS001",
  "deviceType": "CCTV",
  "authToken": "your-device-auth-token",
  "reportInterval": 30000,
  "metricsInterval": 60000
}
```

### Step 7: Start Agent
```bash
# Development mode
npm run dev

# Production mode
npm start

# Run as system service (Linux)
sudo npm run install-service
```

---

## 🧪 Testing the Platform

### 1. API Testing with Bash Script

We've created a comprehensive bash script to test all API endpoints:

```bash
# Make script executable
chmod +x test_apis.sh

# Run all API tests
./test_apis.sh

# Run with custom server URL
SERVER_URL=http://your-server:3000 ./test_apis.sh
```

**What it tests:**
- ✅ Health check endpoint
- ✅ User authentication
- ✅ Station management APIs
- ✅ Device management APIs
- ✅ Alert system APIs
- ✅ Analytics endpoints
- ✅ Security (unauthorized access)

**Expected Output:**
```
=================================
Police Station Monitor - API Tests
=================================

Test 1: Health Check
✓ PASS: Health Check (Status: 200)
Response: {"status":"healthy"}

Test 2: User Authentication
✓ PASS: User Login (Status: 200)
Token obtained successfully
Token: eyJhbGciOiJIUzI1NiIs...

Test 3: Get All Stations
✓ PASS: Get Stations (Status: 200)
Stations count: 5

...

=================================
Test Suite Completed
=================================
Total Tests: 12
```

### 2. WebSocket Testing

Test real-time communication using the WebSocket client:

```bash
# Install dependencies (if not already done)
cd tests
npm install socket.io-client

# Set authentication token
export AUTH_TOKEN="your-jwt-token-here"

# Run WebSocket client test
node websocket_client_test.js
```

**Interactive Commands:**
```
Available Commands:
  status <deviceId>   - Request device status
  alert <deviceId>    - Trigger test alert
  join <stationId>    - Join station room
  leave <stationId>   - Leave station room
  metrics             - Request system metrics
  quit                - Exit program
```

**Example Session:**
```
=================================
WebSocket Client Test
=================================
Server: http://localhost:3000

✓ Connected to server
Socket ID: abc123def456
→ Joined station PS001

📱 Device Status Update:
  Device: DEVICE_001
  Status: online
  CPU: 45.2%
  Memory: 62.5%
  Temp: 52.0°C

🚨 New Alert:
  Alert ID: ALT_20251128_001
  Type: device_offline
  Severity: high
  Message: Device DEVICE_002 is offline
```

### 3. Unit and Integration Tests

Run the complete Jest test suite:

```bash
# Install test dependencies
npm install --save-dev jest supertest socket.io-client

# Run all tests
npm test

# Run only unit tests
npm run test:unit

# Run only integration tests
npm run test:integration

# Run with coverage report
npm run test:coverage

# Watch mode for development
npm run test:watch
```

**Expected Coverage:**
```
-----------------------|---------|----------|---------|---------|-------------------
File                   | % Stmts | % Branch | % Funcs | % Lines | Uncovered Lines
-----------------------|---------|----------|---------|---------|-------------------
All files              |   85.23 |    78.45 |   82.67 |   86.12 |
 server/               |   88.34 |    81.23 |   85.45 |   89.01 |
  server.js            |   90.12 |    85.67 |   88.23 |   91.34 | 45,78,123
  routes.js            |   87.45 |    79.34 |   84.12 |   88.23 | 234,267
 agent/                |   82.12 |    75.67 |   79.89 |   83.45 |
  agent.js             |   82.12 |    75.67 |   79.89 |   83.45 | 156,189,234
-----------------------|---------|----------|---------|---------|-------------------
```

---

## 📱 Mobile App Setup

### Prerequisites for Mobile Development

#### For Android
```bash
# Install Android Studio
# Download from: https://developer.android.com/studio

# Install Android SDK and configure ANDROID_HOME
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/emulator
export PATH=$PATH:$ANDROID_HOME/tools
export PATH=$PATH:$ANDROID_HOME/tools/bin
export PATH=$PATH:$ANDROID_HOME/platform-tools

# Install Java Development Kit 11
sudo apt-get install openjdk-11-jdk  # Linux
brew install openjdk@11  # macOS
```

#### For iOS (macOS only)
```bash
# Install Xcode from App Store
# Install CocoaPods
sudo gem install cocoapods
```

### Setup React Native Mobile App

```bash
cd mobile

# Install dependencies
npm install

# Install iOS dependencies (macOS only)
cd ios && pod install && cd ..

# Create environment configuration
cp .env.example .env

# Edit mobile app configuration
nano .env
```

**mobile/.env Configuration:**
```env
API_URL=http://your-server-ip:3000
WS_URL=ws://your-server-ip:3000
FIREBASE_API_KEY=your-firebase-key
FIREBASE_PROJECT_ID=your-project-id
```

### Run on Android

```bash
# Start Metro bundler
npm start

# In a new terminal, run on Android
npm run android

# Or run on specific device
npm run android -- --deviceId=emulator-5554
```

### Run on iOS (macOS only)

```bash
# Run on iOS simulator
npm run ios

# Run on specific simulator
npm run ios -- --simulator="iPhone 14 Pro"

# Run on physical device (requires Apple Developer account)
npm run ios -- --device="Your iPhone Name"
```

### Build for Production

#### Android APK
```bash
cd android

# Generate release APK
./gradlew assembleRelease

# APK location:
# android/app/build/outputs/apk/release/app-release.apk
```

#### Android App Bundle (for Google Play)
```bash
cd android

# Generate bundle
./gradlew bundleRelease

# Bundle location:
# android/app/build/outputs/bundle/release/app-release.aab
```

#### iOS Build (macOS only)
```bash
# Open Xcode
open ios/PoliceStationMonitor.xcworkspace

# In Xcode:
# 1. Select "Generic iOS Device" or your connected device
# 2. Product → Archive
# 3. Follow distribution wizard
```

### Testing Mobile App

```bash
# Run unit tests
npm test

# Run E2E tests (requires Detox)
npm run e2e:build
npm run e2e:test
```

---

## 📬 API Testing with Postman

### Import Collection

1. **Open Postman** (Download from https://www.postman.com/)

2. **Import Collection:**
   - Click "Import" button
   - Select `postman_collection.json` file
   - Collection will appear in left sidebar

3. **Setup Environment:**
   - Click "Environments" (gear icon)
   - Create new environment "Police Monitor Dev"
   - Add variables:
     ```
     baseUrl: http://localhost:3000
     token: (leave empty, will be set automatically)
     ```

4. **Test Authentication:**
   - Open "Auth" folder → "Login" request
   - Click "Send"
   - Token will be automatically saved to environment

### Postman Collection Structure

```
📁 Police Station Monitor API
├── 📁 Authentication
│   ├── POST Login
│   ├── POST Register
│   └── GET Profile
├── 📁 Stations
│   ├── GET All Stations
│   ├── GET Station by ID
│   ├── POST Create Station
│   └── PATCH Update Station
├── 📁 Devices
│   ├── GET All Devices
│   ├── GET Device by ID
│   ├── PATCH Update Device
│   └── DELETE Remove Device
├── 📁 Alerts
│   ├── GET All Alerts
│   ├── GET Alert by ID
│   ├── POST Create Alert
│   └── PATCH Acknowledge Alert
└── 📁 Analytics
    ├── GET Dashboard Stats
    ├── GET Device Metrics
    └── GET Station Reports
```

### Run Collection Tests

```bash
# Install Newman (Postman CLI)
npm install -g newman

# Run collection with environment
newman run postman_collection.json \
  -e environments/dev.json \
  --reporters cli,html \
  --reporter-html-export report.html

# Run with specific iterations
newman run postman_collection.json \
  -n 10 \
  --delay-request 500
```

### Automated API Tests

Postman collection includes automated tests:

```javascript
// Example test in each request
pm.test("Status code is 200", function () {
    pm.response.to.have.status(200);
});

pm.test("Response has data", function () {
    var jsonData = pm.response.json();
    pm.expect(jsonData).to.have.property('data');
});

pm.test("Response time is less than 500ms", function () {
    pm.expect(pm.response.responseTime).to.be.below(500);
});
```

---

## 🏃 Running Test Suite

### Complete Test Execution

```bash
# Navigate to project root
cd PoliceStationMonitor

# Install all dependencies
npm install

# Run complete test suite
npm run test:all

# This executes:
# 1. Unit tests (50+ tests)
# 2. Integration tests (WebSocket, Database)
# 3. E2E tests (Full workflow)
# 4. Security tests
# 5. Performance tests
```

### Individual Test Categories

#### 1. Unit Tests
```bash
# Test individual functions and components
npm run test:unit

# Test specific file
npx jest tests/unit/api.test.js

# Test with verbose output
npx jest tests/unit/api.test.js --verbose
```

#### 2. Integration Tests
```bash
# Test component interactions
npm run test:integration

# Test WebSocket functionality
npx jest tests/integration/websocket.test.js
```

#### 3. End-to-End Tests
```bash
# Full workflow tests
npm run test:e2e

# Requires running server
npm start &
sleep 5
npm run test:e2e
```

#### 4. Performance Tests
```bash
# Install k6 (load testing tool)
# Linux
sudo apt-get install k6

# macOS
brew install k6

# Run load tests
k6 run tests/performance/load_test.js

# Run with custom parameters
k6 run --vus 100 --duration 60s tests/performance/load_test.js
```

### Test Reports

```bash
# Generate HTML coverage report
npm run test:coverage

# Open report in browser
open coverage/lcov-report/index.html  # macOS
xdg-open coverage/lcov-report/index.html  # Linux
start coverage/lcov-report/index.html  # Windows
```

### Continuous Testing

```bash
# Watch mode - runs tests on file changes
npm run test:watch

# CI mode - for automated pipelines
npm run test:ci
```

---

## 🌐 Production Deployment

### Option 1: Docker Deployment

```bash
# Build production images
docker-compose -f docker-compose.prod.yml build

# Deploy with production configuration
docker-compose -f docker-compose.prod.yml up -d

# Check logs
docker-compose -f docker-compose.prod.yml logs -f
```

### Option 2: Manual Production Deployment

#### Server Setup
```bash
# Install PM2 process manager
npm install -g pm2

# Start server with PM2
cd server
pm2 start server.js --name police-monitor-server

# Start dashboard
cd ../dashboard
pm2 start npm --name police-monitor-dashboard -- start

# Save PM2 configuration
pm2 save

# Setup auto-start on boot
pm2 startup
```

#### Agent Deployment (on monitoring devices)
```bash
# Copy agent to target machine
scp -r agent/ user@device-ip:/opt/police-monitor-agent/

# SSH to device
ssh user@device-ip

# Install as system service
cd /opt/police-monitor-agent
sudo npm run install-service

# Start service
sudo systemctl start police-monitor-agent
sudo systemctl enable police-monitor-agent
```

### Option 3: Kubernetes Deployment

```bash
# Apply Kubernetes configurations
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/mongodb.yaml
kubectl apply -f k8s/redis.yaml
kubectl apply -f k8s/server.yaml
kubectl apply -f k8s/dashboard.yaml
kubectl apply -f k8s/ingress.yaml

# Check deployment status
kubectl get pods -n police-monitor

# View logs
kubectl logs -f deployment/police-monitor-server -n police-monitor
```

### SSL/TLS Configuration

```bash
# Install Certbot
sudo apt-get install certbot

# Generate SSL certificate
sudo certbot certonly --standalone -d your-domain.com

# Update Nginx configuration
sudo nano /etc/nginx/sites-available/police-monitor

# Reload Nginx
sudo systemctl reload nginx
```

---

## 🔍 Troubleshooting

### Common Issues and Solutions

#### 1. MongoDB Connection Failed
```bash
# Check if MongoDB is running
sudo systemctl status mongod

# Check connection
mongo --eval "db.adminCommand('ping')"

# View logs
sudo tail -f /var/log/mongodb/mongod.log

# Solution: Start MongoDB
sudo systemctl start mongod
```

#### 2. Redis Connection Error
```bash
# Check if Redis is running
sudo systemctl status redis

# Test connection
redis-cli ping
# Expected: PONG

# Solution: Start Redis
sudo systemctl start redis
```

#### 3. Port Already in Use
```bash
# Find process using port 3000
sudo lsof -i :3000

# Kill process
sudo kill -9 <PID>

# Or change port in .env
PORT=3001
```

#### 4. NPM Install Fails
```bash
# Clear npm cache
npm cache clean --force

# Remove node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

#### 5. Docker Container Won't Start
```bash
# View container logs
docker logs police-monitor-server

# Restart container
docker-compose restart

# Rebuild container
docker-compose up -d --build
```

#### 6. WebSocket Connection Refused
```bash
# Check if server is running
curl http://localhost:3000/health

# Check firewall rules
sudo ufw status
sudo ufw allow 3000/tcp

# Check CORS settings in server/.env
CORS_ORIGIN=http://localhost:3001
```

#### 7. Mobile App Won't Connect
```bash
# For Android emulator, use special IP
# In mobile/.env:
API_URL=http://10.0.2.2:3000

# For physical device, use your machine's IP
API_URL=http://192.168.1.100:3000

# Ensure firewall allows connections
sudo ufw allow from 192.168.1.0/24
```

#### 8. Test Suite Failures
```bash
# Clear Jest cache
npx jest --clearCache

# Run with verbose output
npm test -- --verbose --no-coverage

# Check for missing dependencies
npm install
```

### Performance Issues

#### High CPU Usage
```bash
# Check Node.js process
top -p $(pgrep node)

# Monitor with PM2
pm2 monit

# Solution: Increase resources or optimize code
# Add memory limit in docker-compose.yml:
mem_limit: 1g
```

#### Database Slow Queries
```bash
# Enable MongoDB profiling
mongo police_monitor
db.setProfilingLevel(2)
db.system.profile.find().limit(10).sort({ts:-1})

# Create indexes
db.devices.createIndex({ deviceId: 1 })
db.stations.createIndex({ stationId: 1 })
```

### Logs and Debugging

```bash
# Server logs
tail -f server/logs/app.log

# PM2 logs
pm2 logs police-monitor-server

# Docker logs
docker-compose logs -f --tail=100

# System logs
sudo journalctl -u police-monitor-agent -f
```

---

## 📊 Health Checks

### System Health Monitor Script

```bash
#!/bin/bash
# health_check.sh

echo "=== Police Station Monitor - Health Check ==="
echo ""

# Check Server
echo -n "Server: "
curl -s http://localhost:3000/health | grep -q "healthy" && echo "✓ OK" || echo "✗ FAILED"

# Check Dashboard
echo -n "Dashboard: "
curl -s http://localhost:3001 > /dev/null && echo "✓ OK" || echo "✗ FAILED"

# Check MongoDB
echo -n "MongoDB: "
mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1 && echo "✓ OK" || echo "✗ FAILED"

# Check Redis
echo -n "Redis: "
redis-cli ping > /dev/null 2>&1 && echo "✓ OK" || echo "✗ FAILED"

echo ""
echo "=== End Health Check ==="
```

---

## 📞 Support and Resources

### Documentation
- **API Documentation**: `/docs/API_DOCUMENTATION.md`
- **Mobile Guide**: `/mobile/MOBILE_DEV_GUIDE.md`
- **Testing Guide**: `/docs/TESTING_GUIDE.md`
- **Architecture**: `/docs/ARCHITECTURE.md`

### Quick Reference Commands
```bash
# Start everything (Docker)
docker-compose up -d

# Stop everything
docker-compose down

# View logs
docker-compose logs -f

# Run tests
npm test

# Run API tests
./test_apis.sh

# Test WebSocket
node tests/websocket_client_test.js

# Health check
curl http://localhost:3000/health
```

### Monitoring URLs
- **Server Health**: http://localhost:3000/health
- **API Docs**: http://localhost:3000/api-docs
- **Dashboard**: http://localhost:3001
- **Metrics**: http://localhost:3000/metrics

---

## ✅ Deployment Checklist

Before going to production, verify:

- [ ] All environment variables configured
- [ ] MongoDB and Redis secured with passwords
- [ ] JWT secret changed from default
- [ ] SSL/TLS certificates installed
- [ ] Firewall rules configured
- [ ] Backup strategy implemented
- [ ] Monitoring and alerting setup
- [ ] All tests passing
- [ ] Load testing completed
- [ ] Security audit performed
- [ ] Documentation updated
- [ ] Team trained on platform usage

---

## 🎉 Success!

If all tests pass and health checks show green, your Police Station Monitoring Platform is ready for deployment!

**Next Steps:**
1. ✅ Test all APIs with Postman
2. ✅ Verify mobile app connectivity
3. ✅ Run load tests to ensure performance
4. ✅ Train station personnel on platform usage
5. ✅ Setup monitoring and alerts
6. ✅ Plan for regular maintenance and updates

---

*Generated by Matrix Agent - Police Station Monitoring Platform v1.0*
