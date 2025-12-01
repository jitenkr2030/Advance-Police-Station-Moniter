# Police Station Monitoring Platform - API Documentation

**Version:** 1.0.0  
**Author:** Matrix Agent  
**Last Updated:** 2025-11-28

---

## Table of Contents

1. [Overview](#overview)
2. [Authentication](#authentication)
3. [REST API Endpoints](#rest-api-endpoints)
4. [WebSocket API](#websocket-api)
5. [Data Models](#data-models)
6. [Error Handling](#error-handling)
7. [Rate Limiting](#rate-limiting)
8. [Code Examples](#code-examples)

---

## Overview

The Police Station Monitoring Platform provides a comprehensive REST API and WebSocket-based real-time communication system for monitoring and managing devices across police stations.

### Base URLs

- **Production:** `https://api.policemonitor.gov.in`
- **Staging:** `https://staging-api.policemonitor.gov.in`
- **Development:** `http://localhost:3000`

### API Version

All API endpoints are versioned. Current version: `v1`

### Content Type

All requests and responses use JSON format:
```
Content-Type: application/json
```

---

## Authentication

### JWT-Based Authentication

The API uses JSON Web Tokens (JWT) for authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

### Obtaining a Token

**Endpoint:** `POST /api/auth/login`

**Request:**
```json
{
  "username": "officer123",
  "password": "securePassword123",
  "stationId": "PS001"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 3600,
    "user": {
      "id": "user_123",
      "username": "officer123",
      "role": "station_officer",
      "stationId": "PS001"
    }
  }
}
```

### Token Refresh

**Endpoint:** `POST /api/auth/refresh`

**Request:**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "new_jwt_token",
    "expiresIn": 3600
  }
}
```

---

## REST API Endpoints

### Health Check

Check server health and status.

**Endpoint:** `GET /health`

**Authentication:** Not required

**Response:**
```json
{
  "status": "OK",
  "timestamp": "2025-11-28T17:55:31.000Z",
  "connections": 142
}
```

---

### Devices

#### Get All Devices

Retrieve a list of all devices with optional filtering.

**Endpoint:** `GET /api/devices`

**Authentication:** Required

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| stationId | string | No | Filter by station ID |
| status | string | No | Filter by status (online/offline/warning/critical) |
| deviceType | string | No | Filter by device type (CCTV/FIR_TERMINAL/etc.) |
| page | number | No | Page number for pagination (default: 1) |
| limit | number | No | Results per page (default: 50) |

**Request Example:**
```bash
GET /api/devices?stationId=PS001&status=online&deviceType=CCTV
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "507f1f77bcf86cd799439011",
      "deviceId": "PS001_CCTV_001",
      "stationId": "PS001",
      "stationName": "City Police Station",
      "deviceType": "CCTV",
      "status": "online",
      "lastSeen": "2025-11-28T17:54:00.000Z",
      "ipAddress": "192.168.1.101",
      "macAddress": "00:1B:44:11:3A:B7",
      "location": {
        "latitude": 28.6139,
        "longitude": 77.2090,
        "address": "New Delhi, India"
      },
      "metrics": {
        "cpuUsage": 45.2,
        "memoryUsage": 62.5,
        "diskUsage": 78.3,
        "temperature": 52.0,
        "uptime": 345600
      },
      "metadata": {
        "cameraCount": 8,
        "recordingStatus": "active",
        "storageCapacity": "2TB"
      },
      "createdAt": "2025-01-15T10:00:00.000Z",
      "updatedAt": "2025-11-28T17:54:00.000Z"
    }
  ],
  "pagination": {
    "currentPage": 1,
    "totalPages": 5,
    "totalResults": 245,
    "resultsPerPage": 50
  }
}
```

---

#### Get Device by ID

Retrieve detailed information about a specific device.

**Endpoint:** `GET /api/devices/:deviceId`

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| deviceId | string | Yes | Unique device identifier |

**Request Example:**
```bash
GET /api/devices/PS001_CCTV_001
```

**Response:**
```json
{
  "success": true,
  "data": {
    "_id": "507f1f77bcf86cd799439011",
    "deviceId": "PS001_CCTV_001",
    "stationId": "PS001",
    "stationName": "City Police Station",
    "deviceType": "CCTV",
    "status": "online",
    "lastSeen": "2025-11-28T17:54:00.000Z",
    "ipAddress": "192.168.1.101",
    "macAddress": "00:1B:44:11:3A:B7",
    "location": {
      "latitude": 28.6139,
      "longitude": 77.2090,
      "address": "New Delhi, India"
    },
    "metrics": {
      "cpuUsage": 45.2,
      "memoryUsage": 62.5,
      "diskUsage": 78.3,
      "temperature": 52.0,
      "uptime": 345600
    },
    "createdAt": "2025-01-15T10:00:00.000Z",
    "updatedAt": "2025-11-28T17:54:00.000Z"
  }
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "Device not found"
}
```

---

#### Update Device

Update device information.

**Endpoint:** `PATCH /api/devices/:deviceId`

**Authentication:** Required (Admin role)

**Request Body:**
```json
{
  "stationName": "Updated Station Name",
  "location": {
    "latitude": 28.6139,
    "longitude": 77.2090,
    "address": "New Address"
  },
  "metadata": {
    "cameraCount": 10
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "_id": "507f1f77bcf86cd799439011",
    "deviceId": "PS001_CCTV_001",
    "stationName": "Updated Station Name",
    "updatedAt": "2025-11-28T17:55:31.000Z"
  }
}
```

---

#### Delete Device

Remove a device from the system.

**Endpoint:** `DELETE /api/devices/:deviceId`

**Authentication:** Required (Admin role)

**Response:**
```json
{
  "success": true,
  "message": "Device deleted successfully"
}
```

---

### Stations

#### Get All Stations

Retrieve a list of all police stations.

**Endpoint:** `GET /api/stations`

**Authentication:** Required

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| state | string | No | Filter by state |
| district | string | No | Filter by district |
| status | string | No | Filter by status (active/inactive/maintenance) |

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "507f191e810c19729de860ea",
      "stationId": "PS001",
      "name": "City Police Station",
      "district": "Central Delhi",
      "state": "Delhi",
      "pincode": "110001",
      "location": {
        "latitude": 28.6139,
        "longitude": 77.2090,
        "address": "Connaught Place, New Delhi"
      },
      "contactPerson": {
        "name": "Inspector Rajesh Kumar",
        "designation": "SHO",
        "phone": "+91-9876543210",
        "email": "sho.ps001@delhipolice.gov.in"
      },
      "deviceCount": 15,
      "onlineDevices": 13,
      "status": "active",
      "createdAt": "2025-01-01T00:00:00.000Z"
    }
  ]
}
```

---

#### Create Station

Register a new police station.

**Endpoint:** `POST /api/stations`

**Authentication:** Required (Admin role)

**Request Body:**
```json
{
  "stationId": "PS002",
  "name": "North Police Station",
  "district": "North Delhi",
  "state": "Delhi",
  "pincode": "110009",
  "location": {
    "latitude": 28.7041,
    "longitude": 77.1025,
    "address": "Model Town, Delhi"
  },
  "contactPerson": {
    "name": "Inspector Priya Sharma",
    "designation": "SHO",
    "phone": "+91-9876543211",
    "email": "sho.ps002@delhipolice.gov.in"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "_id": "507f191e810c19729de860eb",
    "stationId": "PS002",
    "name": "North Police Station",
    "status": "active",
    "createdAt": "2025-11-28T17:55:31.000Z"
  }
}
```

---

### Event Logs

#### Get Event Logs

Retrieve event logs with filtering.

**Endpoint:** `GET /api/events`

**Authentication:** Required

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| deviceId | string | No | Filter by device ID |
| stationId | string | No | Filter by station ID |
| eventType | string | No | Filter by event type |
| severity | string | No | Filter by severity (info/warning/error/critical) |
| startDate | string | No | Start date (ISO 8601) |
| endDate | string | No | End date (ISO 8601) |
| limit | number | No | Maximum results (default: 100, max: 1000) |

**Request Example:**
```bash
GET /api/events?stationId=PS001&severity=critical&limit=50
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "507f1f77bcf86cd799439012",
      "deviceId": "PS001_CCTV_001",
      "stationId": "PS001",
      "eventType": "FILE_CREATED",
      "severity": "info",
      "description": "File created: /var/cctv/recording_20251128_175500.mp4",
      "details": {
        "filePath": "/var/cctv/recording_20251128_175500.mp4",
        "fileName": "recording_20251128_175500.mp4",
        "fileSize": 524288000,
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      "userId": null,
      "hash": "a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a",
      "timestamp": "2025-11-28T17:55:00.000Z"
    }
  ]
}
```

---

### Alerts

#### Get Alerts

Retrieve alerts with filtering.

**Endpoint:** `GET /api/alerts`

**Authentication:** Required

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| stationId | string | No | Filter by station ID |
| severity | string | No | Filter by severity (low/medium/high/critical) |
| acknowledged | boolean | No | Filter by acknowledgment status |
| resolved | boolean | No | Filter by resolution status |
| startDate | string | No | Start date (ISO 8601) |
| endDate | string | No | End date (ISO 8601) |

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "507f1f77bcf86cd799439013",
      "deviceId": "PS001_DVR_001",
      "stationId": "PS001",
      "alertType": "DISK_FULL",
      "severity": "critical",
      "message": "Disk almost full: 95.5%",
      "acknowledged": false,
      "acknowledgedBy": null,
      "acknowledgedAt": null,
      "resolved": false,
      "resolvedBy": null,
      "resolvedAt": null,
      "notificationsSent": {
        "sms": true,
        "email": true,
        "whatsapp": false,
        "push": true
      },
      "createdAt": "2025-11-28T17:50:00.000Z"
    }
  ]
}
```

---

#### Acknowledge Alert

Mark an alert as acknowledged.

**Endpoint:** `PATCH /api/alerts/:id/acknowledge`

**Authentication:** Required

**Request Body:**
```json
{
  "userId": "user_123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "_id": "507f1f77bcf86cd799439013",
    "acknowledged": true,
    "acknowledgedBy": "user_123",
    "acknowledgedAt": "2025-11-28T17:55:31.000Z"
  }
}
```

---

#### Resolve Alert

Mark an alert as resolved.

**Endpoint:** `PATCH /api/alerts/:id/resolve`

**Authentication:** Required

**Request Body:**
```json
{
  "userId": "user_123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "_id": "507f1f77bcf86cd799439013",
    "resolved": true,
    "resolvedBy": "user_123",
    "resolvedAt": "2025-11-28T17:55:31.000Z"
  }
}
```

---

### Dashboard Statistics

#### Get Statistics

Retrieve overall system statistics.

**Endpoint:** `GET /api/stats`

**Authentication:** Required

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| stationId | string | No | Filter by station ID |
| startDate | string | No | Start date for time-based stats |
| endDate | string | No | End date for time-based stats |

**Response:**
```json
{
  "success": true,
  "data": {
    "totalDevices": 1250,
    "onlineDevices": 1183,
    "offlineDevices": 67,
    "criticalAlerts": 12,
    "totalStations": 85,
    "uptime": "94.64"
  }
}
```

---

## WebSocket API

### Connection

Connect to the WebSocket server using Socket.io:

```javascript
const socket = io('ws://localhost:3000', {
  transports: ['websocket'],
  auth: {
    token: 'your_jwt_token'
  }
});
```

---

### Agent Events

Events emitted by monitoring agents to the server.

#### agent:auth

Authenticate the agent with the server.

**Emit:**
```javascript
socket.emit('agent:auth', {
  deviceId: 'PS001_CCTV_001',
  stationId: 'PS001',
  authToken: 'agent_secret_token',
  deviceType: 'CCTV',
  hostname: 'cctv-dvr-01',
  platform: 'linux',
  arch: 'x64'
});
```

**Listen:**
```javascript
socket.on('auth:success', (data) => {
  console.log('Authenticated:', data);
  // { deviceId: 'PS001_CCTV_001', status: 'authenticated' }
});

