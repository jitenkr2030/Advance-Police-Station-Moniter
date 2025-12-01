# Enhanced Police Station Monitoring Platform v2.0

**Complete Solution with Evidence Management, Auto-Healing, and Multi-Channel Alerts**

---

## 🚀 NEW FEATURES (v2.0)

### 1. **Evidence Management System (Blockchain-Style)**
- ✅ Tamper-proof evidence registration
- ✅ SHA-256 hash chain verification
- ✅ Auto-sync from FIR terminals, CCTV, fingerprint scanners
- ✅ Chain of custody logging
- ✅ Court-admissible evidence reports
- ✅ File integrity verification

### 2. **Auto-Healing Engine**
- ✅ Self-diagnosis every 5 minutes
- ✅ Automatic repair of 8 issue types
- ✅ High CPU/Memory management
- ✅ Disk space cleanup
- ✅ Service restart automation
- ✅ Network issue recovery
- ✅ Log file rotation
- ✅ Healing success tracking

### 3. **Multi-Channel Alert System**
- ✅ Email notifications (SMTP)
- ✅ SMS alerts (Twilio, MSG91)
- ✅ WhatsApp messages (Twilio, Business API)
- ✅ Push notifications (Firebase)
- ✅ Role-based alert routing
- ✅ Severity-based filtering

### 4. **Enhanced Agent (v2.0)**
- ✅ Evidence auto-detection and sync
- ✅ Built-in self-healing
- ✅ Comprehensive health checks
- ✅ Real-time metrics collection
- ✅ Remote command execution

---

## 📋 TABLE OF CONTENTS

