#!/bin/bash
#
# Police Station Monitoring Agent Installation Script
# Author: Matrix Agent
# License: Proprietary
#

set -e

echo "================================================"
echo "Police Station Monitoring Agent Installer v1.0"
echo "================================================"
echo ""

# Check if running as root
if [ "$EUID" -ne 0 ]; then 
    echo "❌ Please run as root (use sudo)"
    exit 1
fi

# Parse command line arguments
SERVER_URL=""
STATION_ID=""
DEVICE_TYPE="PC"
AUTH_TOKEN=""

while [[ $# -gt 0 ]]; do
    case $1 in
        --server-url)
            SERVER_URL="$2"
            shift 2
            ;;
        --station-id)
            STATION_ID="$2"
            shift 2
            ;;
        --device-type)
            DEVICE_TYPE="$2"
            shift 2
            ;;
        --auth-token)
            AUTH_TOKEN="$2"
            shift 2
            ;;
        *)
            echo "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Validate required parameters
if [ -z "$SERVER_URL" ] || [ -z "$STATION_ID" ]; then
    echo "Usage: $0 --server-url <url> --station-id <id> [--device-type <type>] [--auth-token <token>]"
    echo ""
    echo "Required:"
    echo "  --server-url     Server URL (e.g., https://monitor.police.gov.in)"
    echo "  --station-id     Police station ID (e.g., PS001)"
    echo ""
    echo "Optional:"
    echo "  --device-type    Device type (PC, CCTV, FIR_TERMINAL, etc.)"
    echo "  --auth-token     Authentication token"
    exit 1
fi

echo "📝 Configuration:"
echo "   Server URL: $SERVER_URL"
echo "   Station ID: $STATION_ID"
echo "   Device Type: $DEVICE_TYPE"
echo ""

# Detect OS
OS_TYPE=""
if [ -f /etc/os-release ]; then
    . /etc/os-release
    OS_TYPE=$ID
fi

echo "🖥️  Detected OS: $OS_TYPE"
echo ""

# Install Node.js if not present
if ! command -v node &> /dev/null; then
    echo "📦 Installing Node.js..."
    
    case $OS_TYPE in
        ubuntu|debian)
            curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
            apt-get install -y nodejs
            ;;
        centos|rhel)
            curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
            yum install -y nodejs
            ;;
        *)
            echo "❌ Unsupported OS. Please install Node.js 18+ manually."
            exit 1
            ;;
    esac
fi

NODE_VERSION=$(node -v)
echo "✅ Node.js version: $NODE_VERSION"

# Create installation directory
INSTALL_DIR="/opt/police-monitor-agent"
echo "📁 Creating installation directory: $INSTALL_DIR"
mkdir -p $INSTALL_DIR
cd $INSTALL_DIR

# Copy agent files
echo "📋 Copying agent files..."
cp -r /workspace/PoliceStationMonitor/agent/* $INSTALL_DIR/

# Install dependencies
echo "📦 Installing dependencies..."
npm install --production

# Create configuration file
echo "⚙️  Creating configuration..."
cat > $INSTALL_DIR/.env << EOF
# Police Station Monitoring Agent Configuration
SERVER_URL=$SERVER_URL
STATION_ID=$STATION_ID
DEVICE_TYPE=$DEVICE_TYPE
AUTH_TOKEN=$AUTH_TOKEN

# Generated on $(date)
EOF

# Create directories
mkdir -p /var/log/police-monitor
mkdir -p /var/fir
mkdir -p /var/cctv
mkdir -p /var/evidence
mkdir -p /var/biometric

# Set permissions
chown -R root:root $INSTALL_DIR
chmod -R 755 $INSTALL_DIR
chmod 600 $INSTALL_DIR/.env

# Create systemd service
echo "🔧 Creating systemd service..."
cat > /etc/systemd/system/police-monitor-agent.service << EOF
[Unit]
Description=Police Station Monitoring Agent
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=$INSTALL_DIR
ExecStart=/usr/bin/node $INSTALL_DIR/agent.js
Restart=always
RestartSec=10
StandardOutput=syslog
StandardError=syslog
SyslogIdentifier=police-monitor-agent
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
EOF

# Reload systemd
systemctl daemon-reload

# Enable and start service
echo "🚀 Starting service..."
systemctl enable police-monitor-agent
systemctl start police-monitor-agent

# Check status
sleep 2
if systemctl is-active --quiet police-monitor-agent; then
    echo ""
    echo "✅ Installation successful!"
    echo ""
    echo "Service Status:"
    systemctl status police-monitor-agent --no-pager -l
    echo ""
    echo "📊 View logs:"
    echo "   journalctl -u police-monitor-agent -f"
    echo ""
    echo "🔧 Manage service:"
    echo "   systemctl start police-monitor-agent"
    echo "   systemctl stop police-monitor-agent"
    echo "   systemctl restart police-monitor-agent"
    echo "   systemctl status police-monitor-agent"
    echo ""
else
    echo "❌ Service failed to start. Check logs:"
    echo "   journalctl -u police-monitor-agent -n 50"
    exit 1
fi