socket.on('auth:error', (data) => {
  console.error('Authentication failed:', data);
  // { message: 'Authentication failed' }
});
```

---

#### metrics:update

Send device metrics to the server.

**Emit:**
```javascript
socket.emit('metrics:update', {
  deviceId: 'PS001_CCTV_001',
  metrics: {
    cpuUsage: 45.2,
    memoryUsage: 62.5,
    diskUsage: 78.3,
    temperature: 52.0,
    uptime: 345600
  },
  timestamp: new Date()
});
```

---

#### event:log

Log an event to the server.

**Emit:**
```javascript
socket.emit('event:log', {
  deviceId: 'PS001_CCTV_001',
  stationId: 'PS001',
  eventType: 'FILE_CREATED',
  severity: 'info',
  description: 'CCTV recording created',
  details: {
    filePath: '/var/cctv/recording.mp4',
    fileSize: 524288000
  },
  hash: 'sha256_hash_here',
  timestamp: new Date()
});
```

---

#### alert:create

Create a new alert.

**Emit:**
```javascript
socket.emit('alert:create', {
  deviceId: 'PS001_DVR_001',
  stationId: 'PS001',
  alertType: 'DISK_FULL',
  severity: 'critical',
  message: 'Disk almost full: 95.5%',
  createdAt: new Date()
});
```

---

#### heartbeat

Send heartbeat to maintain connection.

**Emit:**
```javascript
socket.emit('heartbeat', {
  deviceId: 'PS001_CCTV_001',
  timestamp: new Date()
});
```

**Listen:**
```javascript
socket.on('heartbeat:ack', () => {
  console.log('Heartbeat acknowledged');
});
```

---

### Dashboard Events

Events received by dashboard clients.

#### device:status

Receive device status updates.

**Listen:**
```javascript
socket.on('device:status', (data) => {
  console.log('Device status changed:', data);
  // { deviceId: 'PS001_CCTV_001', status: 'online' }
});
```

---

#### metrics:update

Receive real-time metrics updates.

**Listen:**
```javascript
socket.on('metrics:update', (data) => {
  console.log('Metrics updated:', data);
  // {
  //   deviceId: 'PS001_CCTV_001',
  //   metrics: { cpuUsage: 45.2, memoryUsage: 62.5, ... }
  // }
});
```

---

#### event:critical

Receive critical event notifications.

**Listen:**
```javascript
socket.on('event:critical', (data) => {
  console.log('Critical event:', data);
  // Alert UI, play sound, etc.
});
```

---

#### alert:new

Receive new alert notifications.

**Listen:**
```javascript
socket.on('alert:new', (data) => {
  console.log('New alert:', data);
  // { alertType: 'DISK_FULL', severity: 'critical', ... }
});
```

---

### Remote Commands

Commands sent from dashboard to agents.

#### command:execute

Execute a remote command on an agent.

**Emit (Dashboard):**
```javascript
socket.emit('command:execute', {
  deviceId: 'PS001_CCTV_001',
  command: 'systemctl status',
  args: 'nginx',
  requestId: 'req_12345'
});
```

**Listen (Agent):**
```javascript
socket.on('command:execute', async (data) => {
  // Execute command and return result
});
```

**Listen (Dashboard):**
```javascript
socket.on('command:result', (data) => {
  console.log('Command result:', data);
  // {
  //   requestId: 'req_12345',
  //   success: true,
  //   output: 'nginx is running...',
  //   error: null
  // }
});
```

---

#### file:request

Request a file from an agent.

**Emit (Dashboard):**
```javascript
socket.emit('file:request', {
  deviceId: 'PS001_CCTV_001',
  filePath: '/var/fir/fir_20251128.pdf',
  requestId: 'req_67890'
});
```

**Listen (Dashboard):**
```javascript
socket.on('file:result', (data) => {
  if (data.success) {
    const buffer = Buffer.from(data.content, 'base64');
    // Process file...
  }
});
```

---

#### config:update

Update agent configuration remotely.

**Emit (Dashboard):**
```javascript
socket.emit('config:update', {
  deviceId: 'PS001_CCTV_001',
  config: {
    metricsInterval: 30000,
    heartbeatInterval: 15000
  }
});
```

---

## Data Models

### Device

```typescript
interface Device {
  _id: ObjectId;
  deviceId: string;              // Unique device identifier
  stationId: string;             // Police station ID
  stationName?: string;          // Police station name
  deviceType: DeviceType;        // Type of device
  status: DeviceStatus;          // Current status
  lastSeen: Date;                // Last communication timestamp
  ipAddress?: string;            // IP address
  macAddress?: string;           // MAC address
  location?: {
    latitude: number;
    longitude: number;
    address: string;
  };
  metrics?: {
    cpuUsage: number;            // CPU usage percentage
    memoryUsage: number;         // Memory usage percentage
    diskUsage: number;           // Disk usage percentage
    temperature: number;         // Temperature in Celsius
    uptime: number;              // Uptime in seconds
  };
  metadata?: Record<string, any>;  // Device-specific metadata
  createdAt: Date;
  updatedAt: Date;
}

