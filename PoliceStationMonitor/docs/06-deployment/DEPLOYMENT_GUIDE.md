# Production Deployment Guide
## Police Station Remote Monitoring Platform v3.0

Complete guide for deploying the platform to production environments.

---

## Table of Contents
1. [Pre-Deployment Checklist](#pre-deployment-checklist)
2. [Infrastructure Requirements](#infrastructure-requirements)
3. [Installation Steps](#installation-steps)
4. [Configuration](#configuration)
5. [SSL/TLS Setup](#ssltls-setup)
6. [Server Hardening](#server-hardening)
7. [Monitoring Setup](#monitoring-setup)
8. [Backup Configuration](#backup-configuration)
9. [Disaster Recovery](#disaster-recovery)
10. [Post-Deployment](#post-deployment)

---

## Pre-Deployment Checklist

### Code Quality
- [ ] All unit tests passing (`npm run test:unit`)
- [ ] All integration tests passing (`npm run test:integration`)
- [ ] Code coverage > 80%
- [ ] Load testing completed (`npm run test:load`)
- [ ] Security audit passed (`npm run test:security`)
- [ ] Penetration testing completed
- [ ] Code review approved
- [ ] No critical vulnerabilities (run `npm audit`)

### Documentation
- [ ] API documentation up-to-date
- [ ] README.md complete
- [ ] Environment variables documented
- [ ] Architecture diagrams updated
- [ ] Runbooks prepared
- [ ] Incident response plan ready

### Infrastructure
- [ ] Production servers provisioned
- [ ] Database cluster ready
- [ ] Redis cluster configured
- [ ] Load balancer setup complete
- [ ] Firewall rules configured
- [ ] DNS records created
- [ ] SSL certificates obtained
- [ ] Backup storage configured
- [ ] Monitoring tools installed

---

## Infrastructure Requirements

### Recommended Production Architecture

```
                     ┌─────────────────┐
                     │   DNS/CDN       │
                     │  Cloudflare     │
                     └────────┬────────┘
                              │
                     ┌────────▼────────┐
                     │ Load Balancer   │
                     │   (Nginx)       │
                     └────┬───────┬────┘
                          │       │
              ┌───────────┴───┐   └───────────┬───────────┐
              │               │               │           │
       ┌──────▼──────┐ ┌─────▼──────┐ ┌──────▼──────┐   │
       │ App Server  │ │ App Server │ │ App Server  │   │
       │   Node.js   │ │  Node.js   │ │  Node.js    │   │
       │    (PM2)    │ │   (PM2)    │ │   (PM2)     │   │
       └──────┬──────┘ └─────┬──────┘ └──────┬──────┘   │
              │              │               │           │
              └──────────────┴───────────────┴───────────┘
                              │
                 ┌────────────┴────────────┐
                 │                         │
          ┌──────▼─────┐          ┌───────▼────────┐
          │  MongoDB   │          │  Redis Cluster │
          │  Replica   │          │   (Caching)    │
          │    Set     │          └────────────────┘
          └────────────┘
                 │
          ┌──────▼─────┐
          │  Backup    │
          │  Storage   │
          └────────────┘
```

### Server Specifications

**Application Servers (3+ instances):**
- CPU: 8 cores
- RAM: 16 GB
- Storage: 100 GB SSD
- OS: Ubuntu 22.04 LTS
- Network: 1 Gbps

**Database Server (MongoDB Replica Set):**
- CPU: 16 cores
- RAM: 64 GB
- Storage: 1 TB NVMe SSD
- OS: Ubuntu 22.04 LTS
- Network: 10 Gbps

**Redis Cache Cluster:**
- CPU: 4 cores
- RAM: 32 GB
- Storage: 100 GB SSD
- OS: Ubuntu 22.04 LTS

**Load Balancer:**
- CPU: 4 cores
- RAM: 8 GB
- Storage: 50 GB SSD
- OS: Ubuntu 22.04 LTS

---

## Installation Steps

### 1. System Preparation

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install build essentials
sudo apt install -y build-essential git python3 python3-pip

# Install PM2 process manager
sudo npm install -g pm2

# Install monitoring tools
sudo apt install -y htop iotop nethogs

# Create application user
sudo useradd -m -s /bin/bash policeapp
sudo usermod -aG sudo policeapp
```

### 2. Clone and Setup Application

```bash
# Switch to application user
sudo su - policeapp

# Clone repository
git clone https://github.com/your-org/police-station-monitor.git
cd police-station-monitor

# Checkout production branch
git checkout main

# Install dependencies
npm install --production

# Create required directories
mkdir -p logs evidence forensics backups temp
chmod 700 evidence forensics
```

### 3. Database Setup

**MongoDB Replica Set Setup:**

```bash
# Install MongoDB 7.0
wget -qO - https://www.mongodb.org/static/pgp/server-7.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt update
sudo apt install -y mongodb-org

# Configure replica set (on each MongoDB server)
sudo nano /etc/mongod.conf
```

**mongod.conf:**

```yaml
net:
  port: 27017
  bindIp: 0.0.0.0

security:
  authorization: enabled
  keyFile: /etc/mongodb-keyfile

replication:
  replSetName: "policeMonitorRS"

storage:
  dbPath: /var/lib/mongodb
  journal:
    enabled: true
  wiredTiger:
    engineConfig:
      cacheSizeGB: 48
```

**Initialize Replica Set:**

```bash
# Generate keyfile for replica set authentication
openssl rand -base64 756 > /etc/mongodb-keyfile
sudo chown mongodb:mongodb /etc/mongodb-keyfile
sudo chmod 400 /etc/mongodb-keyfile

# Start MongoDB
sudo systemctl start mongod
sudo systemctl enable mongod

# Initialize replica set (on primary only)
mongosh
```

```javascript
rs.initiate({
  _id: "policeMonitorRS",
  members: [
    { _id: 0, host: "mongo1.police.local:27017", priority: 2 },
    { _id: 1, host: "mongo2.police.local:27017", priority: 1 },
    { _id: 2, host: "mongo3.police.local:27017", priority: 1 }
  ]
});

// Create admin user
use admin
db.createUser({
  user: "admin",
  pwd: "STRONG_PASSWORD_HERE",
  roles: [ { role: "root", db: "admin" } ]
});

// Create application user
use police_monitor
db.createUser({
  user: "policeapp",
  pwd: "STRONG_PASSWORD_HERE",
  roles: [
    { role: "readWrite", db: "police_monitor" },
    { role: "dbAdmin", db: "police_monitor" }
  ]
});
```

### 4. Redis Cluster Setup

```bash
# Install Redis
sudo apt install -y redis-server

# Configure Redis
sudo nano /etc/redis/redis.conf
```

**redis.conf:**

```conf
bind 0.0.0.0
port 6379
requirepass YOUR_REDIS_PASSWORD
maxmemory 24gb
maxmemory-policy allkeys-lru
save 900 1
save 300 10
save 60 10000
```

```bash
# Start Redis
sudo systemctl start redis-server
sudo systemctl enable redis-server
```

### 5. Environment Configuration

```bash
# Create production environment file
cp .env.example .env
nano .env
```

**Production .env:**

```bash
# Node Environment
NODE_ENV=production
PORT=5000

# MongoDB Configuration
MONGODB_URI=mongodb://policeapp:PASSWORD@mongo1:27017,mongo2:27017,mongo3:27017/police_monitor?replicaSet=policeMonitorRS&authSource=police_monitor

# Redis Configuration
REDIS_URL=redis://:YOUR_REDIS_PASSWORD@redis.police.local:6379

# JWT Configuration
JWT_SECRET=GENERATE_STRONG_SECRET_HERE
JWT_EXPIRY=2h

# Security
SESSION_SECRET=GENERATE_STRONG_SECRET_HERE
ENCRYPTION_KEY=GENERATE_32_BYTE_KEY_HERE

# Email Configuration (for alerts)
SMTP_HOST=smtp.gov.in
SMTP_PORT=587
SMTP_USER=alerts@police.gov.in
SMTP_PASSWORD=EMAIL_PASSWORD
SMTP_FROM=Police Monitoring System <alerts@police.gov.in>

# SMS Configuration (Twilio)
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+91XXXXXXXXXX

# Evidence Storage
EVIDENCE_STORAGE_PATH=/var/police_monitor/evidence
FORENSICS_STORAGE_PATH=/var/police_monitor/forensics
MAX_EVIDENCE_SIZE=104857600  # 100MB

# Remote Desktop
REMOTE_DESKTOP_ENABLED=true
REMOTE_DESKTOP_PORT_RANGE=15000-16000

# BIOS Monitoring
BIOS_MONITORING_ENABLED=true
BIOS_CHECK_INTERVAL=86400  # 24 hours

# Intel AMT
AMT_ENABLED=true
AMT_PORT=16992

# Monitoring
PROMETHEUS_PORT=9090
METRICS_ENABLED=true

# Logging
LOG_LEVEL=info
LOG_FILE=/var/log/police_monitor/app.log
```

### 6. Start Application with PM2

```bash
# Create PM2 ecosystem file
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'police-monitor-api',
      script: './server/server-enhanced.js',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 5000
      },
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      max_memory_restart: '2G',
      min_uptime: '10s',
      max_restarts: 10,
      autorestart: true,
      watch: false,
      ignore_watch: ['node_modules', 'logs', 'evidence'],
      merge_logs: true
    }
  ]
};
EOF

# Start application
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup systemd
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u policeapp --hp /home/policeapp

# Check status
pm2 status
pm2 logs
```

---

## Configuration

### Load Balancer (Nginx)

```bash
# Install Nginx
sudo apt install -y nginx

# Create configuration
sudo nano /etc/nginx/sites-available/police-monitor
```

```nginx
upstream police_monitor_backend {
    least_conn;
    server app1.police.local:5000 max_fails=3 fail_timeout=30s;
    server app2.police.local:5000 max_fails=3 fail_timeout=30s;
    server app3.police.local:5000 max_fails=3 fail_timeout=30s;
}

# Rate limiting
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;
limit_req_zone $binary_remote_addr zone=auth_limit:10m rate=5r/m;

server {
    listen 80;
    server_name monitor.police.gov.in;
    
    # Redirect to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name monitor.police.gov.in;

    # SSL Configuration
    ssl_certificate /etc/letsencrypt/live/monitor.police.gov.in/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/monitor.police.gov.in/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384';
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';" always;

    # Logging
    access_log /var/log/nginx/police_monitor_access.log;
    error_log /var/log/nginx/police_monitor_error.log;

    # Compression
    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css text/xml text/javascript application/json application/javascript application/xml+rss;

    # API endpoints
    location /api/ {
        limit_req zone=api_limit burst=20 nodelay;
        
        proxy_pass http://police_monitor_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Authentication endpoints (stricter rate limiting)
    location /api/auth/ {
        limit_req zone=auth_limit burst=5 nodelay;
        
        proxy_pass http://police_monitor_backend;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # WebSocket support
    location /ws/ {
        proxy_pass http://police_monitor_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 86400;
    }

    # Health check endpoint
    location /health {
        proxy_pass http://police_monitor_backend;
        access_log off;
    }

    # Static files (if any)
    location /static/ {
        alias /var/www/police_monitor/static/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

```bash
# Enable site
sudo ln -s /etc/nginx/sites-available/police-monitor /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
sudo systemctl enable nginx
```

---

## SSL/TLS Setup

### Using Let's Encrypt (Certbot)

```bash
# Install Certbot
sudo apt install -y certbot python3-certbot-nginx

# Obtain certificate
sudo certbot --nginx -d monitor.police.gov.in

# Test auto-renewal
sudo certbot renew --dry-run

# Auto-renewal is configured via systemd timer
sudo systemctl list-timers | grep certbot
```

### Manual Certificate Installation

```bash
# Copy certificates
sudo mkdir -p /etc/ssl/police_monitor
sudo cp fullchain.pem /etc/ssl/police_monitor/
sudo cp privkey.pem /etc/ssl/police_monitor/
sudo chmod 600 /etc/ssl/police_monitor/privkey.pem

# Update Nginx configuration
sudo nano /etc/nginx/sites-available/police-monitor
# Update ssl_certificate and ssl_certificate_key paths
```

---

## Server Hardening

### Firewall Configuration (UFW)

```bash
# Enable firewall
sudo ufw default deny incoming
sudo ufw default allow outgoing

# Allow SSH (change port if using non-standard)
sudo ufw allow 22/tcp

# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Allow application ports (only from load balancer)
sudo ufw allow from <LOAD_BALANCER_IP> to any port 5000

# Allow MongoDB (only from app servers)
sudo ufw allow from <APP_SERVER_IP> to any port 27017

# Allow Redis (only from app servers)
sudo ufw allow from <APP_SERVER_IP> to any port 6379

# Enable firewall
sudo ufw enable
sudo ufw status
```

### SSH Hardening

```bash
sudo nano /etc/ssh/sshd_config
```

```conf
# Disable root login
PermitRootLogin no

# Use SSH keys only
PasswordAuthentication no
PubkeyAuthentication yes

# Limit users
AllowUsers policeapp admin

# Change default port (optional but recommended)
Port 2222

# Disable X11 forwarding
X11Forwarding no

# Set idle timeout
ClientAliveInterval 300
ClientAliveCountMax 2
```

```bash
sudo systemctl restart sshd
```

### Fail2Ban (Brute Force Protection)

```bash
# Install Fail2Ban
sudo apt install -y fail2ban

# Configure
sudo cp /etc/fail2ban/jail.conf /etc/fail2ban/jail.local
sudo nano /etc/fail2ban/jail.local
```

```ini
[sshd]
enabled = true
port = 2222
filter = sshd
logpath = /var/log/auth.log
maxretry = 3
bantime = 3600

[nginx-http-auth]
enabled = true
filter = nginx-http-auth
logpath = /var/log/nginx/error.log
maxretry = 5
bantime = 3600

[nginx-limit-req]
enabled = true
filter = nginx-limit-req
logpath = /var/log/nginx/error.log
maxretry = 10
bantime = 600
```

```bash
sudo systemctl start fail2ban
sudo systemctl enable fail2ban
sudo fail2ban-client status
```

### System Updates

```bash
# Enable automatic security updates
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades

# Configure
sudo nano /etc/apt/apt.conf.d/50unattended-upgrades
```

```
Unattended-Upgrade::Allowed-Origins {
    "${distro_id}:${distro_codename}-security";
    "${distro_id}ESMApps:${distro_codename}-apps-security";
};
Unattended-Upgrade::AutoFixInterruptedDpkg "true";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
Unattended-Upgrade::Automatic-Reboot "false";
```

---

## Monitoring Setup

### Prometheus Configuration

See detailed monitoring setup in: <filepath>docs/MONITORING_SETUP.md</filepath>

**Quick Start:**

```bash
# Install Prometheus
wget https://github.com/prometheus/prometheus/releases/download/v2.48.0/prometheus-2.48.0.linux-amd64.tar.gz
tar xvf prometheus-2.48.0.linux-amd64.tar.gz
sudo mv prometheus-2.48.0.linux-amd64 /opt/prometheus
cd /opt/prometheus

# Create configuration
cat > prometheus.yml << EOF
global:
  scrape_interval: 15s
  evaluation_interval: 15s

scrape_configs:
  - job_name: 'police-monitor'
    static_configs:
      - targets: ['app1:5000', 'app2:5000', 'app3:5000']
  
  - job_name: 'node-exporter'
    static_configs:
      - targets: ['app1:9100', 'app2:9100', 'app3:9100']
EOF

# Start Prometheus
./prometheus --config.file=prometheus.yml &
```

---

## Backup Configuration

### Automated MongoDB Backup

```bash
# Create backup script
sudo nano /usr/local/bin/backup-mongodb.sh
```

```bash
#!/bin/bash
# MongoDB Backup Script for Police Monitor Platform

BACKUP_DIR="/backup/mongodb"
DATE=$(date +%Y%m%d_%H%M%S)
MONGO_URI="mongodb://admin:PASSWORD@localhost:27017/admin"
RETENTION_DAYS=30

# Create backup directory
mkdir -p "$BACKUP_DIR/$DATE"

# Perform backup
mongodump --uri="$MONGO_URI" --out="$BACKUP_DIR/$DATE" --gzip

# Create archive
cd "$BACKUP_DIR"
tar -czf "backup_$DATE.tar.gz" "$DATE"
rm -rf "$DATE"

# Upload to remote storage (S3/NFS)
# aws s3 cp "backup_$DATE.tar.gz" s3://police-backups/mongodb/

# Remove old backups
find "$BACKUP_DIR" -name "backup_*.tar.gz" -mtime +$RETENTION_DAYS -delete

echo "Backup completed: backup_$DATE.tar.gz"
```

```bash
sudo chmod +x /usr/local/bin/backup-mongodb.sh

# Schedule daily backups
sudo crontab -e
```

```cron
# MongoDB backup at 2 AM daily
0 2 * * * /usr/local/bin/backup-mongodb.sh >> /var/log/mongodb-backup.log 2>&1

# Evidence files backup at 3 AM daily
0 3 * * * rsync -avz /var/police_monitor/evidence/ /backup/evidence/
```

---

## Disaster Recovery

### Recovery Procedures

See complete disaster recovery plan: <filepath>docs/DISASTER_RECOVERY.md</filepath>

**Database Restore:**

```bash
# Stop application
pm2 stop all

# Restore from backup
mongorestore --uri="mongodb://admin:PASSWORD@localhost:27017/admin" --gzip --drop /backup/mongodb/20251128_020000

# Verify data integrity
mongosh police_monitor
db.devices.count()
db.evidence.count()

# Restart application
pm2 restart all
```

---

## Post-Deployment

### Verification Steps

```bash
# 1. Check application status
pm2 status
pm2 logs --lines 50

# 2. Verify database connection
curl http://localhost:5000/health

# 3. Test API endpoints
curl -X POST https://monitor.police.gov.in/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"test","password":"test"}'

# 4. Check system resources
htop
df -h
free -h

# 5. Monitor logs
tail -f /var/log/police_monitor/app.log
tail -f /var/log/nginx/police_monitor_access.log

# 6. Verify SSL
openssl s_client -connect monitor.police.gov.in:443 -servername monitor.police.gov.in

# 7. Run health checks
npm run test:integration
```

### Performance Tuning

```bash
# Optimize Node.js
export NODE_OPTIONS="--max-old-space-size=4096 --max-http-header-size=16384"

# Kernel tuning for high-performance networking
sudo nano /etc/sysctl.conf
```

```conf
# Network tuning
net.core.somaxconn = 65535
net.ipv4.tcp_max_syn_backlog = 8192
net.ipv4.ip_local_port_range = 10000 65535
net.ipv4.tcp_tw_reuse = 1
net.ipv4.tcp_fin_timeout = 15

# File descriptors
fs.file-max = 2097152
```

```bash
sudo sysctl -p
```

---

## Troubleshooting

### Common Issues

**Issue: High memory usage**
```bash
# Check memory leaks
pm2 monit
# Restart if needed
pm2 restart all
```

**Issue: Database connection errors**
```bash
# Check MongoDB status
sudo systemctl status mongod
# Check replica set status
mongosh --eval "rs.status()"
```

**Issue: Nginx 502 Bad Gateway**
```bash
# Check backend servers
pm2 status
# Check Nginx error logs
sudo tail -f /var/log/nginx/error.log
```

---

## Security Maintenance

### Regular Tasks

**Weekly:**
- [ ] Review access logs
- [ ] Check for suspicious activities
- [ ] Verify backup completion
- [ ] Review security alerts

**Monthly:**
- [ ] Update system packages
- [ ] Review user accounts
- [ ] Audit evidence integrity
- [ ] Test disaster recovery
- [ ] Review SSL certificate expiry

**Quarterly:**
- [ ] Penetration testing
- [ ] Security audit
- [ ] Performance review
- [ ] Capacity planning

---

## Support & Contacts

**Technical Support:**
- Email: support@police-monitor.gov.in
- Emergency: +91-XXXX-XXXXXX

**Escalation:**
- L1 Support: 24/7 monitoring team
- L2 Support: DevOps team (response: 2 hours)
- L3 Support: Core development team (response: 4 hours)

---

**Version**: 3.0  
**Last Updated**: 2025-11-28  
**Author**: Matrix Agent
