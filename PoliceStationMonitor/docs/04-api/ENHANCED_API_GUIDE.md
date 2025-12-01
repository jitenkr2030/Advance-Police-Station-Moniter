# Enhanced Features API Documentation v2.0

**Police Station Monitoring Platform - Enhanced Features**

This document covers the NEW API endpoints introduced in version 2.0:
- Evidence Management
- Auto-Healing System
- Multi-Channel Alerts

For general API documentation, see [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)

---

## Table of Contents

1. [Evidence Management APIs](#evidence-management-apis)
2. [Auto-Healing APIs](#auto-healing-apis)
3. [Alert Management APIs](#alert-management-apis)
4. [WebSocket Events (Enhanced)](#websocket-events-enhanced)
5. [Quick Start Examples](#quick-start-examples)

---

## EVIDENCE MANAGEMENT APIs

### Upload Evidence

**POST** `/api/evidence/upload`

Upload evidence files with tamper-proof blockchain-style hash chain.

**Content-Type:** `multipart/form-data`

**Request:**
```bash
curl -X POST http://localhost:3000/api/evidence/upload \
  -F "file=@evidence.pdf" \
  -F "type=DOCUMENT" \
  -F "stationId=PS_MUMBAI_01" \
  -F "deviceId=PC_001" \
  -F "caseNumber=FIR/2025/12345"
```

**Response:**
```json
{
  "success": true,
  "evidence": {
    "evidenceId": "507f1f77bcf86cd799439011",
    "hash": "e3b0c44298fc1c...",
    "fileHash": "a1b2c3d4e5f6...",
    "timestamp": "2025-11-28T12:00:00Z"
  }
}
```

---

### Verify Evidence

**GET** `/api/evidence/:id/verify`

Verify evidence has not been tampered with.

**Request:**
```bash
curl http://localhost:3000/api/evidence/507f1f77bcf86cd799439011/verify
```

**Response (Valid):**
```json
{
  "success": true,
  "verification": {
    "valid": true,
    "reason": "Evidence integrity verified",
    "fileHash": "a1b2c3d4e5f6...",
    "blockHash": "e3b0c44298fc1c..."
  }
}
```

**Response (Tampered):**
```json
{
  "success": true,
  "verification": {
    "valid": false,
    "reason": "File has been tampered with",
    "originalHash": "a1b2c3d4e5f6...",
    "currentHash": "different_hash..."
  }
}
```

---

### Get Evidence by Station

**GET** `/api/evidence/station/:stationId`

Retrieve all evidence for a station.

**Query Parameters:**
- `type` - Filter by type (FIR, CCTV, PHOTO, etc.)
- `startDate` - Start date (ISO format)
- `endDate` - End date (ISO format)
- `limit` - Max results (default: 100)

**Request:**
```bash
curl "http://localhost:3000/api/evidence/station/PS_MUMBAI_01?type=CCTV&limit=50"
```

---

### Get Chain of Custody

**GET** `/api/evidence/:id/custody`

Get complete chain of custody log.

**Request:**
```bash
curl http://localhost:3000/api/evidence/507f1f77bcf86cd799439011/custody
```

**Response:**
```json
{
  "success": true,
  "custody": [
    {
      "action": "CREATED",
      "userId": "OFFICER_123",
      "userRole": "INSPECTOR",
      "timestamp": "2025-11-28T12:00:00Z"
    },
    {
      "action": "ACCESSED",
      "userId": "DSP_456",
      "userRole": "DSP",
      "timestamp": "2025-11-28T14:30:00Z"
    }
  ]
}
```

---

### Generate Evidence Report

**GET** `/api/evidence/:id/report`

Generate court-admissible evidence report.

**Request:**
```bash
curl http://localhost:3000/api/evidence/507f1f77bcf86cd799439011/report
```

**Response:**
```json
{
  "success": true,
  "report": {
    "evidenceId": "507f1f77bcf86cd799439011",
    "type": "DOCUMENT",
    "fileName": "witness_statement.pdf",
    "fileHash": "a1b2c3d4e5f6...",
    "blockHash": "e3b0c44298fc1c...",
    "verification": {
      "isValid": true,
      "verifiedAt": "2025-11-28T18:00:00Z"
    },
    "chainOfCustody": [...],
    "legalStatement": "This evidence has been cryptographically verified...",
    "generatedAt": "2025-11-28T18:00:00Z"
  }
}
```

---

## AUTO-HEALING APIs

### Get Healing History

**GET** `/api/healing/history`

Get auto-healing action history.

**Query Parameters:**
- `limit` - Max results (default: 50)

**Request:**
```bash
curl "http://localhost:3000/api/healing/history?limit=20"
```

**Response:**
```json
{
  "success": true,
  "count": 20,
  "history": [
    {
      "issueType": "LOW_DISK",
      "severity": "HIGH",
      "timestamp": "2025-11-28T12:00:00Z",
      "success": true,
      "actions": [
        "Cleaned /tmp directory",
        "Cleaned old log files",
        "Cleaned package cache"
      ],
      "details": {
        "usage": 92,
        "threshold": 90
      }
    }
  ]
}
```

---

### Get Healing Statistics

**GET** `/api/healing/stats`

Get aggregate healing statistics.

**Request:**
```bash
curl http://localhost:3000/api/healing/stats
```

**Response:**
```json
{
  "success": true,
  "stats": {
    "total": 150,
    "successful": 142,
    "failed": 8,
    "successRate": 94.67,
    "issueBreakdown": [
      {
        "_id": "LOW_DISK",
        "count": 45,
        "successRate": 0.98
      },
      {
        "_id": "HIGH_MEMORY",
        "count": 35,
        "successRate": 1.0
      }
    ]
  }
}
```

---

### Trigger Manual Healing

**POST** `/api/healing/trigger`

Manually trigger health check and healing.

**Request:**
```bash
curl -X POST http://localhost:3000/api/healing/trigger
```

**Response:**
```json
{
  "success": true,
  "message": "Healing diagnostics triggered"
}
```

---

## ALERT MANAGEMENT APIs

### Send Alert

**POST** `/api/alerts/send`

Send alert through multiple channels.

**Request:**
```bash
curl -X POST http://localhost:3000/api/alerts/send \
  -H "Content-Type: application/json" \
  -d '{
    "alertData": {
      "type": "DEVICE_OFFLINE",
      "severity": "HIGH",
      "message": "CCTV camera offline",
      "stationId": "PS_MUMBAI_01",
      "deviceId": "CCTV_001"
    },
    "channels": ["email", "sms", "whatsapp", "push"]
  }'
```

**Response:**
```json
{
  "success": true,
  "result": {
    "success": true,
    "results": [
      {
        "channel": "email",
        "success": true,
        "result": { "messageId": "msg_123", "recipients": 1 }
      },
      {
        "channel": "sms",
        "success": true,
        "result": { "sent": 1 }
      }
    ]
  }
}
```

---

### Add Alert Recipient

**POST** `/api/alerts/recipients`

Add recipient to receive alerts.

**Request:**
```bash
curl -X POST http://localhost:3000/api/alerts/recipients \
  -H "Content-Type: application/json" \
  -d '{
    "name": "SP Mumbai",
    "role": "SP",
    "email": "sp.mumbai@police.gov.in",
    "phone": "+919876543210",
    "whatsapp": "+919876543210",
    "alertTypes": ["ALL"],
    "minSeverity": 4,
    "stations": ["PS_MUMBAI_01"],
    "active": true
  }'
```

**Alert Types:**
- `ALL` - All types
- `DEVICE_OFFLINE`
- `CCTV_DOWN`
- `STORAGE_FULL`
- `NETWORK_DOWN`
- `EVIDENCE_REGISTERED`
- `AUTO_HEALING`
- `UNAUTHORIZED_ACCESS`

**Min Severity:**
- 1 = INFO
- 2 = LOW
- 3 = MEDIUM
- 4 = HIGH
- 5 = CRITICAL

---

### Get Alert Recipients

**GET** `/api/alerts/recipients`

Get list of alert recipients.

**Query Parameters:**
- `stationId` - Filter by station
- `role` - Filter by role
- `active` - Filter by active status

**Request:**
```bash
curl "http://localhost:3000/api/alerts/recipients?role=SP&active=true"
```

---

### Get Alert Statistics

**GET** `/api/alerts/stats`

Get alert statistics.

**Query Parameters:**
- `startDate` - Start date
- `endDate` - End date
- `stationId` - Filter by station

**Request:**
```bash
curl "http://localhost:3000/api/alerts/stats?startDate=2025-11-01&endDate=2025-11-30"
```

---

### Get Alert Logs

**GET** `/api/alerts/logs`

Get alert log history.

**Query Parameters:**
- `stationId` - Filter by station
- `type` - Filter by alert type
- `severity` - Filter by severity
- `limit` - Max results (default: 100)
- `offset` - Skip results (default: 0)

**Request:**
```bash
curl "http://localhost:3000/api/alerts/logs?stationId=PS_MUMBAI_01&severity=HIGH&limit=20"
```

---

## WEBSOCKET EVENTS (ENHANCED)

### Client → Server

#### agent:evidence
Report new evidence from agent.

```javascript
socket.emit('agent:evidence', {
  type: 'FIR',
  stationId: 'PS_MUMBAI_01',
  deviceId: 'PC_001',
  fileName: 'fir_12345.pdf',
  filePath: '/var/fir/fir_12345.pdf',
  fileSize: 1048576,
  fileHash: 'a1b2c3d4...',
  mimeType: 'application/pdf',
  metadata: { caseNumber: 'FIR/2025/12345' },
  userId: 'AUTO_SYNC',
  userRole: 'SYSTEM'
}, (response) => {
  console.log(response); // { success: true, result: {...} }
});
```

#### agent:healing
Report auto-healing action.

```javascript
socket.emit('agent:healing', {
  deviceId: 'PC_001',
  issueType: 'LOW_DISK',
  severity: 'HIGH',
  success: true,
  actions: ['Cleaned /tmp', 'Cleaned old logs'],
  duration: 5000
});
```

#### agent:health
Report health check results.

```javascript
socket.emit('agent:health', {
  deviceId: 'PC_001',
  healthy: false,
  issues: [
    {
      type: 'HIGH_CPU',
      severity: 'HIGH',
      value: 92,
      threshold: 90
    }
  ],
  timestamp: new Date()
});
```

### Server → Client

#### evidence:new
Broadcast when new evidence is registered.

```javascript
socket.on('evidence:new', (data) => {
  console.log('New evidence:', data);
  // {
  //   evidenceId: '507f1f77bcf86cd799439011',
  //   fileName: 'fir_12345.pdf',
  //   type: 'FIR',
  //   stationId: 'PS_MUMBAI_01',
  //   timestamp: '2025-11-28T12:00:00Z'
  // }
});
```

#### healing:update
Broadcast when auto-healing occurs.

```javascript
socket.on('healing:update', (data) => {
  console.log('Healing update:', data);
  // {
  //   deviceId: 'PC_001',
  //   issueType: 'LOW_DISK',
  //   success: true,
  //   timestamp: '2025-11-28T12:00:00Z'
  // }
});
```

#### command:heal
Server triggers manual healing on agent.

```javascript
socket.on('command:heal', async (callback) => {
  // Agent runs health check
  await runHealthCheck();
  callback({ success: true, message: 'Healing initiated' });
});
```

---

## QUICK START EXAMPLES

### Node.js Example: Upload Evidence

```javascript
const FormData = require('form-data');
const fs = require('fs');
const axios = require('axios');

async function uploadEvidence() {
  const form = new FormData();
  form.append('file', fs.createReadStream('/path/to/evidence.pdf'));
  form.append('type', 'DOCUMENT');
  form.append('stationId', 'PS_MUMBAI_01');
  form.append('deviceId', 'PC_001');
  form.append('caseNumber', 'FIR/2025/12345');
  
  const response = await axios.post(
    'http://localhost:3000/api/evidence/upload',
    form,
    { headers: form.getHeaders() }
  );
  
  console.log('Evidence uploaded:', response.data);
}
```

### Python Example: Verify Evidence

```python
import requests

def verify_evidence(evidence_id):
    response = requests.get(
        f'http://localhost:3000/api/evidence/{evidence_id}/verify'
    )
    data = response.json()
    
    if data['verification']['valid']:
        print('✓ Evidence is valid')
    else:
        print('✗ Evidence has been tampered!')
        print('Reason:', data['verification']['reason'])
```

### curl Example: Send Alert

```bash
curl -X POST http://localhost:3000/api/alerts/send \
  -H "Content-Type: application/json" \
  -d '{
    "alertData": {
      "type": "CCTV_DOWN",
      "severity": "CRITICAL",
      "message": "All CCTV cameras offline",
      "stationId": "PS_MUMBAI_01"
    },
    "channels": ["email", "sms", "whatsapp"]
  }'
```

### JavaScript Example: Get Healing Stats

```javascript
async function getHealingStats() {
  const response = await fetch('http://localhost:3000/api/healing/stats');
  const data = await response.json();
  
  console.log('Healing Success Rate:', data.stats.successRate + '%');
  console.log('Total Healings:', data.stats.total);
  console.log('Issue Breakdown:', data.stats.issueBreakdown);
}
```

---

## Integration Guide

### 1. Setup Alert Recipients

```bash
# Add SP
curl -X POST http://localhost:3000/api/alerts/recipients \
  -H "Content-Type: application/json" \
  -d '{
    "name": "SP District",
    "role": "SP",
    "email": "sp@police.gov.in",
    "phone": "+919876543210",
    "alertTypes": ["ALL"],
    "minSeverity": 4
  }'

# Add Cyber Cell Officer
curl -X POST http://localhost:3000/api/alerts/recipients \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Cyber Cell Officer",
    "role": "CYBER_CELL",
    "email": "cyber@police.gov.in",
    "alertTypes": ["MALWARE_DETECTED", "UNAUTHORIZED_ACCESS"],
    "minSeverity": 3
  }'
```

### 2. Monitor Evidence

```javascript
// WebSocket connection
const socket = io('http://localhost:3000');

// Listen for new evidence
socket.on('evidence:new', (data) => {
  console.log('New evidence registered:',data.fileName);
  
  // Verify immediately
  fetch(`http://localhost:3000/api/evidence/${data.evidenceId}/verify`)
    .then(res => res.json())
    .then(result => {
      if (result.verification.valid) {
        console.log('✓ Evidence verified');
      }
    });
});
```

### 3. Monitor Auto-Healing

```javascript
// Get healing stats every hour
setInterval(async () => {
  const response = await fetch('http://localhost:3000/api/healing/stats');
  const data = await response.json();
  
  if (data.stats.successRate < 90) {
    console.warn('⚠️  Healing success rate below 90%');
    // Send notification to admin
  }
}, 3600000); // 1 hour
```

---

**Version:** 2.0  
**Last Updated:** November 28, 2025  
**Author:** Matrix Agent