type DeviceType = 
  | 'CCTV' 
  | 'FIR_TERMINAL' 
  | 'BIOMETRIC' 
  | 'PC' 
  | 'ROUTER' 
  | 'SERVER' 
  | 'DVR' 
  | 'NVR';

type DeviceStatus = 
  | 'online' 
  | 'offline' 
  | 'warning' 
  | 'critical';
```

---

### Event Log

```typescript
interface EventLog {
  _id: ObjectId;
  deviceId: string;
  stationId: string;
  eventType: EventType;
  severity: Severity;
  description: string;
  details?: Record<string, any>;
  userId?: string;
  hash: string;                  // SHA-256 hash for tamper detection
  timestamp: Date;
}

type EventType = 
  | 'LOGIN' 
  | 'LOGOUT' 
  | 'FILE_CREATED' 
  | 'FILE_MODIFIED' 
  | 'FILE_DELETED'
  | 'USB_CONNECTED' 
  | 'USB_DISCONNECTED' 
  | 'NETWORK_CHANGE' 
  | 'SYSTEM_BOOT'
  | 'SYSTEM_SHUTDOWN' 
  | 'ALERT' 
  | 'CCTV_RECORDING' 
  | 'FIR_FILED' 
  | 'ERROR';

type Severity = 
  | 'info' 
  | 'warning' 
  | 'error' 
  | 'critical';
