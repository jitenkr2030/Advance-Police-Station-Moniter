#!/bin/bash
###############################################################################
# Automated Backup Script for Police Station Remote Monitoring Platform v3.0
# 
# This script performs comprehensive backups of:
# - MongoDB database
# - Redis data
# - Evidence files
# - Application logs
# - Configuration files
#
# Usage: ./backup-automation.sh [full|incremental|database|files]
###############################################################################

set -euo pipefail

# Configuration
BACKUP_ROOT="/backup/police_monitor"
BACKUP_TYPE="${1:-full}"
DATE=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=30
LOG_FILE="/var/log/police_monitor/backup.log"

# Directories
MONGODB_BACKUP_DIR="$BACKUP_ROOT/mongodb"
REDIS_BACKUP_DIR="$BACKUP_ROOT/redis"
EVIDENCE_BACKUP_DIR="$BACKUP_ROOT/evidence"
LOGS_BACKUP_DIR="$BACKUP_ROOT/logs"
CONFIG_BACKUP_DIR="$BACKUP_ROOT/config"

# Remote storage (optional - configure as needed)
REMOTE_BACKUP_ENABLED=false
REMOTE_BACKUP_HOST="backup.police.gov.in"
REMOTE_BACKUP_USER="backup"
REMOTE_BACKUP_PATH="/mnt/backups/police_monitor"

# S3 backup (optional)
S3_BACKUP_ENABLED=false
S3_BUCKET="s3://police-monitor-backups"

# MongoDB configuration
MONGO_URI="mongodb://backup_user:PASSWORD@localhost:27017/admin"
MONGO_DB="police_monitor"

# Redis configuration
REDIS_HOST="localhost"
REDIS_PORT=6379
REDIS_PASSWORD="YOUR_REDIS_PASSWORD"

# Evidence files path
EVIDENCE_PATH="/var/police_monitor/evidence"
FORENSICS_PATH="/var/police_monitor/forensics"

# Application paths
APP_PATH="/home/policeapp/police-station-monitor"
LOG_PATH="/var/log/police_monitor"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

###############################################################################
# Functions
###############################################################################

log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1" | tee -a "$LOG_FILE"
}

log_error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR:${NC} $1" | tee -a "$LOG_FILE"
}

log_warning() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING:${NC} $1" | tee -a "$LOG_FILE"
}

check_disk_space() {
    local required_space=$1
    local available_space=$(df -BG "$BACKUP_ROOT" | awk 'NR==2 {print $4}' | sed 's/G//')
    
    if [ "$available_space" -lt "$required_space" ]; then
        log_error "Insufficient disk space. Required: ${required_space}GB, Available: ${available_space}GB"
        exit 1
    fi
}

create_directories() {
    log "Creating backup directories..."
    mkdir -p "$MONGODB_BACKUP_DIR"
    mkdir -p "$REDIS_BACKUP_DIR"
    mkdir -p "$EVIDENCE_BACKUP_DIR"
    mkdir -p "$LOGS_BACKUP_DIR"
    mkdir -p "$CONFIG_BACKUP_DIR"
}

backup_mongodb() {
    log "Starting MongoDB backup..."
    local backup_path="$MONGODB_BACKUP_DIR/$DATE"
    
    # Create backup
    mongodump --uri="$MONGO_URI" --db="$MONGO_DB" --out="$backup_path" --gzip --quiet
    
    if [ $? -eq 0 ]; then
        # Create archive
        tar -czf "$MONGODB_BACKUP_DIR/mongodb_$DATE.tar.gz" -C "$MONGODB_BACKUP_DIR" "$DATE"
        rm -rf "$backup_path"
        
        local backup_size=$(du -sh "$MONGODB_BACKUP_DIR/mongodb_$DATE.tar.gz" | cut -f1)
        log "MongoDB backup completed successfully. Size: $backup_size"
        
        # Verify backup integrity
        if tar -tzf "$MONGODB_BACKUP_DIR/mongodb_$DATE.tar.gz" > /dev/null 2>&1; then
            log "MongoDB backup integrity verified"
        else
            log_error "MongoDB backup integrity check failed"
            return 1
        fi
    else
        log_error "MongoDB backup failed"
        return 1
    fi
}

