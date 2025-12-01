# 🏗️ System Architecture
## Police Station Monitoring Platform

---

## Table of Contents

1. [High-Level Architecture](#high-level-architecture)
2. [Component Details](#component-details)
3. [Data Flow](#data-flow)
4. [Security Architecture](#security-architecture)
5. [Scalability & High Availability](#scalability--high-availability)
6. [Network Architecture](#network-architecture)
7. [Database Design](#database-design)

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         User Interface Layer                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   Web        │  │   Mobile     │  │   Admin      │          │
│  │   Dashboard  │  │   App        │  │   Console    │          │
│  │   (Next.js)  │  │   (React     │  │              │          │
│  │              │  │   Native)    │  │              │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
                              ↕
                      HTTPS/WSS (TLS 1.3)
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                      Application Layer (API)                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────────┐  ┌──────────────────┐                    │
│  │   Load Balancer  │  │   API Gateway    │                    │
│  │   (Nginx/HAProxy)│  │   (Rate Limiting)│                    │
│  └──────────────────┘  └──────────────────┘                    │
│                              ↓                                   │
│  ┌────────────────────────────────────────────────────┐        │
│  │           Node.js Application Cluster              │        │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐        │        │
│  │  │ Instance │  │ Instance │  │ Instance │        │        │
│  │  │    1     │  │    2     │  │    3     │        │        │
│  │  └──────────┘  └──────────┘  └──────────┘        │        │
│  └────────────────────────────────────────────────────┘        │
│                              ↓                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │ WebSocket    │  │ REST API     │  │ GraphQL      │         │
│  │ Server       │  │ Server       │  │ (Optional)   │         │
│  │ (Socket.io)  │  │ (Express)    │  │              │         │
│  └──────────────┘  └──────────────┘  └──────────────┘         │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                      Business Logic Layer                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   Device     │  │   Alert      │  │   Evidence   │          │
│  │   Manager    │  │   Engine     │  │   Manager    │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│                                                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   User       │  │   Analytics  │  │   Notification│          │
│  │   Manager    │  │   Engine     │  │   Service     │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                        Data Layer                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   MongoDB    │  │   Redis      │  │   S3/MinIO   │          │
│  │   (Primary)  │  │   (Cache)    │  │   (Files)    │          │
│  │              │  │              │  │              │          │
│  │   Replica    │  │   Sentinel   │  │   Backup     │          │
│  │   Set        │  │              │  │              │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                    External Services Layer                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   SMS        │  │   Email      │  │   WhatsApp   │          │
│  │   (Twilio)   │  │   (SMTP)     │  │   (WABA)     │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
                              ↕
                      Encrypted Channel
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                    Police Station Network                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌───────────────────────────────────────────────────┐          │
│  │           Monitoring Agent (C/JavaScript)          │          │
│  │                                                    │          │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐       │          │
│  │  │ Device   │  │ Event    │  │ File     │       │          │
│  │  │ Monitor  │  │ Logger   │  │ Watcher  │       │          │
│  │  └──────────┘  └──────────┘  └──────────┘       │          │
│  └───────────────────────────────────────────────────┘          │
│                        ↓ ↓ ↓                                    │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │   CCTV   │  │   FIR    │  │ Biometric│  │   PCs    │       │
│  │   DVR    │  │ Terminal │  │ Scanner  │  │          │       │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘       │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Component Details

### 1. Frontend Components

#### Web Dashboard (Next.js)

**Purpose:** Main control panel for monitoring and management

**Key Features:**
- Real-time device status
- Interactive maps
- Alert management
- Analytics & reports
- User management

**Technology Stack:**
- Framework: Next.js 13+ (React 18)
- UI Library: Material-UI / Ant Design
- Charts: Recharts / Chart.js
- State Management: Redux Toolkit
- API Client: Axios + SWR
- Maps: Mapbox GL / Google Maps

#### Mobile App (React Native)

**Purpose:** On-the-go monitoring and alerts

**Key Features:**
- Push notifications
- Quick device overview
- Alert acknowledgment
- Emergency actions
- Offline support

**Technology Stack:**
- Framework: React Native 0.72+
- Navigation: React Navigation
- State: Redux Toolkit
- Push: Firebase Cloud Messaging
- Storage: AsyncStorage

---

### 2. Backend Components

#### API Server (Node.js)

**Purpose:** Handle HTTP requests and business logic

**Components:**
```javascript
/server
  /api
    /routes
      - devices.js
      - stations.js
      - alerts.js
      - events.js
      - users.js
      - reports.js
    /controllers
      - DeviceController.js
      - AlertController.js
      - EventController.js
    /middleware
      - auth.js
      - validation.js
      - rateLimit.js
    /services
      - DeviceService.js
      - AlertService.js
      - NotificationService.js
```

#### WebSocket Server (Socket.io)

**Purpose:** Real-time bi-directional communication

**Events:**
- `agent:auth` - Agent authentication
- `metrics:update` - Device metrics
- `event:log` - Event logging
- `alert:create` - New alerts
- `heartbeat` - Keep-alive ping

---

### 3. Database Design

#### MongoDB Collections

**devices**
```javascript
{
  _id: ObjectId,
  deviceId: String (indexed, unique),
  stationId: String (indexed),
  stationName: String,
  deviceType: Enum,
  status: Enum,
  lastSeen: Date (indexed),
  ipAddress: String,
  macAddress: String,
  location: {
    latitude: Number,
    longitude: Number,
    address: String
  },
  metrics: {
    cpuUsage: Number,
    memoryUsage: Number,
    diskUsage: Number,
    temperature: Number,
    uptime: Number
  },
  metadata: Mixed,
  createdAt: Date,
  updatedAt: Date
}
```

**eventlogs**
```javascript
{
  _id: ObjectId,
  deviceId: String (indexed),
  stationId: String (indexed),
  eventType: Enum (indexed),
  severity: Enum (indexed),
  description: String,
  details: Mixed,
  userId: String,
  hash: String (SHA-256),
  timestamp: Date (indexed, desc)
}
```

**alerts**
```javascript
{
  _id: ObjectId,
  deviceId: String,
  stationId: String (indexed),
  alertType: Enum,
  severity: Enum (indexed),
  message: String,
  acknowledged: Boolean (indexed),
  acknowledgedBy: String,
  acknowledgedAt: Date,
  resolved: Boolean (indexed),
  resolvedBy: String,
  resolvedAt: Date,
  notificationsSent: {
    sms: Boolean,
    email: Boolean,
    whatsapp: Boolean,
    push: Boolean
  },
  createdAt: Date (indexed, desc)
}
```

**stations**
```javascript
{
  _id: ObjectId,
  stationId: String (indexed, unique),
  name: String,
  district: String,
  state: String,
  pincode: String,
  location: {
    latitude: Number,
    longitude: Number,
    address: String
  },
  contactPerson: {
    name: String,
    designation: String,
    phone: String,
    email: String
  },
  deviceCount: Number,
  onlineDevices: Number,
  status: Enum,
  createdAt: Date
}
```

#### Redis Cache Structure

```
metrics:{deviceId}          # Device metrics (TTL: 5min)
online:{deviceId}           # Online status (TTL: 1min)
alerts:unread:{stationId}   # Unread alerts (List)
stats:dashboard             # Dashboard stats (TTL: 30sec)
session:{userId}            # User sessions
rate:{ip}                   # Rate limiting counters
```

---

## Security Architecture

### 1. Authentication & Authorization

```
┌──────────────────────────────────────────────────┐
│              User/Agent Login                    │
└──────────────────────────────────────────────────┘
                    ↓
┌──────────────────────────────────────────────────┐
│         JWT Token Generation                     │
│  - Access Token (15 min)                         │
│  - Refresh Token (7 days)                        │
└──────────────────────────────────────────────────┘
                    ↓
┌──────────────────────────────────────────────────┐
│         Role-Based Access Control                │
│  - Super Admin                                   │
│  - State Admin                                   │
│  - District Admin                                │
│  - Station Officer                               │
│  - Read-Only User                                │
└──────────────────────────────────────────────────┘
```

### 2. Encryption

**In Transit:**
- TLS 1.3 for all communications
- Certificate pinning for agents
- Perfect Forward Secrecy (PFS)

**At Rest:**
- MongoDB encryption at rest
- AES-256 for sensitive data
- Encrypted backups

### 3. Network Security

```
Internet
    ↓
[Firewall/WAF]
    ↓
[Load Balancer]
    ↓
[DMZ Network]
    ↓
[Application Servers] ← → [Private Network] ← → [Databases]
```

---

## Scalability & High Availability

### Horizontal Scaling

**Application Tier:**
- Multiple Node.js instances
- Load balancing with Nginx/HAProxy
- Auto-scaling based on CPU/memory

**Database Tier:**
- MongoDB replica set (1 primary + 2 secondaries)
- Redis Sentinel for HA
- Read replicas for queries

### High Availability

**Uptime Target: 99.9%**

```
Primary Data Center (Active)
    ↓ Synchronous Replication
Disaster Recovery Site (Standby)
    ↓ Asynchronous Replication
Backup Site (Cold Standby)
```

**Failover Process:**
1. Health checks every 10 seconds
2. Auto-failover in <30 seconds
3. DNS update to DR site
4. Alert administrators

---

## Network Architecture

### Data Flow - Device Metrics

```
Police Station Device
    ↓ [1. Collect Metrics]
Agent (systeminformation)
    ↓ [2. Encrypt (TLS)]
Internet
    ↓ [3. Firewall/WAF]
Load Balancer
    ↓ [4. Route]
WebSocket Server
    ↓ [5. Validate]
Business Logic
    ↓ [6. Store]
MongoDB + Redis
    ↓ [7. Broadcast]
WebSocket → Dashboard
```

### Data Flow - Alert Generation

```
Metrics Threshold Exceeded
    ↓
Alert Engine (Business Logic)
    ↓ [Fork]
├─→ MongoDB (Store)
├─→ WebSocket (Real-time)
└─→ Notification Service
        ├─→ SMS (Twilio)
        ├─→ Email (SMTP)
        ├─→ WhatsApp (WABA)
        └─→ Push (Firebase)
```

---

## Deployment Architecture

### Production Environment

**Server Configuration:**

| Server Type | Count | Specs | Purpose |
|-------------|-------|-------|---------|
| Load Balancer | 2 | 4 vCPU, 8GB RAM | HA proxy |
| App Server | 3 | 8 vCPU, 16GB RAM | Node.js |
| MongoDB Primary | 1 | 16 vCPU, 32GB RAM | Database |
| MongoDB Secondary | 2 | 16 vCPU, 32GB RAM | Replica |
| Redis | 3 | 4 vCPU, 8GB RAM | Sentinel |
| Object Storage | - | 10TB | Evidence files |

**Network:**
- 1 Gbps internet
- 10 Gbps internal network
- Redundant ISPs
- DDoS protection

---

## Monitoring & Observability

### Application Monitoring

**Metrics Collected:**
- Request rate (req/sec)
- Response time (p50, p95, p99)
- Error rate (%)
- CPU/Memory usage
- Database query time
- WebSocket connections

**Tools:**
- Prometheus (metrics)
- Grafana (visualization)
- ELK Stack (logs)
- Sentry (error tracking)

### Alert Thresholds

| Metric | Warning | Critical |
|--------|---------|----------|
| CPU Usage | >70% | >90% |
| Memory Usage | >80% | >95% |
| Disk Usage | >80% | >90% |
| Response Time | >1s | >3s |
| Error Rate | >1% | >5% |
| DB Connections | >80% | >95% |

---

## Disaster Recovery

**Recovery Time Objective (RTO):** 1 hour  
**Recovery Point Objective (RPO):** 15 minutes

**Backup Strategy:**
- Continuous MongoDB replication
- Hourly incremental backups
- Daily full backups
- Weekly backup to offsite location
- Monthly backup to tape/cold storage

**Recovery Procedures:**
1. Activate DR site
2. Restore from last backup
3. Replay transaction logs
4. Verify data integrity
5. Switch DNS to DR
6. Monitor and stabilize

---

**Author:** Matrix Agent  
**Version:** 1.0.0  
**Last Updated:** 2025-11-28