```

---

### Alert

```typescript
interface Alert {
  _id: ObjectId;
  deviceId?: string;
  stationId: string;
  alertType: AlertType;
  severity: AlertSeverity;
  message: string;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
  resolved: boolean;
  resolvedBy?: string;
  resolvedAt?: Date;
  notificationsSent: {
    sms: boolean;
    email: boolean;
    whatsapp: boolean;
    push: boolean;
  };
  createdAt: Date;
}

type AlertType = 
  | 'DEVICE_OFFLINE' 
  | 'HIGH_CPU' 
  | 'HIGH_MEMORY' 
  | 'DISK_FULL'
  | 'CCTV_FAILURE' 
  | 'UNAUTHORIZED_ACCESS' 
  | 'MALWARE_DETECTED'
  | 'NETWORK_ISSUE' 
  | 'HARDWARE_FAILURE';

type AlertSeverity = 
  | 'low' 
  | 'medium' 
  | 'high' 
  | 'critical';
```

---

### Station

```typescript
interface Station {
  _id: ObjectId;
  stationId: string;
  name: string;
  district?: string;
  state?: string;
  pincode?: string;
  location?: {
    latitude: number;
    longitude: number;
    address: string;
  };
  contactPerson?: {
    name: string;
    designation: string;
    phone: string;
    email: string;
  };
  deviceCount: number;
  onlineDevices: number;
  status: StationStatus;
  createdAt: Date;
}

