# Monitoring & Observability Setup
## Police Station Remote Monitoring Platform v3.0

Complete monitoring stack setup using Prometheus, Grafana, and ELK.

---

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌──────────────┐
│ App Servers │────>│ Prometheus  │────>│   Grafana    │
│  (Metrics)  │     │  (Storage)  │     │ (Dashboard)  │
└─────────────┘     └─────────────┘     └──────────────┘
       │
       │ logs
       ▼
┌─────────────┐     ┌─────────────┐     ┌──────────────┐
│  Filebeat   │────>│Elasticsearch│────>│    Kibana    │
│ (Collector) │     │  (Storage)  │     │  (Search)    │
└─────────────┘     └─────────────┘     └──────────────┘
       │
       │ alerts
       ▼
┌──────────────────────────────────────────────────────┐
│           AlertManager + PagerDuty/Slack             │
└──────────────────────────────────────────────────────┘
```

---

## Prometheus Setup

### 1. Install Prometheus

```bash
# Download Prometheus
cd /opt
wget https://github.com/prometheus/prometheus/releases/download/v2.48.0/prometheus-2.48.0.linux-amd64.tar.gz
tar xvf prometheus-2.48.0.linux-amd64.tar.gz
sudo mv prometheus-2.48.0.linux-amd64 prometheus
cd prometheus

# Create user
sudo useradd --no-create-home --shell /bin/false prometheus
sudo chown -R prometheus:prometheus /opt/prometheus
```

### 2. Configure Prometheus

**/opt/prometheus/prometheus.yml:**

```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s
  external_labels:
    cluster: 'police-monitor-prod'
    environment: 'production'

# Alerting configuration
alerting:
  alertmanagers:
    - static_configs:
        - targets: ['localhost:9093']

# Load rules
rule_files:
  - "alerts/*.yml"

# Scrape configurations
scrape_configs:
  # Application metrics
  - job_name: 'police-monitor-api'
    static_configs:
      - targets: 
          - 'app1.police.local:5000'
          - 'app2.police.local:5000'
          - 'app3.police.local:5000'
        labels:
          service: 'api'
    metrics_path: '/metrics'
    scrape_interval: 10s

  # Node exporter (system metrics)
  - job_name: 'node-exporter'
    static_configs:
      - targets:
          - 'app1.police.local:9100'
          - 'app2.police.local:9100'
          - 'app3.police.local:9100'
          - 'mongo1.police.local:9100'
          - 'redis1.police.local:9100'
        labels:
          service: 'system'

  # MongoDB exporter
  - job_name: 'mongodb-exporter'
    static_configs:
      - targets:
          - 'mongo1.police.local:9216'
          - 'mongo2.police.local:9216'
          - 'mongo3.police.local:9216'
        labels:
          service: 'mongodb'

  # Redis exporter
  - job_name: 'redis-exporter'
    static_configs:
      - targets: ['redis1.police.local:9121']
        labels:
          service: 'redis'

  # Nginx exporter
  - job_name: 'nginx-exporter'
    static_configs:
      - targets: ['lb1.police.local:9113']
        labels:
          service: 'nginx'
```

### 3. Application Metrics Endpoint

**Add to server/server-enhanced.js:**

```javascript
const promClient = require('prom-client');

// Create a Registry
const register = new promClient.Registry();

// Add default metrics
promClient.collectDefaultMetrics({ register });

// Custom metrics
const httpRequestDuration = new promClient.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5]
});

const activeDevices = new promClient.Gauge({
    name: 'police_monitor_active_devices',
    help: 'Number of active devices'
});

const evidenceCollected = new promClient.Counter({
    name: 'police_monitor_evidence_collected_total',
    help: 'Total number of evidence collected'
});

const alertsSent = new promClient.Counter({
    name: 'police_monitor_alerts_sent_total',
    help: 'Total number of alerts sent',
    labelNames: ['severity', 'channel']
});

