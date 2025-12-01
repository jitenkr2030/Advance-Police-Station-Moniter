# Disaster Recovery Plan
## Police Station Remote Monitoring Platform v3.0

Comprehensive disaster recovery procedures to ensure business continuity and data integrity.

---

## Table of Contents
1. [Overview](#overview)
2. [Recovery Objectives](#recovery-objectives)
3. [Disaster Scenarios](#disaster-scenarios)
4. [Recovery Procedures](#recovery-procedures)
5. [Communication Plan](#communication-plan)
6. [Testing & Validation](#testing--validation)

---

## Overview

### Purpose
This Disaster Recovery Plan (DRP) ensures the Police Station Remote Monitoring Platform can be restored to full operational capacity following any catastrophic event.

### Scope
- Database failures (MongoDB)
- Cache failures (Redis)
- Application server failures
- Evidence storage corruption/loss
- Complete data center failure
- Network infrastructure failure
- Cyberattacks and ransomware

### Key Personnel

| Role | Name | Contact | Responsibility |
|------|------|---------|----------------|
| DR Coordinator | TBD | +91-XXXX-XXX monitoring@police.gov.in | Overall coordination |
| Technical Lead | TBD | +91-XXXX-XXXXXX | Technical decisions |
| Database Admin | TBD | +91-XXXX-XXXXXX | Database recovery |
| Security Officer | TBD | +91-XXXX-XXXXXX | Security validation |
| Communication Lead | TBD | +91-XXXX-XXXXXX | Stakeholder communication |

---

## Recovery Objectives

### RTO (Recovery Time Objective)
- **Critical Systems**: 2 hours
- **Database**: 1 hour
- **Full Platform**: 4 hours

### RPO (Recovery Point Objective)
- **Database**: < 15 minutes (continuous replication)
- **Evidence Files**: < 1 hour (scheduled backups)
- **Configuration**: < 24 hours

### Data Priority Levels

| Priority | Data Type | Recovery Time | Backup Frequency |
|----------|-----------|---------------|------------------|
| P0 | Evidence files, Chain of custody | Immediate | Real-time + Hourly |
| P1 | Active case data, Device status | < 30 min | Every 15 min |
| P2 | User accounts, Configuration | < 1 hour | Daily |
| P3 | Logs, Historical metrics | < 4 hours | Daily |

---

## Disaster Scenarios

### 1. Database Failure (MongoDB)

**Scenario**: Primary MongoDB node fails

**Detection**:
- Prometheus alert: `MongoDBDown`
- Application logs: Connection errors
- Health check endpoint returns 503

**Impact**:
- Write operations fail
- Read operations may continue (replica set)
- Evidence collection interrupted

**Recovery Procedure**:

```bash
# 1. Verify failure
mongosh --eval "rs.status()"

# 2. Promote secondary to primary
mongosh
rs.stepDown()  # On current primary if accessible
rs.status()    # Verify new primary

# 3. Restore failed node
sudo systemctl stop mongod
sudo rm -rf /var/lib/mongodb/*
mongorestore --uri="mongodb://admin:PASSWORD@new-primary:27017/admin" --oplogReplay

# 4. Re-add to replica set
mongosh --host new-primary
rs.add("recovered-node:27017")

# 5. Verify synchronization
rs.status()
```

**Recovery Time**: 15-30 minutes

---

### 2. Evidence Storage Corruption

**Scenario**: Evidence files corrupted or deleted

**Detection**:
- Evidence integrity checks fail
- Hash mismatches detected
- File system errors

**Impact**:
- Evidence unavailable
- Chain of custody compromised
- Legal implications

**Recovery Procedure**:

```bash
# 1. Stop evidence collection
pm2 stop police-monitor-api

# 2. Assess damage
cd /var/police_monitor/evidence
find . -type f -exec sha256sum {} \; > current_hashes.txt
diff current_hashes.txt /backup/evidence/evidence_YYYYMMDD.sha256

# 3. Restore from backup
rsync -av --progress /backup/evidence/latest/ /var/police_monitor/evidence/

# 4. Verify integrity
find /var/police_monitor/evidence -type f -exec sha256sum {} \; | \
    diff - /backup/evidence/evidence_YYYYMMDD.sha256

# 5. Restore database records
mongorestore --uri="mongodb://admin:PASSWORD@localhost:27017/police_monitor" \
    --collection=evidence \
    /backup/mongodb/YYYYMMDD/police_monitor/evidence.bson.gz

# 6. Restart application
pm2 restart police-monitor-api

# 7. Verify operations
curl -X POST https://monitor.police.gov.in/api/evidence/verify-all
```

**Recovery Time**: 1-2 hours (depending on data size)

---

### 3. Complete Server Failure

**Scenario**: Application server hardware failure

**Detection**:
- Server unresponsive
- Load balancer health checks fail
- Prometheus alert: `APIDown`

**Impact**:
- Reduced capacity
- Potential service degradation
- No impact if cluster has > 2 nodes

**Recovery Procedure**:

```bash
# 1. Remove failed server from load balancer
ssh lb1.police.local
sudo nano /etc/nginx/sites-available/police-monitor
# Comment out failed server
sudo nginx -t && sudo nginx -s reload

# 2. Provision new server
# Follow deployment guide: docs/DEPLOYMENT_GUIDE.md

# 3. Install application
ssh new-app-server
git clone https://github.com/your-org/police-station-monitor.git
cd police-station-monitor
npm install --production
cp /backup/config/config_YYYYMMDD/.env .

# 4. Start application
pm2 start ecosystem.config.js
pm2 save

# 5. Add to load balancer
ssh lb1.police.local
sudo nano /etc/nginx/sites-available/police-monitor
# Add new server
sudo nginx -t && sudo nginx -s reload

# 6. Verify
curl https://new-app-server:5000/health
```

**Recovery Time**: 30-45 minutes

---

### 4. Ransomware Attack

**Scenario**: Ransomware encrypts system files

**Detection**:
- Unusual file modifications
- Ransom notes
- File extensions changed
- System performance degradation

**Impact**:
- System unavailable
- Data potentially encrypted
- Evidence integrity at risk

**Recovery Procedure**:

```bash
# IMMEDIATE ACTIONS
# 1. ISOLATE affected systems
sudo ufw deny in
sudo systemctl stop nginx
pm2 stop all

# 2. PRESERVE evidence
dd if=/dev/sda of=/forensics/disk_image_$(date +%Y%m%d).dd bs=4M
sha256sum /forensics/disk_image_*.dd > /forensics/checksums.txt

# 3. NOTIFY security team
# Call security officer immediately
# File incident report

# RECOVERY PHASE
# 4. Rebuild systems from clean images
# Use backup infrastructure

# 5. Restore from PRE-ATTACK backups
# Identify last known good backup before attack

# 6. Restore database (to point before attack)
mongorestore --uri="mongodb://admin:PASSWORD@localhost:27017/police_monitor" \
    --oplogReplay \
    --oplogLimit "TIMESTAMP_BEFORE_ATTACK:1" \
    /backup/mongodb/SAFE_BACKUP/

# 7. Restore evidence files
rsync -av /backup/evidence/SAFE_BACKUP/ /var/police_monitor/evidence/

# 8. Verify integrity
./scripts/verify-evidence-integrity.sh

# 9. Security hardening
./scripts/server-hardening.sh
# Change all passwords
# Update firewall rules
# Install additional monitoring

# 10. Gradual service restoration
pm2 start police-monitor-api --instances 1
# Monitor for 24 hours before full restoration
```

**Recovery Time**: 4-8 hours

**Post-Incident**: Full security audit required

---

### 5. Complete Data Center Failure

**Scenario**: Primary data center becomes unavailable

**Detection**:
- All systems unreachable
- Network connectivity lost
- Multiple alert triggers

**Impact**:
- Complete service outage
- No access to primary systems
- Failover to DR site required

**Recovery Procedure**:

```bash
# PHASE 1: ACTIVATE DR SITE (DR Coordinator)
# 1. Declare disaster
# 2. Notify all stakeholders
# 3. Activate DR team

# PHASE 2: DNS FAILOVER (Network Admin)
# Update DNS to point to DR site
# Example with Cloudflare
curl -X PUT "https://api.cloudflare.com/client/v4/zones/ZONE_ID/dns_records/RECORD_ID" \
  -H "Authorization: Bearer API_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"type":"A","name":"monitor.police.gov.in","content":"DR_SITE_IP"}'

# PHASE 3: DATABASE RESTORATION (Database Admin)
# Promote DR MongoDB replica to primary
ssh dr-mongo.police.local
mongosh
rs.stepDown()  # On current primary
cfg = rs.conf()
cfg.members[0].priority = 2  # Set DR node as primary
rs.reconfig(cfg)

# PHASE 4: APPLICATION STARTUP (Technical Lead)
# Start application on DR servers
ssh dr-app1.police.local
pm2 start ecosystem.config.js

# PHASE 5: VERIFICATION (All)
# Verify all services
curl https://monitor.police.gov.in/health
curl https://monitor.police.gov.in/api/devices

# Test critical workflows
./scripts/smoke-test.sh

# PHASE 6: MONITORING (Ops Team)
# Intensive monitoring for 48 hours
# Daily status reports

# PHASE 7: RETURN TO PRIMARY (When available)
# Reverse failover procedure
# Synchronize data
# Switch DNS back
# Resume normal operations
```

**Recovery Time**: 2-4 hours

---

## Communication Plan

### Notification Hierarchy

**Level 1 - Minor Incident (< 30 min impact)**
- Technical team only
- Slack notification
- Internal incident log

**Level 2 - Major Incident (30 min - 2 hour impact)**
- Technical team
- Management
- Affected police stations
- Email + SMS notifications

**Level 3 - Critical Incident (> 2 hour impact)**
- All stakeholders
- Executive leadership
- Police commissioner office
- Press release (if required)
- Multi-channel notifications

### Communication Templates

**Email Template - Service Disruption:**

```
Subject: [URGENT] Police Monitor Platform Service Disruption

Dear Stakeholders,

This is to inform you that the Police Station Remote Monitoring Platform 
is currently experiencing a service disruption.

Incident Details:
- Start Time: [TIMESTAMP]
- Impact: [DESCRIPTION]
- Affected Services: [LIST]
- Estimated Recovery: [TIME]

Current Status:
[STATUS UPDATE]

Actions Being Taken:
[RECOVERY ACTIONS]

We will provide updates every 30 minutes until the issue is resolved.

For urgent assistance, please contact:
- Technical Support: +91-XXXX-XXXXXX
- Emergency Hotline: +91-XXXX-XXXXXX

Regards,
Police Monitor Platform Operations Team
```

---

## Testing & Validation

### Regular DR Tests

**Monthly Tests:**
- [ ] Backup restoration test
- [ ] Database failover test
- [ ] Alert system verification

**Quarterly Tests:**
- [ ] Full DR site activation
- [ ] Communication plan execution
- [ ] Complete recovery simulation

**Annual Tests:**
- [ ] Full disaster simulation
- [ ] Multi-site failure scenario
- [ ] Complete runbook validation

### Test Documentation

After each test, document:
1. Test date and duration
2. Participants
3. Scenarios tested
4. Issues discovered
5. Recovery time actual vs. target
6. Lessons learned
7. Action items

### DR Drill Template

```markdown
## DR Drill Report

**Date**: YYYY-MM-DD
**Scenario**: [Description]
**Participants**: [Names]

**Timeline**:
- 00:00 - Incident declared
- 00:15 - Team assembled
- 00:30 - Assessment complete
- 01:00 - Recovery initiated
- 02:00 - Services restored
- 02:30 - Verification complete

**Metrics**:
- RTO Target: X hours
- RTO Actual: Y hours
- RPO Target: X minutes
- RPO Actual: Y minutes

**Issues Identified**:
1. [Issue 1]
2. [Issue 2]

**Action Items**:
1. [Action 1] - Owner: [Name] - Due: [Date]
2. [Action 2] - Owner: [Name] - Due: [Date]

**Approval**:
DR Coordinator: _____________ Date: _______
Technical Lead: _____________ Date: _______
```

---

## Appendix

### A. Emergency Contacts

| Name | Role | Mobile | Email |
|------|------|--------|-------|
| [Name] | DR Coordinator | +91-XXXX-XXXXXX | [email] |
| [Name] | Technical Lead | +91-XXXX-XXXXXX | [email] |
| [Name] | Database Admin | +91-XXXX-XXXXXX | [email] |

### B. Critical System Information

**Production Environment:**
- Load Balancer: lb1.police.local (10.0.1.10)
- App Servers: app1-3.police.local (10.0.2.10-12)
- Database: mongo1-3.police.local (10.0.3.10-12)
- Redis: redis1.police.local (10.0.4.10)

**DR Environment:**
- Load Balancer: dr-lb1.police.local (10.1.1.10)
- App Servers: dr-app1-3.police.local (10.1.2.10-12)
- Database: dr-mongo1-3.police.local (10.1.3.10-12)

### C. Backup Locations

- **Local**: /backup/police_monitor
- **Remote**: backup.police.gov.in:/mnt/backups
- **Cloud**: s3://police-monitor-backups
- **Offsite**: [Physical location address]

### D. Vendor Contacts

| Vendor | Service | Support Contact |
|--------|---------|-----------------|
| MongoDB Inc. | Database | enterprise-support@mongodb.com |
| AWS | Cloud Infrastructure | [Support Portal] |
| [ISP Name] | Network | [Contact] |

---

## Version Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-11-28 | Matrix Agent | Initial version |
| | | | |

---

## Approval

**Prepared by**: ________________________  **Date**: ____________

**Reviewed by**: ________________________  **Date**: ____________

**Approved by**: ________________________  **Date**: ____________

---

**Next Review Date**: [6 months from approval]

---

**Version**: 3.0  
**Last Updated**: 2025-11-28  
**Author**: Matrix Agent
