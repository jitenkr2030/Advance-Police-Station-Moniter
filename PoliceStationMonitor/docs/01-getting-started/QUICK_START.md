# ⚡ Quick Start Guide
## Police Station Monitoring Platform

Get your monitoring system up and running in **under 30 minutes**!

---

## 📋 Prerequisites

Before you begin, ensure you have:

✅ **Linux server** (Ubuntu 20.04+ recommended)  
✅ **Root access** (sudo privileges)  
✅ **Stable internet connection**  
✅ **Domain name** (optional, for production)

---

## 🚀 Installation Steps

### Step 1: Clone the Repository

```bash
# Clone the project
git clone https://github.com/your-org/PoliceStationMonitor.git
cd PoliceStationMonitor
```

### Step 2: Install Dependencies

```bash
# Install Node.js (if not installed)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install MongoDB
wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list
sudo apt update
sudo apt install -y mongodb-org

# Install Redis
sudo apt install -y redis-server

# Start services
sudo systemctl start mongod redis
sudo systemctl enable mongod redis
```

### Step 3: Setup Server

```bash
cd server

# Install dependencies
npm install

# Create environment file
cp .env.example .env
nano .env
```

**Edit .env:**
```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/police_monitor
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key-here
```

```bash
# Start server
npm start
```

Server will be running at **http://localhost:3000**

### Step 4: Deploy Agent (on police station devices)

```bash
cd ../agent

# Install dependencies
npm install

# Create configuration
nano .env
```

**Edit .env:**
```env
SERVER_URL=http://your-server-ip:3000
STATION_ID=PS001
DEVICE_TYPE=PC
AUTH_TOKEN=your-auth-token
```

```bash
# Start agent
npm start
```

### Step 5: Launch Dashboard

```bash
cd ../dashboard

# Install dependencies
npm install

# Build and start
npm run build
npm start
```

Dashboard will be available at **http://localhost:3001**

---

## 🎯 Quick Configuration Guide

### Add a New Police Station

**Via API:**
```bash
curl -X POST http://localhost:3000/api/stations \
  -H "Content-Type: application/json" \
  -d '{
    "stationId": "PS001",
    "name": "Central Police Station",
    "district": "Mumbai",
    "state": "Maharashtra",
    "location": {
      "latitude": 19.0760,
      "longitude": 72.8777,
      "address": "Mumbai, Maharashtra 400001"
    },
    "contactPerson": {
      "name": "Inspector Sharma",
      "designation": "SHO",
      "phone": "+91-9876543210",
      "email": "sharma@police.gov.in"
    }
  }'
```

**Via Dashboard:**
1. Login to dashboard
2. Navigate to **Stations** → **Add New**
3. Fill in the form
4. Click **Save**

### Register a New Device

```bash
# Install agent on device
cd /opt
sudo wget https://your-server.com/install-agent.sh
sudo chmod +x install-agent.sh

# Run installation
sudo ./install-agent.sh \
  --server-url https://monitor.police.gov.in \
  --station-id PS001 \
  --device-type CCTV \
  --auth-token abc123xyz789
```

---

## 📊 Default Dashboard Access

After installation:

**URL:** http://localhost:3001  
**Default Login:**
- Username: `admin`
- Password: `admin123` (change immediately!)

---

## 🔧 Common Configuration Tasks

### 1. Configure Email Alerts

Edit `server/.env`:
```env
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=alerts@yourorg.com
EMAIL_PASS=your-app-password
```

### 2. Configure SMS Alerts (Twilio)

```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_PHONE_NUMBER=+1234567890
```

### 3. Configure WhatsApp Alerts

```env
WHATSAPP_ENABLED=true
WHATSAPP_API_URL=https://api.whatsapp.com/v1
WHATSAPP_API_KEY=your-api-key
```

---

## 🧪 Testing the System

### 1. Test Server Health

```bash
curl http://localhost:3000/health
```

**Expected Output:**
```json
{
  "status": "OK",
  "timestamp": "2025-11-28T17:27:40.000Z",
  "connections": 5
}
```