type StationStatus = 
  | 'active' 
  | 'inactive' 
  | 'maintenance';
```

---

## Error Handling

### Error Response Format

All errors follow a consistent format:

```json
{
  "success": false,
  "error": "Error message",
  "code": "ERROR_CODE",
  "details": {}
}
```

### HTTP Status Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 429 | Too Many Requests |
| 500 | Internal Server Error |
| 503 | Service Unavailable |

### Common Error Codes

| Code | Description |
|------|-------------|
| AUTH_FAILED | Authentication failed |
| INVALID_TOKEN | Invalid or expired token |
| PERMISSION_DENIED | Insufficient permissions |
| RESOURCE_NOT_FOUND | Requested resource not found |
| VALIDATION_ERROR | Request validation failed |
| RATE_LIMIT_EXCEEDED | Too many requests |
| SERVER_ERROR | Internal server error |

---

## Rate Limiting

API endpoints are rate-limited to prevent abuse:

- **Default:** 100 requests per 15 minutes per IP
- **WebSocket:** 1000 messages per minute per connection
- **File uploads:** 10 files per hour

Rate limit headers:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1732815331
```

---

## Code Examples

### JavaScript (Node.js)

```javascript
const axios = require('axios');

// Get all devices
async function getDevices() {
  try {
    const response = await axios.get('http://localhost:3000/api/devices', {
      headers: {
        'Authorization': `Bearer ${token}`
      },
      params: {
        stationId: 'PS001',
        status: 'online'
      }
    });
    
    console.log('Devices:', response.data.data);
  } catch (error) {
    console.error('Error:', error.response.data);
  }
}
```