1. [Quick Start](#quick-start)
2. [Architecture](#architecture)
3. [Installation](#installation)
4. [Configuration](#configuration)
5. [Evidence Management](#evidence-management)
6. [Auto-Healing System](#auto-healing-system)
7. [Alert Configuration](#alert-configuration)
8. [API Documentation](#api-documentation)
9. [Agent Deployment](#agent-deployment)
10. [Troubleshooting](#troubleshooting)

---

## ⚡ QUICK START

### Prerequisites
- Node.js 16+
- MongoDB 4.4+
- Redis 6+
- Linux OS (for agents)

### 1. Clone and Install
```bash
cd PoliceStationMonitor
npm install
cd agent && npm install
```

### 2. Configure Environment
```bash
# Server (.env)
cp .env.example .env
nano .env

# Configure:
MONGODB_URI=mongodb://localhost:27017/police_monitor
REDIS_URL=redis://localhost:6379
JWT_SECRET=your_secret_key

# Email (for alerts)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password

# SMS (Twilio or MSG91)
SMS_PROVIDER=twilio
SMS_API_KEY=your_twilio_account_sid
SMS_API_SECRET=your_twilio_auth_token
SMS_SENDER_ID=+1234567890

# WhatsApp (Twilio)
WHATSAPP_PROVIDER=twilio
WHATSAPP_API_KEY=your_twilio_account_sid
WHATSAPP_API_SECRET=your_twilio_auth_token
WHATSAPP_FROM_NUMBER=+1234567890

# Push Notifications (Firebase)
FIREBASE_SERVER_KEY=your_firebase_server_key
```

### 3. Start Enhanced Server
```bash
# Use enhanced server (v2.0)
node server/server-enhanced.js

# Or use PM2 for production
pm2 start server/server-enhanced.js --name police-monitor-server
```

### 4. Deploy Enhanced Agent
```bash
# On each police station device
cd agent
cp .env.example .env
nano .env

# Configure:
SERVER_URL=http://your-server-ip:3000
STATION_ID=PS_CYBER_MUMBAI_01
DEVICE_TYPE=PC
AUTH_TOKEN=your_auth_token

# Start agent
node agent-enhanced.js

# Or use PM2
pm2 start agent-enhanced.js --name police-monitor-agent
```

---

## 🏗️ ARCHITECTURE

```
┌─────────────────────────────────────────────────────────┐
│                  POLICE STATION DEVICES                 │
│                                                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────┐│
│  │CCTV DVR  │  │FIR Terminal│ │Fingerprint│ │ Router  ││
│  │          │  │            │  │ Scanner   │ │         ││
│  └────┬─────┘  └─────┬──────┘  └─────┬────┘ └────┬────┘│
│       │              │               │            │     │
│       └──────────────┴───────────────┴────────────┘     │
│                           │                             │
│                   ┌───────▼────────┐                    │
│                   │ Enhanced Agent │                    │
│                   │ (Auto-Healing) │                    │
│                   └───────┬────────┘                    │
└───────────────────────────┼──────────────────────────────┘
                            │
                            │ WebSocket + REST API
                            │
┌───────────────────────────▼──────────────────────────────┐
│              CENTRAL MONITORING SERVER                   │
│                                                          │
│  ┌──────────────────┐  ┌──────────────────┐            │
│  │ Evidence Manager │  │ Auto-Healing     │            │
│  │ (Blockchain)     │  │ Engine           │            │
│  └──────────────────┘  └──────────────────┘            │
│                                                          │
│  ┌──────────────────┐  ┌──────────────────┐            │
│  │ Multi-Channel    │  │ Real-time        │            │
│  │ Alert Service    │  │ Analytics        │            │
│  └──────────────────┘  └──────────────────┘            │
│                                                          │
│  ┌──────────────────┐  ┌──────────────────┐            │
│  │ MongoDB          │  │ Redis Cache      │            │
│  └──────────────────┘  └──────────────────┘            │
└───────────────────────────┬──────────────────────────────┘
                            │
                ┌───────────┴───────────┐
                │                       │
        ┌───────▼────────┐      ┌──────▼──────┐
        │ Web Dashboard  │      │ Mobile App  │
        └────────────────┘      └─────────────┘
```

---

## 📦 INSTALLATION

### Server Installation

1. **Install Dependencies**
```bash
cd PoliceStationMonitor/server
npm install express socket.io mongoose redis cors helmet express-rate-limit \
  jsonwebtoken bcryptjs dotenv multer nodemailer axios systeminformation \
  chokidar
```

2. **Setup MongoDB**
```bash
# Install MongoDB
sudo apt-get install -y mongodb

# Start MongoDB
sudo systemctl start mongodb
sudo systemctl enable mongodb
```

3. **Setup Redis**
```bash
# Install Redis
sudo apt-get install -y redis-server

# Start Redis
sudo systemctl start redis
sudo systemctl enable redis
```

4. **Configure Firewall**
```bash
# Allow HTTP/HTTPS
sudo ufw allow 3000/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Enable firewall
sudo ufw enable
```

### Agent Installation (On Each Device)

1. **Install Node.js**
```bash
curl -fsSL https://deb.nodesource.com/setup_16.x | sudo -E bash -
sudo apt-get install -y nodejs
```

2. **Install Dependencies**
```bash
cd PoliceStationMonitor/agent
npm install socket.io-client chokidar systeminformation dotenv
```

3. **Create Evidence Directories**
```bash
sudo mkdir -p /var/fir
sudo mkdir -p /var/cctv
sudo mkdir -p /var/evidence
sudo mkdir -p /var/biometric
sudo mkdir -p /var/photos
sudo mkdir -p /var/documents

# Set permissions
sudo chmod 755 /var/{fir,cctv,evidence,biometric,photos,documents}
```

4. **Setup as System Service**
```bash
sudo nano /etc/systemd/system/police-monitor-agent.service
```

```ini
[Unit]
Description=Police Monitoring Agent
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/path/to/PoliceStationMonitor/agent
ExecStart=/usr/bin/node agent-enhanced.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl start police-monitor-agent
sudo systemctl enable police-monitor-agent
```

---

## ⚙️ CONFIGURATION

### Server Environment Variables

```bash
# Database
MONGODB_URI=mongodb://localhost:27017/police_monitor
REDIS_URL=redis://localhost:6379

# Security
JWT_SECRET=your_super_secret_jwt_key_change_this
AUTH_TOKEN=agent_authentication_token_change_this
ALLOWED_ORIGINS=http://localhost:3001,https://your-domain.com

# Email Alerts (Gmail example)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=alerts@yourpolice.gov.in
SMTP_PASS=your_gmail_app_password

# SMS Alerts (Twilio)
SMS_PROVIDER=twilio
SMS_API_KEY=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
SMS_API_SECRET=your_twilio_auth_token
SMS_SENDER_ID=+919876543210

# SMS Alerts (MSG91 - Indian Provider)
# SMS_PROVIDER=msg91
# SMS_API_KEY=your_msg91_auth_key
# SMS_SENDER_ID=POLICE

# WhatsApp Alerts
WHATSAPP_PROVIDER=twilio
WHATSAPP_API_KEY=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
WHATSAPP_API_SECRET=your_twilio_auth_token
WHATSAPP_FROM_NUMBER=+919876543210

# Push Notifications (Firebase)
FIREBASE_SERVER_KEY=AAAAxxxxxxx:APA91bxxxxxxxxxxxxxxxxxxxxxxx

# Server
PORT=3000
NODE_ENV=production
```

### Agent Environment Variables

```bash
# Server Connection
SERVER_URL=http://your-server-ip:3000
AUTH_TOKEN=agent_authentication_token_change_this

# Device Identification
STATION_ID=PS_MUMBAI_CENTRAL_01
DEVICE_ID=auto_generated
DEVICE_TYPE=PC

# Evidence Paths (optional, defaults provided)
FIR_PATH=/var/fir
CCTV_PATH=/var/cctv
EVIDENCE_PATH=/var/evidence
BIOMETRIC_PATH=/var/biometric

# Auto-Healing Configuration
AUTO_HEALING_ENABLED=true
HEALING_INTERVAL=300000
MAX_CPU_PERCENT=90
MAX_MEMORY_PERCENT=85
MIN_DISK_PERCENT=10
```

---

## 📁 EVIDENCE MANAGEMENT

### How It Works

1. **Evidence Detection**
   - Agent watches evidence directories (FIR, CCTV, photos, etc.)
   - Detects new files automatically
   - Calculates SHA-256 hash

2. **Auto-Sync to Server**
   - File metadata sent to server
   - Server registers in blockchain-style chain
   - Previous hash links evidence together
   - Tamper-proof verification enabled

3. **Chain of Custody**
   - Every access logged
   - User ID and timestamp recorded
   - Cannot be modified or deleted
   - Full audit trail

### Evidence Types Supported

- **FIR**: First Information Reports
- **CCTV**: Video recordings from surveillance
- **PHOTO**: Crime scene photographs
- **FINGERPRINT**: Biometric scans
- **DOCUMENT**: Case documents, statements
- **AUDIO**: Audio recordings
- **VIDEO**: Interview videos, body cam footage

### API Usage

#### Upload Evidence (Manual)
```bash
curl -X POST http://localhost:3000/api/evidence/upload \
  -F "file=@evidence.pdf" \
  -F "type=DOCUMENT" \
  -F "stationId=PS_MUMBAI_01" \
  -F "deviceId=PC_001" \
  -F "caseNumber=FIR/2025/12345" \
  -F "firNumber=12345/2025" \
  -F "description=Witness statement" \
  -F "tags=witness,statement,theft" \
  -F "userId=OFFICER_123" \
  -F "userRole=INSPECTOR"
```

#### Verify Evidence Integrity
```bash
curl http://localhost:3000/api/evidence/EVIDENCE_ID/verify
```

Response:
```json
{
  "success": true,
  "verification": {
    "valid": true,
    "reason": "Evidence integrity verified",
    "fileHash": "a1b2c3d4...",
    "blockHash": "e5f6g7h8...",
    "timestamp": "2025-11-28T12:00:00Z"
  }
}
```

#### Get Evidence by Station
```bash
curl "http://localhost:3000/api/evidence/station/PS_MUMBAI_01?type=CCTV&limit=50"
```

#### Generate Court-Admissible Report
```bash
curl http://localhost:3000/api/evidence/EVIDENCE_ID/report
```

Response includes:
- Evidence details
- File hash
- Block hash
- Chain verification
- Chain of custody log
- Legal statement

---

## 🔧 AUTO-HEALING SYSTEM

### Supported Issue Types

1. **HIGH_CPU** (Threshold: 90%)
   - Identifies high CPU processes
   - Logs process information
   - Alerts administrators

2. **HIGH_MEMORY** (Threshold: 85%)
   - Clears system cache
   - Frees up memory
   - Optimizes performance

3. **LOW_DISK** (Threshold: 10% free)
   - Cleans /tmp directory
   - Removes old log files (30+ days)
   - Clears package manager cache

4. **SERVICE_DOWN**
   - Restarts failed services
   - Supports: MongoDB, Redis, Nginx

5. **NETWORK_ISSUE**
   - Restarts network service
   - Attempts connectivity recovery

6. **DB_CORRUPTION**
   - Runs database repair
   - Restarts database service

7. **LARGE_LOGS** (Threshold: 100MB)
   - Rotates log files
   - Compresses old logs
   - Maintains disk space

8. **ZOMBIE_PROCESSES**
   - Identifies zombie processes
   - Kills parent processes
   - Cleans up system

### Healing Workflow

```
1. Health Check (every 5 minutes)
   ├─ Check CPU usage
   ├─ Check Memory usage
   ├─ Check Disk space
   ├─ Check Network connectivity
   ├─ Check Services status
   └─ Check Log file sizes

2. Issue Detection
   ├─ Compare against thresholds
   ├─ Sort by severity (CRITICAL → HIGH → MEDIUM → LOW)
   └─ Create issue list

3. Auto-Healing
   ├─ Execute healing actions
   ├─ Log all actions taken
   ├─ Record success/failure
   └─ Report to server

4. Notification
   ├─ Send alerts (Email/SMS/WhatsApp/Push)
   ├─ Update dashboard
   └─ Log to database
```

### Monitoring Healing

#### Get Healing History
```bash
curl http://localhost:3000/api/healing/history?limit=50
```

#### Get Healing Statistics
```bash
curl http://localhost:3000/api/healing/stats
```

Response:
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

#### Trigger Manual Healing
```bash
curl -X POST http://localhost:3000/api/healing/trigger
```

---

## 🔔 ALERT CONFIGURATION

### Setup Email Alerts (Gmail)

1. **Enable 2-Factor Authentication** on your Gmail account
2. **Generate App Password**:
   - Go to Google Account → Security
   - 2-Step Verification → App passwords
   - Generate password for "Mail"
3. **Configure in .env**:
```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=generated_app_password
```

### Setup SMS Alerts

#### Using Twilio
```bash
SMS_PROVIDER=twilio
SMS_API_KEY=your_account_sid
SMS_API_SECRET=your_auth_token
SMS_SENDER_ID=+1234567890
```

#### Using MSG91 (India)
```bash
SMS_PROVIDER=msg91
SMS_API_KEY=your_msg91_auth_key
SMS_SENDER_ID=POLICE
```

### Setup WhatsApp Alerts

```bash
WHATSAPP_PROVIDER=twilio
WHATSAPP_API_KEY=your_account_sid
WHATSAPP_API_SECRET=your_auth_token
WHATSAPP_FROM_NUMBER=+1234567890
```

### Add Alert Recipients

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
    "minSeverity": 3,
    "stations": ["PS_MUMBAI_01", "PS_MUMBAI_02"],
    "active": true
  }'
```

### Alert Severity Levels

1. **INFO** (Level 1) - Informational events
2. **LOW** (Level 2) - Minor issues
3. **MEDIUM** (Level 3) - Moderate issues
4. **HIGH** (Level 4) - Serious issues
5. **CRITICAL** (Level 5) - Emergency situations

### Alert Types

- `DEVICE_OFFLINE` - Device disconnected
- `CCTV_DOWN` - CCTV camera offline
- `STORAGE_FULL` - Disk space critical
- `NETWORK_DOWN` - Network connectivity lost
- `EVIDENCE_REGISTERED` - New evidence added
- `AUTO_HEALING` - Auto-healing performed
- `UNAUTHORIZED_ACCESS` - Security breach
- `MALWARE_DETECTED` - Malware found
- `SYSTEM_ERROR` - System error occurred

---

## 📚 API DOCUMENTATION

### Evidence Management APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/evidence/upload` | Upload evidence file |
| POST | `/api/evidence/sync` | Auto-sync from agent |
| GET | `/api/evidence/:id/verify` | Verify evidence integrity |
| GET | `/api/evidence/station/:stationId` | Get station evidence |
| GET | `/api/evidence/:id/custody` | Get chain of custody |
| GET | `/api/evidence/:id/report` | Generate court report |

### Auto-Healing APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/healing/history` | Get healing history |
| GET | `/api/healing/stats` | Get healing statistics |
| POST | `/api/healing/trigger` | Trigger manual healing |

### Alert Management APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/alerts/send` | Send manual alert |
| POST | `/api/alerts/recipients` | Add alert recipient |
| GET | `/api/alerts/recipients` | Get recipients list |
| GET | `/api/alerts/stats` | Get alert statistics |
| GET | `/api/alerts/logs` | Get alert logs |

### System APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Server health check |
| GET | `/api/devices` | Get all devices |
| GET | `/api/devices/:deviceId` | Get device details |
| GET | `/api/stations` | Get all stations |
| POST | `/api/stations` | Create new station |
| GET | `/api/stats/dashboard` | Dashboard statistics |
| GET | `/api/system/status` | System status |
| GET | `/api/system/health` | System health |

---

## 🤖 AGENT DEPLOYMENT

### Mass Deployment Script

Create `deploy-agent.sh`:

```bash
#!/bin/bash

# Configuration
SERVER_URL="http://your-server-ip:3000"
AUTH_TOKEN="your_auth_token"
STATION_ID="PS_MUMBAI_01"

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_16.x | sudo -E bash -
sudo apt-get install -y nodejs

# Create agent directory
mkdir -p /opt/police-monitor-agent
cd /opt/police-monitor-agent

# Copy agent files
# (Upload agent-enhanced.js and package.json)

# Install dependencies
npm install

# Create .env file
cat > .env << EOF
SERVER_URL=$SERVER_URL
AUTH_TOKEN=$AUTH_TOKEN
STATION_ID=$STATION_ID
DEVICE_TYPE=PC
AUTO_HEALING_ENABLED=true
EOF

# Create evidence directories
sudo mkdir -p /var/{fir,cctv,evidence,biometric,photos,documents}
sudo chmod 755 /var/{fir,cctv,evidence,biometric,photos,documents}

# Create systemd service
sudo tee /etc/systemd/system/police-monitor-agent.service > /dev/null <<EOF
[Unit]
Description=Police Monitoring Agent
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/opt/police-monitor-agent
ExecStart=/usr/bin/node agent-enhanced.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
EOF

# Enable and start service
sudo systemctl daemon-reload
sudo systemctl enable police-monitor-agent
sudo systemctl start police-monitor-agent

echo "✅ Agent deployed successfully!"
echo "📊 Check status: sudo systemctl status police-monitor-agent"
echo "📋 View logs: sudo journalctl -u police-monitor-agent -f"
```

### Remote Deployment via SSH

```bash
#!/bin/bash

# devices.txt: List of IP addresses
# 192.168.1.10 PS_MUMBAI_01 PC
# 192.168.1.11 PS_MUMBAI_01 CCTV_DVR
# 192.168.1.12 PS_MUMBAI_02 PC

while IFS=' ' read -r IP STATION_ID DEVICE_TYPE; do
  echo "Deploying to $IP ($STATION_ID)..."
  
  scp deploy-agent.sh root@$IP:/tmp/
  scp agent-enhanced.js root@$IP:/tmp/
  scp package.json root@$IP:/tmp/
  
  ssh root@$IP "bash /tmp/deploy-agent.sh"
  
  echo "✅ Deployed to $IP"
done < devices.txt
```

---

## 🔍 TROUBLESHOOTING

### Agent Not Connecting

**Check network connectivity:**
```bash
ping your-server-ip
telnet your-server-ip 3000
```

**Check agent logs:**
```bash
sudo journalctl -u police-monitor-agent -f
```

**Verify environment variables:**
```bash
cat /opt/police-monitor-agent/.env
```

### Evidence Not Syncing

**Check evidence directories exist:**
```bash
ls -la /var/{fir,cctv,evidence,biometric}
```

**Check directory permissions:**
```bash
sudo chmod 755 /var/fir
sudo chown -R root:root /var/fir
```

**Test file detection:**
```bash
# Create test file
echo "test" > /var/fir/test.txt

# Check agent logs
sudo journalctl -u police-monitor-agent -f | grep evidence
```

### Auto-Healing Not Working

**Check if enabled:**
```bash
# In agent .env
AUTO_HEALING_ENABLED=true
```

**Verify permissions:**
```bash
# Agent needs root/sudo access for healing
sudo systemctl status police-monitor-agent
```

**Check healing logs:**
```bash
curl http://localhost:3000/api/healing/history
```

### Alerts Not Sending

**Email: Verify SMTP settings:**
```bash
# Test with telnet
telnet smtp.gmail.com 587

# Check credentials
echo "SMTP_USER and SMTP_PASS in .env"
```

**SMS: Check API credentials:**
```bash
# Test Twilio API
curl -X POST https://api.twilio.com/2010-04-01/Accounts/YOUR_SID/Messages.json \
  --data-urlencode "From=+1234567890" \
  --data-urlencode "To=+9876543210" \
  --data-urlencode "Body=Test" \
  -u YOUR_SID:YOUR_AUTH_TOKEN
```

### Database Issues

**Check MongoDB status:**
```bash
sudo systemctl status mongodb
mongosh --eval "db.adminCommand('ping')"
```

**Check Redis status:**
```bash
sudo systemctl status redis
redis-cli ping
```

**Repair MongoDB:**
```bash
sudo systemctl stop mongodb
sudo mongod --repair
sudo systemctl start mongodb
```

---

## 📊 PRODUCTION CHECKLIST

### Before Deployment

- [ ] Server environment variables configured
- [ ] MongoDB secured with authentication
- [ ] Redis configured with password
- [ ] Firewall rules configured
- [ ] SSL/TLS certificates installed
- [ ] Email/SMS/WhatsApp credentials tested
- [ ] Alert recipients added
- [ ] Backup strategy in place

### Security Hardening

- [ ] Change default JWT_SECRET
- [ ] Change default AUTH_TOKEN
- [ ] Enable MongoDB authentication
- [ ] Enable Redis password
- [ ] Configure fail2ban
- [ ] Setup log rotation
- [ ] Enable rate limiting
- [ ] Use HTTPS only
- [ ] Disable unnecessary services

### Monitoring

- [ ] Setup server monitoring (PM2, systemd)
- [ ] Configure log aggregation
- [ ] Enable performance monitoring
- [ ] Setup automated backups
- [ ] Configure disk space alerts
- [ ] Monitor healing success rate

---

## 📞 SUPPORT

For issues, questions, or feature requests:
- Email: support@policetech.gov.in
- GitHub: [Project Repository]
- Documentation: [Wiki Link]

---

**Platform Version:** 2.0  
**Last Updated:** November 28, 2025  
**Author:** Matrix Agent  
**License:** Proprietary - Government Use Only