### 2. Test Agent Connection

Check agent logs:
```bash
# If installed as service
sudo journalctl -u police-monitor-agent -f

# If running manually
# Check console output for:
# ✅ Connected to server
# ✅ Authentication successful
```

### 3. Test Dashboard

1. Open http://localhost:3001
2. Login with default credentials
3. You should see:
   - Device count
   - Online/offline status
   - Real-time metrics
   - Alert panel

---

## 📈 Monitoring the System

### View Server Logs

```bash
# Application logs
sudo journalctl -u police-monitor -f

# MongoDB logs
sudo tail -f /var/log/mongodb/mongod.log

# Redis logs
sudo tail -f /var/log/redis/redis-server.log
```

### View Agent Logs

```bash
# On police station device
sudo journalctl -u police-monitor-agent -f

# Or check file
sudo tail -f /var/log/police-monitor/agent.log
```

### Monitor System Resources

```bash
# CPU and Memory
htop

# Network connections
sudo netstat -tulpn | grep node

# MongoDB stats
mongo --eval "db.serverStatus()"
```

---

## 🐛 Troubleshooting

### Server Won't Start

**Check if port is already in use:**
```bash
sudo lsof -i :3000
```

**Kill existing process:**
```bash
sudo kill -9 <PID>
```

**Check MongoDB status:**
```bash
sudo systemctl status mongod
```

### Agent Can't Connect

**Test network connectivity:**
```bash
ping your-server.com
curl https://your-server.com/health
```

**Check firewall:**
```bash
sudo ufw status
sudo ufw allow 3000/tcp
```

**Verify configuration:**
```bash
cat /opt/police-monitor-agent/.env
```

### Dashboard Not Loading

**Check if server is running:**
```bash
curl http://localhost:3000/api/stats
```

**Rebuild dashboard:**
```bash
cd dashboard
rm -rf .next
npm run build
npm start
```

---

## 🔒 Security Checklist

Before going to production:

- [ ] Change default admin password
- [ ] Enable HTTPS with SSL certificate
- [ ] Configure firewall rules
- [ ] Enable MongoDB authentication
- [ ] Set strong JWT_SECRET
- [ ] Configure rate limiting
- [ ] Enable audit logging
- [ ] Setup backup automation
- [ ] Configure alerts for security events
- [ ] Review user permissions

---

## 🚀 Production Deployment Checklist

- [ ] Domain name configured
- [ ] SSL certificate installed
- [ ] Nginx reverse proxy setup
- [ ] MongoDB replica set configured
- [ ] Redis Sentinel setup
- [ ] Automated backups enabled
- [ ] Monitoring (Prometheus/Grafana) configured
- [ ] Log aggregation (ELK) setup
- [ ] Alert notifications configured
- [ ] Documentation updated
- [ ] Team training completed
- [ ] Disaster recovery plan tested

---

## 📞 Getting Help

**Documentation:** https://docs.policetech.gov.in  
**Support Email:** support@policetech.gov.in  
**Phone:** +91-XXXX-XXXXXX  
**Community:** https://community.policetech.gov.in

---

## 🎓 Next Steps

1. **Customize Dashboard**
   - Add your organization logo
   - Configure color scheme
   - Setup custom reports

2. **Configure Integrations**
   - Integrate with existing CCTV systems
   - Connect to FIR management systems
   - Setup biometric scanner monitoring

3. **Train Your Team**
   - Admin training
   - Officer training
   - IT staff training

4. **Scale Up**
   - Deploy to more stations
   - Add more device types
   - Enable advanced features

---

## 📚 Additional Resources

- [Full Deployment Guide](./DEPLOYMENT.md)
- [Architecture Documentation](./ARCHITECTURE.md)
- [API Documentation](./API.md)
- [Government Proposal](./GOVERNMENT_PROPOSAL.md)
- [FAQ](./FAQ.md)

---

**Happy Monitoring! 🚨**

---

**Author:** Matrix Agent  
**Version:** 1.0.0  
**Last Updated:** 2025-11-28