---

### Python

```python
import requests

# Get alerts
def get_alerts(token, station_id):
    url = 'http://localhost:3000/api/alerts'
    headers = {'Authorization': f'Bearer {token}'}
    params = {'stationId': station_id, 'severity': 'critical'}
    
    response = requests.get(url, headers=headers, params=params)
    
    if response.status_code == 200:
        alerts = response.json()['data']
        for alert in alerts:
            print(f"Alert: {alert['message']}")
    else:
        print(f"Error: {response.json()['error']}")

get_alerts('your_token_here', 'PS001')
```

---

### cURL

```bash
# Acknowledge alert
curl -X PATCH http://localhost:3000/api/alerts/507f1f77bcf86cd799439013/acknowledge \
  -H "Authorization: Bearer your_token_here" \
  -H "Content-Type: application/json" \
  -d '{"userId": "user_123"}'
```

---

### WebSocket (JavaScript)

```javascript
const io = require('socket.io-client');

const socket = io('ws://localhost:3000', {
  transports: ['websocket']
});

socket.on('connect', () => {
  console.log('Connected to server');
  
  // Authenticate
  socket.emit('agent:auth', {
    deviceId: 'PS001_CCTV_001',
    stationId: 'PS001',
    authToken: 'agent_token',
    deviceType: 'CCTV'
  });
});

socket.on('auth:success', (data) => {
  console.log('Authenticated:', data);
  
  // Send metrics every minute
  setInterval(() => {
    socket.emit('metrics:update', {
      deviceId: 'PS001_CCTV_001',
      metrics: {
        cpuUsage: Math.random() * 100,
        memoryUsage: Math.random() * 100,
        diskUsage: Math.random() * 100
      }
    });
  }, 60000);
});

socket.on('device:status', (data) => {
  console.log('Device status:', data);
});

socket.on('alert:new', (alert) => {
  console.log('New alert:', alert);
});
```

---

## Support

For API support and questions:
- **Email:** api-support@policemonitor.gov.in
- **Documentation:** https://docs.policemonitor.gov.in
- **GitHub Issues:** https://github.com/policemonitor/api/issues

---

**© 2025 Police Station Monitoring Platform. All rights reserved.**
