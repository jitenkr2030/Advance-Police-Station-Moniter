#!/bin/bash
################################################################################
# AutoAgent Installation Script
# Police Station Monitor Platform - AI-Native Infrastructure
# 
# Purpose: Deploy AutoAgent to police station devices
# Author: Matrix Agent
# Date: 2025-11-29
################################################################################

set -e  # Exit on error
set -u  # Exit on undefined variable

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
AUTOAGENT_VERSION="1.0.0"
INSTALL_DIR="/opt/autoagent"
CONFIG_DIR="/etc/autoagent"
LOG_DIR="/var/log/autoagent"
DATA_DIR="/var/lib/autoagent"
SERVICE_NAME="autoagent"

# Integration Bridge Configuration (set via environment or command line)
BRIDGE_URL="${BRIDGE_URL:-https://integration-bridge.police-platform.local:8000}"
DEVICE_ID="${DEVICE_ID:-}"
STATION_ID="${STATION_ID:-}"
CERT_PATH="${CERT_PATH:-/etc/autoagent/certs}"

################################################################################
# Helper Functions
################################################################################

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

check_root() {
    if [[ $EUID -ne 0 ]]; then
        log_error "This script must be run as root"
        exit 1
    fi
}

detect_os() {
    if [ -f /etc/os-release ]; then
        . /etc/os-release
        OS=$ID
        OS_VERSION=$VERSION_ID
    else
        log_error "Cannot detect OS. /etc/os-release not found."
        exit 1
    fi
    
    log_info "Detected OS: $OS $OS_VERSION"
}

detect_architecture() {
    ARCH=$(uname -m)
    case $ARCH in
        x86_64)
            ARCH="amd64"
            ;;
        aarch64|arm64)
            ARCH="arm64"
            ;;
        *)
            log_error "Unsupported architecture: $ARCH"
            exit 1
            ;;
    esac
    
    log_info "Detected architecture: $ARCH"
}

install_dependencies() {
    log_info "Installing dependencies..."
    
    case $OS in
        ubuntu|debian)
            apt-get update -qq
            apt-get install -y \
                curl \
                wget \
                gcc \
                g++ \
                make \
                libcurl4-openssl-dev \
                libjson-c-dev \
                libssl-dev \
                systemd \
                ca-certificates \
                procps \
                net-tools \
                iproute2
            ;;
        centos|rhel|rocky|almalinux)
            yum install -y \
                curl \
                wget \
                gcc \
                gcc-c++ \
                make \
                libcurl-devel \
                json-c-devel \
                openssl-devel \
                systemd \
                ca-certificates \
                procps-ng \
                net-tools \
                iproute
            ;;
        *)
            log_error "Unsupported OS: $OS"
            exit 1
            ;;
    esac
    
    log_info "Dependencies installed successfully"
}

download_autoagent() {
    log_info "Downloading AutoAgent binaries..."
    
    # In production, download from official repository
    # For this implementation, we'll reference the cloned repo
    AUTOAGENT_REPO="/workspace/Full-AI-Native-Device-Infrastructure/Auto-Agent"
    
    if [ ! -d "$AUTOAGENT_REPO" ]; then
        log_error "AutoAgent repository not found at $AUTOAGENT_REPO"
        log_info "Cloning AutoAgent repository..."
        git clone https://github.com/jitenkr2030/Full-AI-Native-Device-Infrastructure.git /tmp/ai-native-infra
        AUTOAGENT_REPO="/tmp/ai-native-infra/Auto-Agent"
    fi
    
    log_info "AutoAgent source found at $AUTOAGENT_REPO"
}