backup_redis() {
    log "Starting Redis backup..."
    local backup_path="$REDIS_BACKUP_DIR/redis_$DATE.rdb"
    
    # Trigger Redis background save
    redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" -a "$REDIS_PASSWORD" --no-auth-warning BGSAVE
    
    # Wait for save to complete
    while [ "$(redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" -a "$REDIS_PASSWORD" --no-auth-warning LASTSAVE)" == "$(redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" -a "$REDIS_PASSWORD" --no-auth-warning LASTSAVE)" ]; do
        sleep 1
    done
    
    # Copy RDB file
    cp /var/lib/redis/dump.rdb "$backup_path"
    gzip "$backup_path"
    
    if [ $? -eq 0 ]; then
        local backup_size=$(du -sh "$backup_path.gz" | cut -f1)
        log "Redis backup completed successfully. Size: $backup_size"
    else
        log_error "Redis backup failed"
        return 1
    fi
}

backup_evidence() {
    log "Starting evidence files backup..."
    local backup_path="$EVIDENCE_BACKUP_DIR/evidence_$DATE"
    
    # Calculate total size
    local total_size=$(du -sh "$EVIDENCE_PATH" 2>/dev/null | cut -f1)
    log "Evidence files total size: $total_size"
    
    # Incremental backup using rsync
    if [ "$BACKUP_TYPE" == "incremental" ]; then
        rsync -av --progress --delete \
            --exclude='*.tmp' \
            --exclude='temp/*' \
            --link-dest="$EVIDENCE_BACKUP_DIR/latest" \
            "$EVIDENCE_PATH/" "$backup_path/"
    else
        # Full backup
        rsync -av --progress \
            --exclude='*.tmp' \
            --exclude='temp/*' \
            "$EVIDENCE_PATH/" "$backup_path/"
    fi
    
    if [ $? -eq 0 ]; then
        # Create symlink to latest backup
        ln -sfn "$backup_path" "$EVIDENCE_BACKUP_DIR/latest"
        
        # Create checksum file for integrity verification
        find "$backup_path" -type f -exec sha256sum {} \; > "$backup_path.sha256"
        
        log "Evidence files backup completed successfully"
    else
        log_error "Evidence files backup failed"
        return 1
    fi
    
    # Backup forensics files
    if [ -d "$FORENSICS_PATH" ]; then
        log "Backing up forensics files..."
        rsync -av --progress "$FORENSICS_PATH/" "$EVIDENCE_BACKUP_DIR/forensics_$DATE/"
    fi
}

backup_logs() {
    log "Starting logs backup..."
    local backup_path="$LOGS_BACKUP_DIR/logs_$DATE.tar.gz"
    
    # Archive logs
    tar -czf "$backup_path" \
        -C "$LOG_PATH" . \
        --exclude='*.tmp' \
        2>/dev/null
    
    if [ $? -eq 0 ]; then
        local backup_size=$(du -sh "$backup_path" | cut -f1)
        log "Logs backup completed successfully. Size: $backup_size"
    else
        log_error "Logs backup failed"
        return 1
    fi
}

backup_config() {
    log "Starting configuration backup..."
    local backup_path="$CONFIG_BACKUP_DIR/config_$DATE.tar.gz"
    
    # Backup application config, environment files, and PM2 config
    tar -czf "$backup_path" \
        -C "$APP_PATH" \
        .env \
        ecosystem.config.js \
        package.json \
        2>/dev/null
    
    # Backup nginx configuration
    if [ -d "/etc/nginx/sites-available" ]; then
        tar -czf "$CONFIG_BACKUP_DIR/nginx_$DATE.tar.gz" \
            -C /etc/nginx \
            sites-available \
            nginx.conf \
            2>/dev/null
    fi
    
    # Backup SSL certificates
    if [ -d "/etc/letsencrypt" ]; then
        tar -czf "$CONFIG_BACKUP_DIR/ssl_$DATE.tar.gz" \
            -C /etc \
            letsencrypt \
            2>/dev/null
    fi
    
    if [ $? -eq 0 ]; then
        log "Configuration backup completed successfully"
    else
        log_error "Configuration backup failed"
        return 1
    fi
}

upload_to_remote() {
    if [ "$REMOTE_BACKUP_ENABLED" != "true" ]; then
        return 0
    fi
    
    log "Uploading backups to remote server..."
    
    rsync -avz --progress \
        -e "ssh -i /home/policeapp/.ssh/backup_key" \
        "$BACKUP_ROOT/" \
        "$REMOTE_BACKUP_USER@$REMOTE_BACKUP_HOST:$REMOTE_BACKUP_PATH/" \
        --exclude='latest'
    
    if [ $? -eq 0 ]; then
        log "Remote upload completed successfully"
    else
        log_error "Remote upload failed"
        return 1
    fi
}