register.registerMetric(httpRequestDuration);
register.registerMetric(activeDevices);
register.registerMetric(evidenceCollected);
register.registerMetric(alertsSent);

// Middleware to track request duration
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = (Date.now() - start) / 1000;
        httpRequestDuration.labels(req.method, req.route?.path || req.path, res.statusCode).observe(duration);
    });
    next();
});

// Metrics endpoint
app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
});

// Update metrics periodically
setInterval(async () => {
    const deviceCount = await Device.countDocuments({ status: 'ACTIVE' });
    activeDevices.set(deviceCount);
}, 30000);

module.exports = { evidenceCollected, alertsSent }; // Export for use in other modules
```

### 4. Alert Rules

**/opt/prometheus/alerts/police-monitor.yml:**

```yaml
groups:
  - name: police_monitor_alerts
    interval: 30s
    rules:
      # API availability
      - alert: APIDown
        expr: up{job="police-monitor-api"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "API instance {{ $labels.instance }} is down"
          description: "Police Monitor API has been down for more than 1 minute"

      # High response time
      - alert: HighAPIResponseTime
        expr: histogram_quantile(0.95, http_request_duration_seconds_bucket{job="police-monitor-api"}) > 2
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High API response time on {{ $labels.instance }}"
          description: "95th percentile response time is {{ $value }}s"

      # High error rate
      - alert: HighErrorRate
        expr: rate(http_request_duration_seconds_count{status_code=~"5.."}[5m]) > 0.05
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High error rate on {{ $labels.instance }}"
          description: "Error rate is {{ $value }} errors/sec"

      # Database issues
      - alert: MongoDBDown
        expr: up{job="mongodb-exporter"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "MongoDB instance {{ $labels.instance }} is down"

      - alert: MongoDBReplicationLag
        expr: mongodb_replset_member_replication_lag > 10
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "MongoDB replication lag on {{ $labels.instance }}"
          description: "Replication lag is {{ $value }} seconds"

      # Redis issues
      - alert: RedisDown
        expr: up{job="redis-exporter"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Redis instance {{ $labels.instance }} is down"

      - alert: RedisMemoryUsageHigh
        expr: (redis_memory_used_bytes / redis_memory_max_bytes) > 0.9
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Redis memory usage high on {{ $labels.instance }}"

      # System resources
      - alert: HighCPUUsage
        expr: 100 - (avg by(instance) (irate(node_cpu_seconds_total{mode="idle"}[5m])) * 100) > 80
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "High CPU usage on {{ $labels.instance }}"
          description: "CPU usage is {{ $value }}%"

      - alert: HighMemoryUsage
        expr: (node_memory_MemTotal_bytes - node_memory_MemAvailable_bytes) / node_memory_MemTotal_bytes * 100 > 85
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "High memory usage on {{ $labels.instance }}"
          description: "Memory usage is {{ $value }}%"

      - alert: DiskSpaceLow
        expr: (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}) * 100 < 15
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Low disk space on {{ $labels.instance }}"
          description: "Only {{ $value }}% disk space available"

      # Application-specific
      - alert: NoDeviceHeartbeats
        expr: rate(police_monitor_device_heartbeat_total[5m]) == 0
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "No device heartbeats received"

      - alert: EvidenceIntegrityFailure
        expr: rate(police_monitor_evidence_integrity_failed_total[1h]) > 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Evidence integrity check failed"
```

### 5. Start Prometheus

```bash
# Create systemd service
sudo nano /etc/systemd/system/prometheus.service
```

```ini
[Unit]
Description=Prometheus Monitoring System
After=network.target

[Service]
User=prometheus
Group=prometheus
Type=simple
ExecStart=/opt/prometheus/prometheus \
    --config.file=/opt/prometheus/prometheus.yml \
    --storage.tsdb.path=/opt/prometheus/data \
    --web.console.templates=/opt/prometheus/consoles \
    --web.console.libraries=/opt/prometheus/console_libraries \
    --storage.tsdb.retention.time=90d
ExecReload=/bin/kill -HUP $MAINPID
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl start prometheus
sudo systemctl enable prometheus
sudo systemctl status prometheus

# Access Prometheus UI
# http://prometheus-server:9090
```

---

## Grafana Setup

### 1. Install Grafana

```bash
# Add Grafana repository
wget -q -O - https://packages.grafana.com/gpg.key | sudo apt-key add -
sudo add-apt-repository "deb https://packages.grafana.com/oss/deb stable main"

# Install
sudo apt update
sudo apt install -y grafana

# Start service
sudo systemctl start grafana-server
sudo systemctl enable grafana-server

# Access Grafana
# http://grafana-server:3000
# Default login: admin/admin
```

### 2. Configure Data Sources

**Prometheus Data Source (via Grafana UI or API):**

```bash
curl -X POST http://admin:admin@localhost:3000/api/datasources \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Prometheus",
    "type": "prometheus",
    "url": "http://localhost:9090",
    "access": "proxy",
    "isDefault": true
  }'
```

### 3. Import Dashboards

**Police Monitor Main Dashboard JSON:**

Create file: `/opt/grafana/dashboards/police-monitor-overview.json`

```json
{
  "dashboard": {
    "title": "Police Station Monitor - Overview",
    "tags": ["police-monitor", "overview"],
    "timezone": "browser",
    "panels": [
      {
        "title": "Active Devices",
        "targets": [
          {
            "expr": "police_monitor_active_devices"
          }
        ],
        "type": "stat"
      },
      {
        "title": "API Response Time (95th percentile)",
        "targets": [
          {
            "expr": "histogram_quantile(0.95, http_request_duration_seconds_bucket)"
          }
        ],
        "type": "graph"
      },
      {
        "title": "Evidence Collected (Rate)",
        "targets": [
          {
            "expr": "rate(police_monitor_evidence_collected_total[5m])"
          }
        ],
        "type": "graph"
      },
      {
        "title": "Alerts Sent by Severity",
        "targets": [
          {
            "expr": "sum by (severity) (rate(police_monitor_alerts_sent_total[5m]))"
          }
        ],
        "type": "pie"
      },
      {
        "title": "CPU Usage by Server",
        "targets": [
          {
            "expr": "100 - (avg by(instance) (irate(node_cpu_seconds_total{mode=\"idle\"}[5m])) * 100)"
          }
        ],
        "type": "graph"
      },
      {
        "title": "Memory Usage by Server",
        "targets": [
          {
            "expr": "(node_memory_MemTotal_bytes - node_memory_MemAvailable_bytes) / node_memory_MemTotal_bytes * 100"
          }
        ],
        "type": "graph"
      }
    ]
  }
}
```

**Import dashboard:**

```bash
curl -X POST http://admin:admin@localhost:3000/api/dashboards/db \
  -H "Content-Type: application/json" \
  -d @/opt/grafana/dashboards/police-monitor-overview.json
```

---

## Node Exporter Setup

```bash
# Install on each server
cd /opt
wget https://github.com/prometheus/node_exporter/releases/download/v1.7.0/node_exporter-1.7.0.linux-amd64.tar.gz
tar xvf node_exporter-1.7.0.linux-amd64.tar.gz
sudo mv node_exporter-1.7.0.linux-amd64/node_exporter /usr/local/bin/

# Create systemd service
sudo nano /etc/systemd/system/node_exporter.service
```

```ini
[Unit]
Description=Node Exporter
After=network.target

[Service]
Type=simple
ExecStart=/usr/local/bin/node_exporter
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl start node_exporter
sudo systemctl enable node_exporter
```

---

## AlertManager Setup

### 1. Install AlertManager

```bash
cd /opt
wget https://github.com/prometheus/alertmanager/releases/download/v0.26.0/alertmanager-0.26.0.linux-amd64.tar.gz
tar xvf alertmanager-0.26.0.linux-amd64.tar.gz
sudo mv alertmanager-0.26.0.linux-amd64 alertmanager
```

### 2. Configure AlertManager

**/opt/alertmanager/alertmanager.yml:**

```yaml
global:
  resolve_timeout: 5m
  smtp_smarthost: 'smtp.police.gov.in:587'
  smtp_from: 'alerts@police.gov.in'
  smtp_auth_username: 'alerts@police.gov.in'
  smtp_auth_password: 'PASSWORD'

route:
  group_by: ['alertname', 'cluster']
  group_wait: 10s
  group_interval: 10s
  repeat_interval: 12h
  receiver: 'default'
  routes:
    - match:
        severity: critical
      receiver: 'critical-alerts'
      continue: true
    - match:
        severity: warning
      receiver: 'warning-alerts'

receivers:
  - name: 'default'
    email_configs:
      - to: 'ops-team@police.gov.in'
        headers:
          Subject: '[Police Monitor] {{ .GroupLabels.alertname }}'

  - name: 'critical-alerts'
    email_configs:
      - to: 'ops-lead@police.gov.in,admin@police.gov.in'
        headers:
          Subject: '[CRITICAL] Police Monitor Alert'
    slack_configs:
      - api_url: 'https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK'
        channel: '#police-monitor-alerts'
        title: '{{ .GroupLabels.alertname }}'
        text: '{{ range .Alerts }}{{ .Annotations.description }}{{ end }}'

  - name: 'warning-alerts'
    email_configs:
      - to: 'ops-team@police.gov.in'
```

### 3. Start AlertManager

```bash
sudo nano /etc/systemd/system/alertmanager.service
```

```ini
[Unit]
Description=AlertManager
After=network.target

[Service]
User=prometheus
Type=simple
ExecStart=/opt/alertmanager/alertmanager \
    --config.file=/opt/alertmanager/alertmanager.yml \
    --storage.path=/opt/alertmanager/data
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl start alertmanager
sudo systemctl enable alertmanager
```

---

## ELK Stack (Optional but Recommended)

### Elasticsearch Setup

```bash
# Install Elasticsearch
wget https://artifacts.elastic.co/downloads/elasticsearch/elasticsearch-8.11.0-amd64.deb
sudo dpkg -i elasticsearch-8.11.0-amd64.deb

# Configure
sudo nano /etc/elasticsearch/elasticsearch.yml
```

```yaml
cluster.name: police-monitor-logs
node.name: es-node-1
network.host: 0.0.0.0
discovery.seed_hosts: ["es-node-1"]
cluster.initial_master_nodes: ["es-node-1"]
```

```bash
sudo systemctl start elasticsearch
sudo systemctl enable elasticsearch
```

### Filebeat Setup (on each app server)

```bash
# Install Filebeat
wget https://artifacts.elastic.co/downloads/beats/filebeat/filebeat-8.11.0-amd64.deb
sudo dpkg -i filebeat-8.11.0-amd64.deb

# Configure
sudo nano /etc/filebeat/filebeat.yml
```

```yaml
filebeat.inputs:
  - type: log
    enabled: true
    paths:
      - /var/log/police_monitor/app.log
      - /var/log/nginx/police_monitor_*.log
    fields:
      service: police-monitor
      environment: production

output.elasticsearch:
  hosts: ["elasticsearch:9200"]
  index: "police-monitor-logs-%{+yyyy.MM.dd}"

setup.kibana:
  host: "kibana:5601"
```

```bash
sudo systemctl start filebeat
sudo systemctl enable filebeat
```

---

## Monitoring Checklist

- [ ] Prometheus installed and running
- [ ] Grafana installed with dashboards
- [ ] Node exporters on all servers
- [ ] AlertManager configured
- [ ] Alert rules defined
- [ ] Email/Slack notifications working
- [ ] ELK stack configured (optional)
- [ ] Log rotation configured
- [ ] Metrics retention set (90 days)
- [ ] Access controls configured
- [ ] Backup monitoring data

---

**Version**: 3.0  
**Last Updated**: 2025-11-28  
**Author**: Matrix Agent