compile_autoagent() {
    log_info "Compiling AutoAgent from source..."
    
    # Create build directory
    mkdir -p /tmp/autoagent-build
    cd /tmp/autoagent-build
    
    # Copy source files
    cp -r "$AUTOAGENT_REPO/autoagent-platform/AutoAgent"/* .
    
    # Compile all modules
    log_info "Compiling core modules..."
    
    # Main agent binary
    gcc -o autoagent \
        core/main.c \
        core/config.c \
        core/telemetry.c \
        monitoring/*.c \
        enterprise/*.c \
        security/*.c \
        ai/*.c \
        healing/*.c \
        -lcurl -ljson-c -lssl -lcrypto -lpthread \
        -O2 -Wall -Wextra \
        -DVERSION=\"$AUTOAGENT_VERSION\"
    
    if [ ! -f "autoagent" ]; then
        log_error "AutoAgent compilation failed"
        exit 1
    fi
    
    log_info "AutoAgent compiled successfully"
}

install_autoagent() {
    log_info "Installing AutoAgent..."
    
    # Create directories
    mkdir -p "$INSTALL_DIR"/{bin,lib,modules}
    mkdir -p "$CONFIG_DIR"/{certs,policies}
    mkdir -p "$LOG_DIR"
    mkdir -p "$DATA_DIR"/{cache,tmp}
    
    # Copy binary
    cp /tmp/autoagent-build/autoagent "$INSTALL_DIR/bin/"
    chmod 755 "$INSTALL_DIR/bin/autoagent"
    
    # Create symlink
    ln -sf "$INSTALL_DIR/bin/autoagent" /usr/local/bin/autoagent
    
    log_info "AutoAgent installed to $INSTALL_DIR"
}

generate_device_id() {
    if [ -z "$DEVICE_ID" ]; then
        # Generate device ID from hostname + MAC address
        HOSTNAME=$(hostname)
        MAC=$(cat /sys/class/net/$(ip route show default | awk '/default/ {print $5}')/address | tr -d ':')
        DEVICE_ID="${STATION_ID:-UNKNOWN}-${HOSTNAME}-${MAC}"
        log_info "Generated device ID: $DEVICE_ID"
    else
        log_info "Using provided device ID: $DEVICE_ID"
    fi
}

create_configuration() {
    log_info "Creating configuration..."
    
    generate_device_id
    
    cat > "$CONFIG_DIR/config.json" <<EOF
{
    "agent": {
        "version": "$AUTOAGENT_VERSION",
        "device_id": "$DEVICE_ID",
        "station_id": "$STATION_ID",
        "hostname": "$(hostname)",
        "log_level": "info"
    },
    "integration_bridge": {
        "url": "$BRIDGE_URL",
        "api_version": "v1",
        "timeout": 30,
        "retry_attempts": 3,
        "retry_delay": 5
    },
    "telemetry": {
        "enabled": true,
        "interval": 1,
        "batch_size": 100,
        "compression": true,
        "metrics": [
            "cpu",
            "memory",
            "disk",
            "network",
            "processes",
            "hardware"
        ]
    },
    "monitoring": {
        "system": {
            "enabled": true,
            "cpu_threshold": 90,
            "memory_threshold": 85,
            "disk_threshold": 90
        },
        "process": {
            "enabled": true,
            "monitor_list": [
                "nginx",
                "postgres",
                "redis",
                "video_stream"
            ]
        },
        "network": {
            "enabled": true,
            "monitor_interfaces": ["all"],
            "bandwidth_threshold": 95
        },
        "hardware": {
            "enabled": true,
            "temperature_threshold": 80,
            "fan_speed_threshold": 5000
        }
    },
    "security": {
        "tpm_enabled": false,
        "certificate_auth": true,
        "malware_scan": {
            "enabled": true,
            "scan_interval": 3600,
            "realtime_protection": true
        },
        "firewall": {
            "enabled": true,
            "default_policy": "deny",
            "allowed_ports": [22, 80, 443, 5000, 8000]
        },
        "usb_control": {
            "enabled": true,
            "whitelist_mode": true,
            "allowed_devices": []
        },
        "siem": {
            "enabled": true,
            "forward_to_bridge": true
        }
    },
    "healing": {
        "enabled": true,
        "auto_restart_services": true,
        "memory_cleanup": true,
        "disk_cleanup": true,
        "healing_threshold": {
            "cpu": 95,
            "memory": 90,
            "disk": 95
        }
    },
    "enterprise": {
        "inventory": {
            "enabled": true,
            "scan_interval": 86400
        },
        "compliance": {
            "enabled": true,
            "cis_benchmarks": true,
            "scan_interval": 86400
        },
        "deployment": {
            "enabled": true,
            "auto_update": true,
            "update_channel": "stable"
        }
    },
    "ai": {
        "edge_inference": {
            "enabled": true,
            "models_path": "$DATA_DIR/models",
            "max_fps": 30
        },
        "anomaly_detection": {
            "enabled": true,
            "sensitivity": "medium"
        },
        "predictive_maintenance": {
            "enabled": true,
            "prediction_interval": 86400
        }
    }
}
EOF
    
    chmod 600 "$CONFIG_DIR/config.json"
    log_info "Configuration created at $CONFIG_DIR/config.json"
}

request_certificate() {
    log_info "Requesting device certificate from Integration Bridge..."
    
    mkdir -p "$CERT_PATH"
    
    # Generate private key
    openssl genrsa -out "$CERT_PATH/device.key" 4096
    
    # Generate CSR
    openssl req -new \
        -key "$CERT_PATH/device.key" \
        -out "$CERT_PATH/device.csr" \
        -subj "/C=US/ST=State/L=City/O=PoliceStation/OU=$STATION_ID/CN=$DEVICE_ID"
    
    # Submit CSR to Integration Bridge
    # In production, this would be an API call
    log_info "CSR generated at $CERT_PATH/device.csr"
    log_warn "Manual step required: Submit CSR to Integration Bridge admin for signing"
    log_info "Once signed, place certificate at $CERT_PATH/device.crt"
    
    # Set proper permissions
    chmod 600 "$CERT_PATH/device.key"
    chmod 644 "$CERT_PATH/device.csr"
}

create_systemd_service() {
    log_info "Creating systemd service..."
    
    cat > /etc/systemd/system/$SERVICE_NAME.service <<EOF
[Unit]
Description=AutoAgent - AI-Native Device Management
Documentation=https://police-platform.local/docs/autoagent
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=root
Group=root
ExecStart=$INSTALL_DIR/bin/autoagent --config $CONFIG_DIR/config.json
ExecReload=/bin/kill -HUP \$MAINPID
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
SyslogIdentifier=autoagent

# Security hardening
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$LOG_DIR $DATA_DIR
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true

# Resource limits
LimitNOFILE=65536
LimitNPROC=4096
MemoryLimit=512M
CPUQuota=20%

[Install]
WantedBy=multi-user.target
EOF
    
    systemctl daemon-reload
    log_info "Systemd service created"
}

setup_logrotate() {
    log_info "Setting up log rotation..."
    
    cat > /etc/logrotate.d/autoagent <<EOF
$LOG_DIR/*.log {
    daily
    rotate 30
    compress
    delaycompress
    notifempty
    create 0640 root root
    sharedscripts
    postrotate
        systemctl reload $SERVICE_NAME > /dev/null 2>&1 || true
    endscript
}
EOF
    
    log_info "Log rotation configured"
}

register_device() {
    log_info "Registering device with Integration Bridge..."
    
    # Wait for certificate to be available
    if [ ! -f "$CERT_PATH/device.crt" ]; then
        log_warn "Device certificate not found. Registration will be attempted on first run."
        return
    fi
    
    # Register device
    RESPONSE=$(curl -s -w "\n%{http_code}" \
        --cert "$CERT_PATH/device.crt" \
        --key "$CERT_PATH/device.key" \
        -X POST \
        -H "Content-Type: application/json" \
        -d "{
            \"device_id\": \"$DEVICE_ID\",
            \"hostname\": \"$(hostname)\",
            \"ip_address\": \"$(hostname -I | awk '{print $1}')\",
            \"os_version\": \"$OS $OS_VERSION\",
            \"agent_version\": \"$AUTOAGENT_VERSION\",
            \"station_id\": \"$STATION_ID\"
        }" \
        "$BRIDGE_URL/api/v1/devices/register" || true)
    
    HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
    
    if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "201" ]; then
        log_info "Device registered successfully"
    else
        log_warn "Device registration failed (HTTP $HTTP_CODE). Will retry on service start."
    fi
}

start_service() {
    log_info "Starting AutoAgent service..."
    
    systemctl enable $SERVICE_NAME
    systemctl start $SERVICE_NAME
    
    sleep 3
    
    if systemctl is-active --quiet $SERVICE_NAME; then
        log_info "AutoAgent service started successfully"
        systemctl status $SERVICE_NAME --no-pager
    else
        log_error "AutoAgent service failed to start"
        journalctl -u $SERVICE_NAME -n 50 --no-pager
        exit 1
    fi
}

verify_installation() {
    log_info "Verifying installation..."
    
    # Check binary
    if [ ! -f "$INSTALL_DIR/bin/autoagent" ]; then
        log_error "AutoAgent binary not found"
        return 1
    fi
    
    # Check configuration
    if [ ! -f "$CONFIG_DIR/config.json" ]; then
        log_error "Configuration file not found"
        return 1
    fi
    
    # Check service
    if ! systemctl is-enabled --quiet $SERVICE_NAME; then
        log_error "AutoAgent service not enabled"
        return 1
    fi
    
    # Check service running
    if ! systemctl is-active --quiet $SERVICE_NAME; then
        log_error "AutoAgent service not running"
        return 1
    fi
    
    log_info "Installation verification passed"
    return 0
}

print_summary() {
    echo ""
    echo "=============================================="
    echo "  AutoAgent Installation Complete"
    echo "=============================================="
    echo ""
    echo "Device ID:        $DEVICE_ID"
    echo "Station ID:       $STATION_ID"
    echo "Installation:     $INSTALL_DIR"
    echo "Configuration:    $CONFIG_DIR/config.json"
    echo "Logs:             $LOG_DIR"
    echo "Service:          $SERVICE_NAME"
    echo ""
    echo "Bridge URL:       $BRIDGE_URL"
    echo "Certificate:      $CERT_PATH/device.crt"
    echo ""
    echo "Service Commands:"
    echo "  Start:    systemctl start $SERVICE_NAME"
    echo "  Stop:     systemctl stop $SERVICE_NAME"
    echo "  Restart:  systemctl restart $SERVICE_NAME"
    echo "  Status:   systemctl status $SERVICE_NAME"
    echo "  Logs:     journalctl -u $SERVICE_NAME -f"
    echo ""
    echo "Configuration file: $CONFIG_DIR/config.json"
    echo ""
    
    if [ ! -f "$CERT_PATH/device.crt" ]; then
        echo "⚠️  MANUAL STEP REQUIRED:"
        echo "   1. Submit CSR to Integration Bridge admin:"
        echo "      $CERT_PATH/device.csr"
        echo "   2. Place signed certificate at:"
        echo "      $CERT_PATH/device.crt"
        echo "   3. Restart service:"
        echo "      systemctl restart $SERVICE_NAME"
        echo ""
    fi
    
    echo "=============================================="
}

################################################################################
# Main Installation Flow
################################################################################

main() {
    log_info "Starting AutoAgent installation..."
    log_info "Version: $AUTOAGENT_VERSION"
    
    # Preflight checks
    check_root
    detect_os
    detect_architecture
    
    # Validate required parameters
    if [ -z "$STATION_ID" ]; then
        log_error "STATION_ID not set. Please set via environment variable or command line."
        echo "Usage: STATION_ID=station-001 $0"
        exit 1
    fi
    
    # Installation steps
    install_dependencies
    download_autoagent
    compile_autoagent
    install_autoagent
    create_configuration
    request_certificate
    create_systemd_service
    setup_logrotate
    
    # Start service
    start_service
    
    # Post-installation
    register_device
    verify_installation
    
    # Cleanup
    rm -rf /tmp/autoagent-build
    
    # Summary
    print_summary
    
    log_info "AutoAgent installation completed successfully!"
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --bridge-url)
            BRIDGE_URL="$2"
            shift 2
            ;;
        --station-id)
            STATION_ID="$2"
            shift 2
            ;;
        --device-id)
            DEVICE_ID="$2"
            shift 2
            ;;
        --help)
            echo "AutoAgent Installer"
            echo ""
            echo "Usage: $0 [options]"
            echo ""
            echo "Options:"
            echo "  --bridge-url URL    Integration Bridge URL (default: https://integration-bridge.police-platform.local:8000)"
            echo "  --station-id ID     Police station ID (required)"
            echo "  --device-id ID      Device ID (auto-generated if not provided)"
            echo "  --help              Show this help message"
            echo ""
            echo "Environment Variables:"
            echo "  BRIDGE_URL          Same as --bridge-url"
            echo "  STATION_ID          Same as --station-id"
            echo "  DEVICE_ID           Same as --device-id"
            echo ""
            echo "Example:"
            echo "  $0 --station-id station-001 --bridge-url https://bridge.example.com:8000"
            echo ""
            exit 0
            ;;
        *)
            log_error "Unknown option: $1"
            echo "Use --help for usage information"
            exit 1
            ;;
    esac
done

# Run main installation
main