upload_to_s3() {
    if [ "$S3_BACKUP_ENABLED" != "true" ]; then
        return 0
    fi
    
    log "Uploading backups to S3..."
    
    aws s3 sync "$BACKUP_ROOT/" "$S3_BUCKET/" \
        --storage-class STANDARD_IA \
        --exclude='latest' \
        --exclude='*.tmp'
    
    if [ $? -eq 0 ]; then
        log "S3 upload completed successfully"
    else
        log_error "S3 upload failed"
        return 1
    fi
}

cleanup_old_backups() {
    log "Cleaning up old backups (older than $RETENTION_DAYS days)..."
    
    # MongoDB backups
    find "$MONGODB_BACKUP_DIR" -name "mongodb_*.tar.gz" -mtime +$RETENTION_DAYS -delete
    
    # Redis backups
    find "$REDIS_BACKUP_DIR" -name "redis_*.rdb.gz" -mtime +$RETENTION_DAYS -delete
    
    # Evidence backups (keep more history - 90 days)
    find "$EVIDENCE_BACKUP_DIR" -maxdepth 1 -type d -name "evidence_*" -mtime +90 -exec rm -rf {} \;
    
    # Logs backups
    find "$LOGS_BACKUP_DIR" -name "logs_*.tar.gz" -mtime +$RETENTION_DAYS -delete
    
    # Config backups
    find "$CONFIG_BACKUP_DIR" -name "*_$DATE.tar.gz" -mtime +$RETENTION_DAYS -delete
    
    log "Cleanup completed"
}

send_notification() {
    local status=$1
    local message=$2
    
    # Send email notification
    if command -v mail &> /dev/null; then
        echo "$message" | mail -s "Police Monitor Backup Report - $status" ops-team@police.gov.in
    fi
    
    # Send Slack notification (if configured)
    if [ -n "${SLACK_WEBHOOK_URL:-}" ]; then
        curl -X POST "$SLACK_WEBHOOK_URL" \
            -H 'Content-Type: application/json' \
            -d "{\"text\":\"Backup $status: $message\"}" \
            2>/dev/null
    fi
}

generate_report() {
    log "Generating backup report..."
    
    local report_file="$BACKUP_ROOT/backup_report_$DATE.txt"
    
    cat > "$report_file" << EOF
========================================
Police Monitor Platform Backup Report
========================================
Date: $(date)
Backup Type: $BACKUP_TYPE
Status: SUCCESS

Backup Sizes:
-------------
$(du -sh "$MONGODB_BACKUP_DIR/mongodb_$DATE.tar.gz" 2>/dev/null || echo "N/A")
$(du -sh "$REDIS_BACKUP_DIR/redis_$DATE.rdb.gz" 2>/dev/null || echo "N/A")
$(du -sh "$EVIDENCE_BACKUP_DIR/evidence_$DATE" 2>/dev/null || echo "N/A")
$(du -sh "$LOGS_BACKUP_DIR/logs_$DATE.tar.gz" 2>/dev/null || echo "N/A")
$(du -sh "$CONFIG_BACKUP_DIR/config_$DATE.tar.gz" 2>/dev/null || echo "N/A")

Total Backup Size: $(du -sh "$BACKUP_ROOT" | cut -f1)

Disk Space:
-----------
$(df -h "$BACKUP_ROOT" | tail -n 1)

Retention Policy: $RETENTION_DAYS days
Remote Backup: $REMOTE_BACKUP_ENABLED
S3 Backup: $S3_BACKUP_ENABLED

========================================
EOF
    
    cat "$report_file"
}

###############################################################################
# Main Execution
###############################################################################

main() {
    log "=========================================="
    log "Police Monitor Platform Backup Started"
    log "Backup Type: $BACKUP_TYPE"
    log "=========================================="
    
    # Check disk space (require at least 50GB free)
    check_disk_space 50
    
    # Create backup directories
    create_directories
    
    # Perform backups based on type
    case "$BACKUP_TYPE" in
        full)
            backup_mongodb
            backup_redis
            backup_evidence
            backup_logs
            backup_config
            ;;
        incremental)
            backup_mongodb
            backup_evidence
            ;;
        database)
            backup_mongodb
            backup_redis
            ;;
        files)
            backup_evidence
            backup_logs
            backup_config
            ;;
        *)
            log_error "Invalid backup type: $BACKUP_TYPE"
            log_error "Valid options: full, incremental, database, files"
            exit 1
            ;;
    esac
    
    # Upload to remote storage
    upload_to_remote
    upload_to_s3
    
    # Cleanup old backups
    cleanup_old_backups
    
    # Generate report
    generate_report
    
    # Send notification
    send_notification "SUCCESS" "Backup completed successfully at $(date)"
    
    log "=========================================="
    log "Backup Process Completed Successfully"
    log "=========================================="
}

# Run main function
main

exit 0
